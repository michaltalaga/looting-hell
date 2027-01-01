import type { BattleFighterId, BattleState } from "../../../domain/battle/battleState";
import { findBattleFighter } from "../../../domain/battle/battleState";
import { battleAfter, battleCourse } from "../../../domain/battle/applyTacticalEvent";
import type { PermitShown } from "../../../domain/battle/permit";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalEvent, TacticalFact, TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { EventBus } from "../../../domain/ports/eventBus";
import type { RepeatableRandom } from "../../../domain/ports/randomSource";
import type { Step } from "../../../domain/steps";
import { standsAfter } from "../../../domain/steps";
import { Chronicle } from "../../chronicle/chronicle";
import { comesUp, readFor, readingOn } from "./askingForPermit";
import { atDoors } from "./atDoors";
import { atTheBarrier, batteringDown } from "./batteringDown";
import { comingOut } from "./comingOut";
import { findsInSight } from "./findsInSight";
import { gettingHome } from "./gettingHome";
import { landBlow } from "./landBlow";
import { comingToLook, findingNobody, hearing } from "./hearing";
import { dropping } from "./lettingGo";
import { joining, meeting } from "./meeting";
import { following, goingRound, whileGuardsStand } from "./onTheirRounds";
import { stoppingShort, walkedOut } from "./onTheWay";
import { sighting } from "./sighting";
import { takingUp } from "./takingUp";
import type { TacticalOutcome } from "./commandOutcome";
import type { TacticalContext } from "./tacticalCommands";
import { handleTacticalCommand } from "./tacticalCommands";
import type { TacticalStep } from "./turns";
import { winning } from "./winning";

/** The longest that passes at once, in seconds, however long a frame took: nobody comes past anybody who keeps watch between two looks. */
const LONGEST_MOMENT = 0.1;
/** The shortest that passes at once in a fight, in seconds, so that somebody a hair before a spot gets to it. */
const SHORTEST_MOMENT = 0.001;

/** What one command, or the time gone by, made happen in a battle, and where the dice stood after it. */
export interface BattleStep extends Step<TacticalEvent> {
  readonly dice: number;
}

/** The providers a battle being fought runs on: its dice can be put back to where they stood. */
export interface SessionContext extends TacticalContext {
  readonly random: RepeatableRandom;
}

/** What follows at once of what has just happened in a battle, or null where nothing does. */
type FollowUp = (state: TacticalState, just: readonly TacticalFact[], context: TacticalContext) => TacticalStep | null;

/** Asked in turn, each about the battle as the one before has left it: hooks, so another is only another line. */
const FOLLOW_UPS: readonly FollowUp[] = [dropping, hearing, comingToLook, comingOut, gettingHome];

/** The battle after something has happened in it, and that with all that follows of it: one step of the chronicle, so nobody goes back to in between. */
function withWhatFollows(state: TacticalState, happened: readonly TacticalEvent[], context: TacticalContext): { readonly state: TacticalState; readonly events: readonly TacticalEvent[] } {
  const just = happened.filter((event): event is TacticalFact => event.type !== "wentBack");
  if (just.length === 0) return { state, events: happened };
  return FOLLOW_UPS.reduce<{ readonly state: TacticalState; readonly events: readonly TacticalEvent[] }>((so, followUp) => {
    const step = followUp(so.state, just, context);
    return step ? { state: step.state, events: [...so.events, ...step.events] } : so;
  }, { state, events: happened });
}

/** Holds one turn-based battle's state. Every change goes through a command or comes with time, is a step of the battle's chronicle, and is announced on the bus. */
export class TacticalSession {
  private readonly providers: SessionContext;
  private readonly bus: EventBus<TacticalSessionEvent>;
  private readonly chronicle = new Chronicle<BattleStep, TacticalState>(battleAfter);
  private current: TacticalState;
  /** What the battle runs on, as it was last asked for: the same until a door moves, and asked for many times a moment. */
  private lastContext: { readonly openDoors: BattleState["openDoors"]; readonly context: SessionContext } | null = null;

  constructor(context: SessionContext, bus: EventBus<TacticalSessionEvent>, state: TacticalState) {
    this.providers = context;
    this.bus = bus;
    this.current = state;
    this.note([{ type: "battleOpened", battle: state }]);
  }

  /** What the battle runs on, its grid with the doors as they are now. */
  get context(): SessionContext {
    const { openDoors } = this.current.battle;
    if (!this.lastContext || this.lastContext.openDoors !== openDoors) this.lastContext = { openDoors, context: { ...this.providers, space: this.providers.space.withOpen(openDoors ?? []) } };
    return this.lastContext.context;
  }

  get state(): TacticalState {
    return this.current;
  }

  /** Every step of the battle so far. */
  get steps(): readonly BattleStep[] {
    return this.chronicle.steps;
  }

  /** Everything that led to how the battle stands, from its opening on, without what was gone back from. */
  get course(): readonly TacticalFact[] {
    return battleCourse(this.steps, this.steps.length);
  }

  /** Who went down in the last thing that happened in the battle: nobody any more once something else has. */
  get justFallen(): ReadonlySet<BattleFighterId> {
    return new Set(standsAfter(this.steps)?.events.flatMap((event) => (event.type === "fighterDown" ? [event.fighterId] : [])));
  }

  /** Whether fighters are still walking or striking, so no one may act yet. */
  get busy(): boolean {
    return this.context.playback.busy(this.current.battle);
  }

