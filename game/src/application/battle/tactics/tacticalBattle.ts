import type { BattleFighter, BattleFighterId, BattleState, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { StrikeOdds } from "../../../domain/battle/ports/tacticalRules";
import type { Point } from "../../../domain/battle/point";
import { seenBy } from "../../../domain/battle/sight";
import { bestStrike } from "../../../domain/battle/strikes";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { StrikeRolled, TacticalFact, TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { zoneOf } from "../../../domain/battle/tacticalState";
import { enemiesWithinReach, walksOf } from "../../../domain/battle/walks";
import type { FighterKind, FighterKinds } from "../../../domain/model/fighterKind";
import type { EventBus, Unsubscribe } from "../../../domain/ports/eventBus";
import type { EndByHand } from "../../debug/endByHand";
import { battleHistory } from "./battleHistory";
import type { TacticalIntent } from "./tacticalIntent";
import { describeTacticalRefusal, kindOf, tacticalModel } from "./tacticalModel";
import type { TacticalSession } from "./tacticalSession";
import type { TacticalView } from "./tacticalView";

/** Seconds the computer waits between its moves, so the player can follow them. */
export const COMPUTER_PAUSE = 0.35;
/** Most moves the computer makes in one frame, however long the frame took. */
const MOST_COMPUTER_MOVES_A_FRAME = 8;
/** Seconds of battle that pass at once while only fighters out of the player's sight move: nobody waits for what they can't see. */
const UNSEEN_STEP = 5;

/** An enemy the fighter acting may strike, and what striking it would do. */
export interface Aim {
  readonly fighterId: BattleFighterId;
  readonly odds: StrikeOdds;
}

/** The ground as the player looks it over: the cells free to walk on, and those closed to everyone. A cell somebody in sight stands on is neither. */
export interface GroundCells {
  readonly open: readonly Point[];
  readonly closed: readonly Point[];
}

/** No ground shown: what the board lights up while the player isn't looking it over. */
export const NO_GROUND: GroundCells = { open: [], closed: [] };

/** The cells the board lights up: where fighters may be set down, where the one acting may walk, and the enemies it may strike; and under those, the ground while the player looks it over. */
export interface TacticalHighlights extends GroundCells {
  readonly zone: readonly Point[];
  readonly walks: readonly Point[];
  readonly targets: readonly Point[];
  readonly aims: readonly Aim[];
  /** Where the one acting stands, or, while the sides set up, the one picked up to be set down elsewhere. */
  readonly acting: Point | null;
}

export interface TacticalBattleDeps {
  readonly session: TacticalSession;
  readonly bus: EventBus<TacticalSessionEvent>;
  /** The side the player commands; the computer commands the others. */
  readonly sideId: SideId;
  readonly computer: TacticalController;
  /** The kinds of fighter each side may field. */
  readonly kinds: readonly FighterKinds[];
  readonly view: TacticalView;
  /** Called once the player leaves the field after the battle, with how it ended and all that led there. */
  readonly finish: (state: TacticalState, course: readonly TacticalFact[]) => void;
  /** Lets the player end the battle as they like; without it, only fighting or leaving does. */
  readonly endByHand?: EndByHand;
  /** What the battle is called, such as the mission it is; the hex battle unless told otherwise. */
  readonly title?: string;
  /** What the button that leaves the field says; counting the losses, which comes next in a campaign, unless told otherwise. */
  readonly leaveLabel?: string;
  /** Whether the player may go back to earlier moments of the battle; not unless told so. */
  readonly goesBack?: boolean;
}

/**
 * A turn-based battle on a grid between the player's side and the computer's: the player sets their
 * fighters down by hand, then the sides take turns to activate a fighter each. The player sees only
 * the enemies their fighters see.
 */
export class TacticalBattle {
  private readonly deps: TacticalBattleDeps;
  private chosen: BattleFighterId | null = null;
  private notice: string | null = null;
  private struck: StrikeRolled | null = null;
  private computerWait = 0;
  private dirty = true;
  /** Whether the screen last drawn showed fighters still moving: compared with the battle, not with the last frame, so no change goes undrawn. */
  private drawnBusy = false;
  private finished = false;
  private lookingOverGround = false;

  constructor(deps: TacticalBattleDeps) {
    this.deps = deps;
    this.chosen = this.nextToPlace();
  }

  get state(): TacticalState {
    return this.deps.session.state;
  }

  /** The side the player commands. */
  get sideId(): SideId {
    return this.deps.sideId;
  }

  /** The battle as the player may see it: enemies out of sight left out, and every enemy while setting up. */
  get shown(): BattleState {
    const battle = this.state.battle;
    const seen = this.state.phase === "deployment" ? new Set<BattleFighterId>() : this.seen();
    return { ...battle, fighters: battle.fighters.filter((fighter) => fighter.sideId === this.deps.sideId || (this.state.phase !== "deployment" && !isStanding(fighter)) || seen.has(fighter.id)) };
  }

  /** The fighters the player's choice is about: the one chosen to set down, or the one acting. */
  get selection(): ReadonlySet<BattleFighterId> {
    const acting = this.state.activation?.fighterId;
    return new Set([this.chosen, acting].filter((id): id is BattleFighterId => typeof id === "string"));
  }

  /** Those who have acted this round already. */
  get acted(): ReadonlySet<BattleFighterId> {
    return new Set(this.state.spent);
  }

  get highlights(): TacticalHighlights {
    return { ...(this.lookingOverGround ? this.ground() : NO_GROUND), ...this.moves() };
  }

  /** Shows which cells can be walked on and which are closed, until told to stop. */
  lookOverGround(looking: boolean): void {
    this.lookingOverGround = looking;
  }

  private ground(): GroundCells {
    const { space } = this.deps.session.context;
    const standing = this.shown.fighters.filter(isStanding);
    return { open: space.cells.filter((cell) => !standing.some((fighter) => space.sameCell(fighter.at, cell))), closed: space.closed };
  }

  /** What can be done now: the cells to set fighters down in, or to walk to, and the enemies to strike. */
  private moves(): Omit<TacticalHighlights, keyof GroundCells> {
    const state = this.state;
    if (state.phase === "deployment") {
      const taken = state.battle.fighters;
      return { zone: zoneOf(state, this.deps.sideId).filter((cell) => !taken.some((fighter) => this.deps.session.context.space.sameCell(fighter.at, cell))), walks: [], targets: [], aims: [], acting: taken.find((fighter) => fighter.id === this.chosen)?.at ?? null };
    }
    const acting = this.playerActing();
    const activation = state.activation;
    if (!acting || this.deps.session.busy || !activation || activation.struck) return { zone: [], walks: [], targets: [], aims: [], acting: acting?.at ?? null };
    const context = this.deps.session.context;
    const walks = walksOf(state.battle, acting, context.tactics.steps(acting) - activation.walked, context).map((walk) => walk.to);
    const seen = this.seen();
    const inReach = enemiesWithinReach(state, acting, context).filter((enemy) => seen.has(enemy.id));
    const aims = inReach.flatMap((enemy) => {
      const odds = bestStrike(state, acting, enemy, activation.walked, context);
      return odds ? [{ fighterId: enemy.id, odds }] : [];
    });
    return { zone: [], walks, targets: inReach.map((enemy) => enemy.at), aims, acting: acting.at };
  }

  /** The last strike rolled in this battle, by either side. */
  get lastStrike(): StrikeRolled | null {
    return this.struck;
  }

  /** What kind of fighter one on the board is, which says how it looks; null for a kind nobody knows. */
  kindOf(fighter: BattleFighter): FighterKind | null {
    return kindOf(fighter, this.state.battle.sides, this.deps.kinds);
  }

  /** Where a side stands in the order of sides, which the view colours them by. */
  sideIndex(sideId: SideId): number {
    return this.state.battle.sides.findIndex((side) => side.id === sideId);
  }

  /** Hears everything the battle announces, until unsubscribed: the board shows blows landing. */
  listen(listener: (event: TacticalSessionEvent) => void): Unsubscribe {
    return this.deps.bus.subscribe(listener);
  }

  start(): Unsubscribe {
    const stop = this.deps.bus.subscribe((event) => {
      if (event.type === "strikeRolled") this.struck = event;
      this.dirty = true;
    });
    this.redraw();
    return stop;
  }

  handle(intent: TacticalIntent): void {
    this.notice = null;
    switch (intent.type) {
      case "chooseFighter":
        this.choose(intent.fighterId);
        break;
      case "pointAtCell":
        this.pointAtCell(intent.at);
        break;
      case "pointAtFighter":
        this.pointAtFighter(intent.fighterId);
        break;
      case "placeRest":
        this.placeRest();
        break;
      case "startBattle":
        this.dispatch({ type: "startBattle" });
        break;
      case "endActivation":
        this.dispatch({ type: "endActivation", sideId: this.deps.sideId });
        break;
      case "retreat":
        this.dispatch({ type: "retreat", sideId: this.deps.sideId });
        break;
      case "pickOutcome":
      case "pickFate":
        this.deps.endByHand?.pick(intent);
        break;
      case "endByHand":
        this.endByHand();
        break;
      case "goBack":
        this.goBack(intent.to);
        break;
      case "leave":
        this.leave();
        break;
    }
    this.dirty = true;
    this.redraw();
  }

  /** Moves the battle on by the time since the last frame: what was decided plays out, then the computer takes its turn. */
  frame(seconds: number): void {
    const session = this.deps.session;
    session.advance(this.onlyUnseenMoving() ? UNSEEN_STEP : seconds);
    this.letComputerAct(seconds);
    if (this.dirty || session.busy !== this.drawnBusy) this.redraw();
  }

  /** The computer keeps a pace in time, not in frames: a slow frame lets it make every move that fell due in it. */
  private letComputerAct(seconds: number): void {
    if (!this.computersTurn()) {
      this.computerWait = COMPUTER_PAUSE;
      return;
    }
    this.computerWait -= seconds;
    for (let moves = 0; moves < MOST_COMPUTER_MOVES_A_FRAME && this.computerWait <= 0 && this.computersTurn(); moves += 1) {
      this.computerWait += COMPUTER_PAUSE;
      const state = this.state;
      const command = this.deps.computer.decide(state, state.sideToAct, this.deps.session.context);
      // A computer with nothing to do hands its turn on, so the battle never stalls.
      this.deps.session.dispatch(command ?? { type: "endActivation", sideId: state.sideToAct });
    }
    this.computerWait = Math.max(this.computerWait, 0);
  }

  private computersTurn(): boolean {
    const state = this.state;
    return state.phase === "fighting" && state.sideToAct !== this.deps.sideId && !this.deps.session.busy;
  }

  private choose(fighterId: BattleFighterId): void {
    if (this.state.phase === "deployment") this.chosen = this.chosen === fighterId ? null : fighterId;
    else this.dispatch({ type: "activate", sideId: this.deps.sideId, fighterId });
  }

  private pointAtCell(at: Point): void {
    const state = this.state;
    const { space } = this.deps.session.context;
    const standing = state.battle.fighters.find((fighter) => isStanding(fighter) && space.sameCell(fighter.at, at) && (fighter.sideId === this.deps.sideId || this.seen().has(fighter.id)));
    if (standing) {
      this.pointAtFighter(standing.id);
      return;
    }
    if (state.phase === "deployment") {
      if (!this.chosen) return;
      if (this.dispatch({ type: "deploy", sideId: this.deps.sideId, fighterId: this.chosen, at })) this.chosen = this.nextToPlace();
      return;
    }
    const acting = this.playerActing();
    if (acting) this.dispatch({ type: "walk", sideId: this.deps.sideId, fighterId: acting.id, to: at });
  }

  private pointAtFighter(fighterId: BattleFighterId): void {
    const fighter = findBattleFighter(this.state.battle, fighterId);
    if (!fighter || !isStanding(fighter)) return;
    if (fighter.sideId === this.deps.sideId) {
      this.choose(fighterId);
      return;
    }
    const acting = this.playerActing();
    if (acting && this.seen().has(fighterId)) this.dispatch({ type: "strike", sideId: this.deps.sideId, fighterId: acting.id, targetId: fighterId });
  }

  /** Sets every fighter still waiting down on the free cells of the zone: row by row from the board's edge, each filled from its middle. */
  private placeRest(): void {
    const { space } = this.deps.session.context;
    const cells = rowsFromTheMiddle(zoneOf(this.state, this.deps.sideId));
    for (const fighter of this.state.reserve.filter((one) => one.sideId === this.deps.sideId)) {
      const free = cells.find((cell) => !this.state.battle.fighters.some((other) => space.sameCell(other.at, cell)));
      if (!free) break;
      this.dispatch({ type: "deploy", sideId: this.deps.sideId, fighterId: fighter.id, at: free });
    }
    this.chosen = null;
  }

  /** Ends the battle as picked. One still being set up is begun first, whoever waits set down. */
  private endByHand(): void {
    const { endByHand, sideId } = this.deps;
    if (!endByHand) return;
    if (this.state.phase === "deployment") {
      this.placeRest();
      if (!this.dispatch({ type: "startBattle" })) return;
    }
    this.dispatch(endByHand.command(this.state, sideId));
  }

  /** Goes back to an earlier moment of the battle, even once it is over, until the player has left the field. */
  private goBack(to: number): void {
    if (!this.deps.goesBack || this.finished) return;
    this.deps.session.goBack(to);
    this.struck = null;
    this.chosen = this.nextToPlace();
    this.computerWait = COMPUTER_PAUSE;
  }

  private leave(): void {
    if (this.state.phase !== "over" || this.finished) return;
    this.finished = true;
    this.deps.finish(this.state, this.deps.session.course);
  }

  /** Carries out what the player asked for, telling them why not when it can't be done. */
  private dispatch(command: TacticalCommand): boolean {
    const outcome = this.deps.session.dispatch(command);
    if (!outcome.ok) this.notice = describeTacticalRefusal(outcome.refusal);
    return outcome.ok;
  }

  private nextToPlace(): BattleFighterId | null {
    return this.state.reserve.find((fighter) => fighter.sideId === this.deps.sideId)?.id ?? null;
  }

  private playerActing(): BattleFighter | null {
    const activation = this.state.activation;
    if (!activation || this.state.sideToAct !== this.deps.sideId) return null;
    return findBattleFighter(this.state.battle, activation.fighterId) ?? null;
  }

  /** The enemies in the player's sight. Whom only a fighter just struck down saw stays in it until something else happens, so nobody vanishes as they strike; after the last fall of a battle nothing does. */
  private seen(): ReadonlySet<BattleFighterId> {
    const { context, justFallen } = this.deps.session;
    return seenBy(this.state.battle, this.deps.sideId, context.space, context.tactics, justFallen);
  }

  /** Whether fighters are moving but none of them where the player can see: their walk needn't be watched. */
  private onlyUnseenMoving(): boolean {
    const { playback } = this.deps.session.context;
    if (!playback.busy(this.state.battle)) return false;
    const moving = this.state.battle.fighters.filter((fighter) => isStanding(fighter) && (fighter.route.length > 0 || fighter.blow !== null));
    const seen = this.seen();
    return moving.every((fighter) => fighter.sideId !== this.deps.sideId && !seen.has(fighter.id));
  }

  private redraw(): void {
    this.dirty = false;
    this.drawnBusy = this.deps.session.busy;
    const state = this.state;
    const activation = state.activation;
    const acting = activation ? findBattleFighter(state.battle, activation.fighterId) : undefined;
    this.deps.view.show(tacticalModel({
      state,
      sideId: this.deps.sideId,
      seen: this.seen(),
      chosen: this.chosen,
      busy: this.deps.session.busy,
      stepsLeft: acting && activation ? Math.max(0, this.deps.session.context.tactics.steps(acting) - activation.walked) : 0,
      kinds: this.deps.kinds,
      notice: this.notice,
      lastStrike: this.struck,
      endByHand: this.deps.endByHand?.model(state, this.deps.sideId) ?? null,
      history: this.deps.goesBack ? battleHistory(this.deps.session.steps, this.deps.sideId) : null,
      ...(this.deps.title ? { title: this.deps.title } : {}),
      ...(this.deps.leaveLabel ? { leaveLabel: this.deps.leaveLabel } : {}),
    }));
  }
}

/** The cells of a zone in rows, the nearest to the board's edge first, each from its middle outwards. */
function rowsFromTheMiddle(zone: readonly Point[]): readonly Point[] {
  const across = zone.map(({ x }) => x);
  const middle = (Math.min(...across) + Math.max(...across)) / 2;
  return zone.toSorted((a, b) => a.z - b.z || Math.abs(a.x - middle) - Math.abs(b.x - middle));
}