  dispatch(command: TacticalCommand): TacticalOutcome {
    const outcome = handleTacticalCommand(this.current, command, this.context);
    if (!outcome.ok) {
      this.refuse(outcome.refusal);
      return outcome;
    }
    this.noteHowFarTheyCame();
    this.commit(outcome.state, outcome.events);
    return outcome;
  }

  /** Announces that something asked for can't be done. */
  refuse(refusal: TacticalRefusal): void {
    this.bus.publish({ type: "tacticalRefused", refusal });
  }

  /** Lets this many seconds pass: fighters walk on, whoever keeps watch notices them, a blow whose moment has come lands, and the battle's clock, which fighters breathe by, runs on. `guardsStand`, asked at each moment: whether only the band walks on. */
  advance(seconds: number, guardsStand: () => boolean = () => false): void {
    const moments = Math.max(1, Math.ceil(seconds / LONGEST_MOMENT));
    for (let moment = 0; moment < moments; moment += 1) {
      if (this.current.phase === "walking") this.walkOn(seconds / moments, guardsStand());
      else this.fightOn(seconds / moments);
    }
  }

  private walkOn(seconds: number, guardsStand: boolean): void {
    if (this.current.permit?.shown) return this.showPermit(this.current.permit.shown, seconds);
    // Neither guards on their rounds nor whoever follows them is a step of the chronicle: that notes where all have come to before anything else happens.
    const isStrolling = ({ alarms }: TacticalState) => (id: BattleFighterId) => !alarms?.some(({ who }) => who.includes(id));
    const walkedOn = (going: TacticalState): TacticalState => ({ ...going, battle: this.context.walk.advance(going.battle, seconds, going.unaware.filter(isStrolling(going))) });
    // Nor is anybody's swing at what stands in their way: what comes of it is.
    this.current = atTheBarrier(guardsStand ? whileGuardsStand(this.current, walkedOn) : walkedOn(following(goingRound(this.current, this.context), this.context)), this.context);
    this.lookToDoors();
    const step = takingUp(this.current, this.context) ?? batteringDown(this.current, this.context) ?? winning(this.current, this.context) ?? meeting(this.current, this.context) ?? sighting(this.current, this.context) ?? findingNobody(this.current, this.context) ?? findsInSight(this.current, this.context);
    if (step) this.comesAboutOnTheWay(step);
  }

  /** The band's permit is asked for and read: whoever asks comes up, the band comes to a stand, and nobody else does anything meanwhile. */
  private showPermit(shown: PermitShown, seconds: number): void {
    const comeUp = (state: TacticalState): TacticalState => ({ ...state, battle: this.context.walk.advance(state.battle, seconds) });
    this.current = readFor(whileGuardsStand(this.current, comeUp, (guard) => !comesUp(shown, guard)), seconds);
    this.lookToDoors();
    const step = readingOn(this.current, this.context);
    if (step) this.comesAboutOnTheWay(step);
  }

  private comesAboutOnTheWay({ state, events }: TacticalStep): void {
    this.noteHowFarTheyCame();
    this.commit(state, events);
  }

  /** Somebody on their way is looked after at each spot of it, however long a picture takes: a slow machine's battle goes as a quick one's. */
  private fightOn(seconds: number): void {
    let left = seconds;
    do {
      const moment = Math.min(left, Math.max(SHORTEST_MOMENT, this.context.playback.untilNextSpot(this.current.battle)));
      this.fightOnFor(moment);
      left -= moment;
    } while (left > 0);
  }

  private fightOnFor(seconds: number): void {
    const { state, events } = landBlow({ ...this.current, battle: this.context.playback.advance(this.current.battle, seconds) }, this.context);
    this.commit(state, events);
    this.lookToDoors();
    for (const happens of [takingUp, winning, stoppingShort, joining, findsInSight, walkedOut]) {
      const step = this.current.phase === "fighting" ? happens(this.current, this.context) : null;
      if (step) this.commit(step.state, step.events);
    }
  }

  private lookToDoors(): void {
    const turned = atDoors(this.current, this.context);
    if (turned) this.commit(turned.state, turned.events);
  }

  /** Goes back to how the battle stood after a step, the dice too: whoever then does the same rolls the same. The clock runs on. */
  goBack(to: number): void {
    const earlier = this.chronicle.stateAfter(to);
    this.context.random.position = (this.steps[to - 1] as BattleStep).dice;
    this.commit({ ...earlier, battle: { ...earlier.battle, clock: this.current.battle.clock } }, [{ type: "wentBack", to }]);
  }

  /**
   * The chronicle has everybody who was sent somewhere there already. Before anything comes between, it notes where they really
   * are: on their way still, or on another's place, where two made way for each other.
   */
  private noteHowFarTheyCame(): void {
    if (this.current.phase !== "walking") return;
    const noted = this.chronicle.stateAfter(this.steps.length).battle;
    const places = this.current.battle.fighters.flatMap(({ id, at, facing }) => {
      const place = findBattleFighter(noted, id)?.at;
      return place && place.x === at.x && place.z === at.z ? [] : [{ fighterId: id, at, facing }];
    });
    if (places.length > 0) this.commit(this.current, [{ type: "cameThisFar", places }]);
  }

  private commit(changed: TacticalState, happened: readonly TacticalEvent[]): void {
    const { state, events } = withWhatFollows(changed, happened, this.context);
    this.current = state;
    if (events.length === 0) return;
    this.note(events);
    for (const event of events) this.bus.publish(event);
  }

  private note(events: readonly TacticalEvent[]): void {
    this.chronicle.add({ number: this.steps.length + 1, dice: this.context.random.position, events });
  }
}
