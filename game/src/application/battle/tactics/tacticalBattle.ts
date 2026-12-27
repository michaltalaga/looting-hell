import type { BattleFighter, BattleFighterId, BattleState, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { WatchedGround } from "../../../domain/battle/noticing";
import { watchedGround } from "../../../domain/battle/noticing";
import { goesAlongside } from "../../../domain/battle/goingAlongside";
import type { Point } from "../../../domain/battle/point";
import { seenBy, seenIn } from "../../../domain/battle/sight";
import { bestStrike } from "../../../domain/battle/strikes";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { BattleNews, TacticalFact, TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf, isInFight } from "../../../domain/battle/tacticalState";
import type { FighterKind, FighterKinds } from "../../../domain/model/fighterKind";
import type { EventBus, Unsubscribe } from "../../../domain/ports/eventBus";
import type { EndByHand } from "../../debug/endByHand";
import { battleHistory } from "./battleHistory";
import { LastSeen } from "./lastSeen";
import type { Aim, FightCommand } from "./ordersAhead";
import { OrdersAhead } from "./ordersAhead";
import type { BoardIntent, TacticalIntent } from "./tacticalIntent";
import type { CalledOff } from "./tacticalModel";
import { describeCalledOff, describeTacticalRefusal, kindOf, tacticalModel } from "./tacticalModel";
import type { TacticalSession } from "./tacticalSession";
import type { TacticalView } from "./tacticalView";

/** Seconds the computer waits between its moves, so the player can follow them. */
export const COMPUTER_PAUSE = 0.35;
/** Most moves the computer makes in one frame, however long the frame took. */
const MOST_COMPUTER_MOVES_A_FRAME = 8;
/** Seconds before the computer's first move of a fight: the player looks round who has noticed whom. */
export const FIGHT_OPENS_AFTER = 1.6;
/** Seconds of battle that pass in one frame at most while only fighters out of the player's sight move, as nobody waits for what they can't see; and how often it is looked meanwhile whether one of them has come in sight, so that they are seen from there on. */
const UNSEEN_AT_ONCE = 5;
const UNSEEN_LOOK = 0.05;

/** The ground as the player looks it over: the cells free to walk on, and those closed to everyone. A cell somebody in sight stands on is neither. */
export interface GroundCells {
  readonly open: readonly Point[];
  readonly closed: readonly Point[];
}

/** No ground shown: what the board lights up while the player isn't looking it over. */
export const NO_GROUND: GroundCells = { open: [], closed: [] };

/** No ground that anybody watches. */
export const UNWATCHED: WatchedGround = { seen: [], heard: [] };

/** Nothing lit at all, nor the grid's lines shown. */
export const NOTHING_LIT: TacticalHighlights = { ...NO_GROUND, hasLines: false, watched: UNWATCHED, walks: [], targets: [], aims: [], acting: null, pointed: null };

/** The cell a click where the player points would have to do with: they would go there, or attack whoever stands on it. */
export interface PointedCell {
  readonly at: Point;
  readonly does: "walk" | "strike";
}

/** What the board shows of its grid: its lines, while fighters go from cell to cell, and the cells it lights up: where the one acting may walk, and the enemies it may strike, or somebody is to strike once their turn comes, and the one the player points at; and under those, the ground that guards in sight watch, or all of it while the player looks it over. */
export interface TacticalHighlights extends GroundCells {
  readonly hasLines: boolean;
  /** Where those in sight who know nothing of the player's fighters yet would notice one. */
  readonly watched: WatchedGround;
  readonly walks: readonly Point[];
  readonly targets: readonly Point[];
  readonly aims: readonly Aim[];
  /** Where the one acting stands, or is to stand by the time of what is ordered next. */
  readonly acting: Point | null;
  /** The cell the player points at, where a click would do something with it. */
  readonly pointed: PointedCell | null;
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
 * A battle on a grid between the player's side and the computer's: the player sends their fighters about freely, those
 * picked all at once, until the two sides meet; then these take turns to activate a fighter each, until nobody is left
 * who knows of the player's. The player sees only the enemies their fighters see, and may order what comes next while
 * somebody is still on the way.
 */
export class TacticalBattle {
  private readonly deps: TacticalBattleDeps;
  /** What the player ordered in a fight that waits for its moment. */
  private readonly orders: OrdersAhead;
  /** Who goes where the player points next, while they walk about freely. */
  private picked: ReadonlySet<BattleFighterId>;
  /** Whom the player chose last: the next fighter is the one after them. */
  private lastChosen: BattleFighterId | null = null;
  /** Whether time stands still, as it may only while nobody fights: the player has stopped it, or it waits for what they do about somebody who has come in sight. */
  private stopped: "byPlayer" | "atSight" | null = null;
  /** Whether somebody has come in sight for the first time and the player has given no order since. */
  private awaitsOrder = false;
  private readonly lastSeen = new LastSeen();
  /** The ground watched when it was last asked for, by whom, from where. */
  private lastWatched: { readonly by: string; readonly ground: WatchedGround } = { by: "", ground: UNWATCHED };
  private notice: string | null = null;
  private news: BattleNews | null = null;
  private computerWait = 0;
  private dirty = true;
  /** Whether the screen last drawn showed fighters still moving: compared with the battle, not with the last frame, so no change goes undrawn. */
  private drawnBusy = false;
  /** Whom the screen last drawn had in sight and on the way, and how many were marked as last seen somewhere, for the same reason. */
  private drawnAbout = "";
  private finished = false;
  private lookingOverGround = false;
  /** Who has just come in sight, and whose, until the player does something. */
  private justSighted: Extract<TacticalFact, { type: "sighted" }> | null = null;
  /** What the player points at without clicking. */
  private considered: BoardIntent | null = null;

  constructor(deps: TacticalBattleDeps) {
    this.deps = deps;
    this.orders = new OrdersAhead({ session: deps.session, sideId: deps.sideId, seen: () => this.seen() });
    this.picked = this.everybody();
  }

  get state(): TacticalState {
    return this.deps.session.state;
  }

  /** Whether time stands still until the player has it go on. */
  get isPaused(): boolean {
    return this.stopped !== null;
  }

  /** Whether something the player ordered in a fight still waits for its moment. */
  get isOrderedAhead(): boolean {
    return this.orders.isWaiting;
  }

  /** The side the player commands. */
  get sideId(): SideId {
    return this.deps.sideId;
  }

  /** The battle as the player may see it: enemies out of sight left out. */
  get shown(): BattleState {
    const battle = this.state.battle;
    const seen = this.seen();
    return { ...battle, fighters: battle.fighters.filter((fighter) => fighter.sideId === this.deps.sideId || !isStanding(fighter) || seen.has(fighter.id)) };
  }

  /** Those the player's orders go to while they walk about freely. */
  get pickedNow(): ReadonlySet<BattleFighterId> {
    return this.picked;
  }

  /** The fighters to look at now: the one acting, or ordered next, or picked alone, or an enemy who has just come in sight and whoever saw them, or the two through whom a fight has just begun. */
  get selection(): ReadonlySet<BattleFighterId> {
    const { phase, activation } = this.state;
    if (phase === "walking") return this.justSighted ? new Set([this.justSighted.by, ...this.justSighted.whom]) : this.picked.size === 1 ? this.picked : new Set();
    const acting = this.expectedActing()?.id ?? activation?.fighterId;
    if (acting !== undefined) return new Set([acting]);
    const { news } = this;
    if (phase !== "fighting" || (news?.type !== "fightBegan" && news?.type !== "joinedFight")) return new Set();
    return new Set([news.cause.whom, news.cause.by]);
  }

  /** Those whose move it is: the enemy acting, or whoever of the player's gets their orders now, or while the band walks about freely those who go where the player points next. */
  get active(): ReadonlySet<BattleFighterId> {
    const { phase, activation, sideToAct } = this.state;
    if (phase === "walking") return this.picked;
    const ordered = sideToAct === this.deps.sideId ? this.expectedActing()?.id : undefined;
    const acting = ordered ?? activation?.fighterId;
    return new Set(acting === undefined ? [] : [acting]);
  }

  /** Those whose floor of a house is to be seen: whoever is to be looked at, or else all who walk together. */
  get followed(): ReadonlySet<BattleFighterId> {
    const { selection } = this;
    return selection.size === 0 && this.state.phase === "walking" ? this.picked : selection;
  }

  /** Those of whom nothing more is asked now: they have acted this round, and got where they were going, or the player sends others about. */
  get atRest(): ReadonlySet<BattleFighterId> {
    const { battle, phase, spent } = this.state;
    if (phase !== "walking") return new Set(spent.filter((id) => !findBattleFighter(battle, id)?.route.length));
    return new Set(fightersOf(this.state, this.deps.sideId).flatMap(({ id }) => (this.picked.has(id) ? [] : [id])));
  }

  /** Where those of the player's are bound who are on the way, or are to go somewhere once their turn comes. */
  get bound(): readonly Point[] {
    if (this.state.phase === "fighting") return this.orders.places;
    return fightersOf(this.state, this.deps.sideId).flatMap(({ route }) => route.slice(-1));
  }

  /** Where the enemies were as the player lost sight of them, as long as the battle goes on: they may be anywhere by now. */
  get lastSeenAt(): readonly Point[] {
    return this.state.phase === "over" ? [] : this.lastSeen.places;
  }

  get highlights(): TacticalHighlights {
    const hasLines = this.lookingOverGround || this.state.phase !== "walking";
    const moves = { ...NOTHING_LIT, ...(this.state.phase === "walking" ? { aims: this.surprise() } : this.moves()) };
    return { ...moves, targets: [...moves.targets, ...this.orders.targets], ...(this.lookingOverGround ? this.ground() : { watched: this.watched() }), hasLines, pointed: this.pointed(moves) };
  }

  /** Shows which cells can be walked on and which are closed, until told to stop. */
  lookOverGround(looking: boolean): void {
    this.lookingOverGround = looking;
  }

  /** What the player points at without clicking, or that they point at nothing: `highlights` says where a click there would send somebody. */
  considers(pointing: BoardIntent | null): void {
    this.considered = pointing;
  }

  /** Whoever in sight the player points at without clicking, friend or enemy. */
  get pointedFighter(): BattleFighter | null {
    return this.considered && this.whoStandsAt(this.considered);
  }

  /** The cell that a click would have to do with now, where the player points; none where it would be refused, or only choose one of their own. */
  private pointed({ walks, targets }: Pick<TacticalHighlights, "walks" | "targets">): PointedCell | null {
    const { space, walk } = this.deps.session.context;
    const command = this.considered && this.askedBy(this.considered);
    const isAmong = (cells: readonly Point[], at: Point) => cells.find((cell) => space.sameCell(cell, at)) ?? null;
    const cell = (at: Point | null | undefined, does: PointedCell["does"]) => (at ? { at, does } : null);
    const standsAt = (id: BattleFighterId) => findBattleFighter(this.state.battle, id)?.at ?? null;
    switch (command?.type) {
      case "send":
        return cell(walk.cellAt(this.shown, command.fighterIds, command.to), "walk");
      case "walk":
        return cell(isAmong(walks, command.to), "walk");
      case "attack":
        return this.picked.size > 0 ? cell(standsAt(command.targetId), "strike") : null;
      case "strike":
        return cell(isAmong(targets, standsAt(command.targetId) as Point), "strike");
      default:
        return null;
    }
  }

  /** The strike on the enemy pointed at that one of those picked can make from where they stand, while nobody fights: a click there does just that. */
  private surprise(): readonly Aim[] {
    const { state, considered } = this;
    const command = considered && this.askedBy(considered);
    if (command?.type !== "attack") return [];
    const target = findBattleFighter(state.battle, command.targetId);
    const able = target ? fightersOf(state, this.deps.sideId).filter(({ id, route }) => this.picked.has(id) && route.length === 0) : [];
    const [odds] = able.flatMap((fighter) => bestStrike(state, fighter, target as BattleFighter, 0, this.deps.session.context) ?? []);
    return odds ? [{ fighterId: command.targetId, odds }] : [];
  }

  /** The ground watched by those in sight who know nothing of the player's fighters yet. */
  private watched(): WatchedGround {
    const { battle, unaware, phase } = this.state;
    if (phase === "over" || unaware.length === 0) return UNWATCHED;
    const seen = this.seen();
    const watchers = battle.fighters.filter(({ id }) => seen.has(id) && unaware.includes(id));
    // Worked out anew only as one of them comes or goes, or walks, or turns, or a door does.
    const by = JSON.stringify([battle.openDoors, watchers.map(({ id, at, facing }) => [id, at, facing])]);
    if (by !== this.lastWatched.by) this.lastWatched = { by, ground: watchedGround(watchers, this.deps.session.context) };
    return this.lastWatched.ground;
  }

  private ground(): GroundCells {
    const { space } = this.deps.session.context;
    const standing = this.shown.fighters.filter(isStanding);
    return { open: space.cells.filter((cell) => !standing.some((fighter) => space.sameCell(fighter.at, cell))), closed: space.closed };
  }

  /** What the one acting can do now, or can be told to do next. */
  private moves(): Partial<TacticalHighlights> {
    if (this.state.phase !== "fighting") return {};
    return this.orders.moves ?? { acting: this.orders.actingNow?.at ?? null };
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
      this.hear(event);
      this.dirty = true;
    });
    this.redraw();
    return stop;
  }

  handle(intent: TacticalIntent): void {
    this.notice = null;
    this.justSighted = null;
    switch (intent.type) {
      case "chooseFighter":
        this.choose(intent.fighterId, intent.add);
        break;
      case "nextFighter":
        this.chooseNext(intent.back ? -1 : 1);
        break;
      case "pickFighters":
        this.pick(intent.fighterIds, intent.add);
        break;
      case "pickEverybody":
        if (this.state.phase === "fighting") this.notice = "In a fight they act one at a time.";
        this.picked = this.everybody();
        break;
      case "pause":
        this.stopped = intent.paused && this.state.phase === "walking" ? "byPlayer" : null;
        this.awaitsOrder = false;
        break;
      case "pointAtCell":
      case "pointAtFighter":
      case "pointAtDoor":
        this.pointAt(intent);
        break;
      case "endActivation":
        this.order({ type: "endActivation", sideId: this.deps.sideId });
        break;
      case "callOff":
        this.orders.callOff();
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

  /** Moves the battle on by the time since the last frame, unless the player has stopped it: what was decided plays out, the computer takes its turn, then what the player ordered ahead is carried out, at once as their turn comes. */
  frame(seconds: number): void {
    const session = this.deps.session;
    if (!this.isPaused) {
      this.passTime(seconds);
      this.letComputerAct(seconds);
      this.goOnWithOrders();
      this.lastSeen.look(this.state.battle, this.deps.sideId, this.seen(), session.context);
      this.waitForOrder();
    }
    if (this.dirty || session.busy !== this.drawnBusy || this.about() !== this.drawnAbout) this.redraw();
  }

  /** Lets the time of a frame pass. A walk out of the player's sight passes at once, but no further than to where they see it. */
  private passTime(seconds: number): void {
    const { session } = this.deps;
    // While the band comes to a stand for somebody in sight, they stand too, or they would be gone again by the time it does.
    if (!this.onlyUnseenMoving()) return session.advance(seconds, () => this.awaitsOrder);
    for (let passed = 0; passed < UNSEEN_AT_ONCE && this.onlyUnseenMoving(); passed += UNSEEN_LOOK) session.advance(UNSEEN_LOOK);
  }

  /** What an event changes for the player, beyond the battle itself. */
  private hear(event: TacticalSessionEvent): void {
    switch (event.type) {
      case "fightBegan":
        this.news = event;
        this.awaitsOrder = false;
        this.computerWait = FIGHT_OPENS_AFTER;
        break;
      case "fightEnded":
        this.orders.callOff();
        this.picked = this.everybody();
        break;
      case "battleWon":
        this.orders.callOff();
        break;
      case "sighted":
        this.justSighted = event;
        this.news = event;
        // Whoever attacks already is on their way, and time with them.
        this.awaitsOrder = Object.keys(this.state.hunts).length === 0;
        break;
      case "strikeRolled":
        this.news = event;
        if (this.orders.ordered.has(event.defenderId)) this.callOff("struck");
        break;
      case "joinedFight":
        this.news = event;
        this.callOff("joined");
        break;
      case "fighterDown":
        if (findBattleFighter(this.state.battle, event.fighterId)?.sideId === this.deps.sideId) this.callOff("fallen");
        break;
      default:
    }
  }

  /** Has time stand still once the band has stopped for somebody who came in sight: they go on their round, so they might notice the band while the player still thinks. */
  private waitForOrder(): void {
    if (!this.awaitsOrder || this.bound.length > 0) return;
    this.stopped = "atSight";
    this.dirty = true;
  }

  /** What the player ordered ahead is carried out as its moment comes, unless they have to think again: somebody new is in sight. */
  private goOnWithOrders(): void {
    if (this.state.phase !== "fighting" || !this.orders.isWaiting) return;
    if (this.orders.meetSomebodyNew()) this.callOff("sighted");
    else if (this.orders.carryOut()) this.tellCalledOff("hindered");
  }

  /** Drops what waits and tells the player why; with nothing waiting there is nothing to tell. */
  private callOff(why: CalledOff): void {
    if (!this.orders.isWaiting) return;
    this.orders.callOff();
    this.tellCalledOff(why);
  }

  private tellCalledOff(why: CalledOff): void {
    this.notice = describeCalledOff(why);
    this.dirty = true;
  }

  /** The computer keeps a pace in time, not in frames: a slow frame lets it make every move that fell due in it. */
  private letComputerAct(seconds: number): void {
    if (!this.computersTurn()) {
      this.computerWait = Math.max(this.computerWait, COMPUTER_PAUSE);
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

  /** Picks a fighter to send about, or, in a fight, makes them the one acting. */
  private choose(fighterId: BattleFighterId, add = false): void {
    if (this.state.phase !== "walking") {
      if (this.told(this.orders.choose(fighterId))) this.lastChosen = fighterId;
      return;
    }
    this.lastChosen = fighterId;
    if (add && this.picked.has(fighterId)) this.picked = new Set([...this.picked].filter((id) => id !== fighterId));
    else this.pick([fighterId], add);
  }

  /** Chooses whoever comes this many places after the last one chosen, in the order of the band and round again, among those who can still do something. */
  private chooseNext(step: 1 | -1): void {
    const isWalking = this.state.phase === "walking";
    const state = isWalking ? this.state : this.orders.outlook;
    const band = fightersOf(state, this.deps.sideId);
    const canAct = (fighter: BattleFighter) => (isWalking ? isStanding(fighter) : isInFight(state, fighter) && !state.spent.includes(fighter.id));
    const last = band.findIndex(({ id }) => id === (this.expectedActing()?.id ?? this.lastChosen));
    // With nobody chosen yet, the first one comes next, and the last one before.
    const from = last < 0 && step < 0 ? 0 : last;
    const after = band.map((_, index) => band[(from + step * (index + 1) + band.length * 2) % band.length] as BattleFighter);
    const next = after.find(canAct);
    if (next) this.choose(next.id);
  }

  /** Picks those of the player's own among these who can still go anywhere. */
  private pick(fighterIds: readonly BattleFighterId[], add = false): void {
    const everybody = this.everybody();
    const own = fighterIds.filter((id) => everybody.has(id));
    if (own.length > 0) this.picked = new Set([...(add ? this.picked : []), ...own]);
  }

  /** A click on the board chooses one of the player's own who stands there, or sends those chosen. */
  private pointAt(pointing: BoardIntent): void {
    const there = this.whoStandsAt(pointing);
    const command = this.askedBy(pointing);
    if (there?.sideId === this.deps.sideId) this.choose(there.id, pointing.type === "pointAtFighter" && pointing.add);
    else if (command?.type === "walk" || command?.type === "strike" || (command?.type === "useDoor" && this.state.phase === "fighting")) this.order(command);
    else if (command) this.dispatch(command);
  }

  /** What a click there asks of those picked, or in a fight of the one acting, or chosen to act next; null where it asks nothing of them. */
  private askedBy(pointing: BoardIntent): TacticalCommand | null {
    const { sideId } = this.deps;
    const fighterIds = [...this.picked];
    if (pointing.type === "pointAtDoor") return { type: "useDoor", sideId, fighterIds, doorId: pointing.doorId };
    const isWalking = this.state.phase === "walking";
    const acting = this.expectedActing();
    const there = this.whoStandsAt(pointing);
    if (there) {
      if (there.sideId === sideId) return null;
      if (isWalking) return { type: "attack", sideId, fighterIds, targetId: there.id };
      return acting && { type: "strike", sideId, fighterId: acting.id, targetId: there.id };
    }
    if (pointing.type !== "pointAtCell") return null;
    if (isWalking) return { type: "send", sideId, fighterIds, to: pointing.at };
    return acting && { type: "walk", sideId, fighterId: acting.id, to: pointing.at };
  }

  /** Whoever in sight stands where the player points: the fighter themselves, or, while everybody goes from cell to cell, whoever has the cell, or is to have it by the time of what is ordered next. */
  private whoStandsAt(pointing: BoardIntent): BattleFighter | null {
    const { space } = this.deps.session.context;
    const inSight = this.shown.fighters.filter(isStanding);
    if (pointing.type === "pointAtFighter") return inSight.find(({ id }) => id === pointing.fighterId) ?? null;
    if (pointing.type !== "pointAtCell" || this.state.phase !== "fighting") return null;
    return this.orders.outlook.battle.fighters.find((fighter) => isStanding(fighter) && space.sameCell(fighter.at, pointing.at)) ?? null;
  }

  /** Ends the battle as picked. */
  private endByHand(): void {
    const { endByHand, sideId } = this.deps;
    if (endByHand) this.dispatch(endByHand.command(this.state, sideId));
  }

  /** Goes back to an earlier moment of the battle, even once it is over, until the player has left the field. */
  private goBack(to: number): void {
    if (!this.deps.goesBack || this.finished) return;
    this.orders.callOff();
    this.deps.session.goBack(to);
    this.news = null;
    this.picked = this.everybody();
    this.lastSeen.forget();
    this.stopped = null;
    this.awaitsOrder = false;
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
    if (!this.told(outcome.ok ? null : outcome.refusal)) return false;
    this.awaitsOrder = false;
    // The player's own pause holds while they give their orders.
    if (this.stopped === "atSight" || this.state.phase !== "walking") this.stopped = null;
    return true;
  }

  /** Has the one acting do this in the fight, or whoever acts next once their turn comes. */
  private order(command: Exclude<FightCommand, { type: "activate" }>): void {
    this.told(this.orders.order(command));
  }

  /** Tells the player why something can't be done, if that is so; whether it can. */
  private told(refusal: TacticalRefusal | null): boolean {
    if (!refusal) return true;
    this.notice = describeTacticalRefusal(refusal);
    this.dirty = true;
    return false;
  }

  /** All of the player's who can be sent anywhere. */
  private everybody(): ReadonlySet<BattleFighterId> {
    return new Set(fightersOf(this.state, this.deps.sideId).filter(isStanding).map(({ id }) => id));
  }

  /** Whom the player gives orders to in a fight: the one acting, or whoever is to act next, as they are to stand by then; nobody while that isn't chosen. */
  private expectedActing(): BattleFighter | null {
    return this.state.phase === "fighting" ? this.orders.acting : null;
  }

  /** The enemies in the player's sight. Whom only a fighter just struck down saw stays in it until something else happens, so nobody vanishes as they strike; after the last fall of a battle nothing does. */
  private seen(): ReadonlySet<BattleFighterId> {
    const { context, justFallen } = this.deps.session;
    return seenBy(this.state.battle, this.deps.sideId, context.space, context.tactics, justFallen);
  }

  /** Whether fighters are moving in a fight but none of them where the player can see: their walk needn't be watched. */
  private onlyUnseenMoving(): boolean {
    const { context, justFallen } = this.deps.session;
    const { battle } = this.state;
    if (this.state.phase !== "fighting" || !context.playback.busy(battle)) return false;
    const isSeen = seenIn(battle, this.deps.sideId, context.space, context.tactics, justFallen);
    return battle.fighters
      .filter((fighter) => isStanding(fighter) && (fighter.route.length > 0 || fighter.blow !== null))
      .every((fighter) => fighter.sideId !== this.deps.sideId && !isSeen(fighter));
  }

  /** Whom the player sees, and who of theirs is on the way: both change with no event to tell of it. */
  private about(): string {
    if (this.state.phase === "over") return "";
    const underWay = fightersOf(this.state, this.deps.sideId).filter(({ route }) => route.length > 0).map(({ id }) => id);
    return [...this.seen(), "|", ...underWay, "|", this.lastSeenAt.length].join(" ");
  }

  private redraw(): void {
    this.dirty = false;
    this.drawnBusy = this.deps.session.busy;
    this.drawnAbout = this.about();
    const state = this.state;
    const outlook = state.phase === "fighting" ? this.orders.outlook : state;
    const acting = this.expectedActing();
    this.deps.view.show(tacticalModel({
      state,
      outlook,
      ordered: this.orders.ordered,
      sideId: this.deps.sideId,
      seen: this.seen(),
      picked: this.picked,
      paused: this.isPaused,
      awaitsOrder: this.awaitsOrder,
      lostSight: this.lastSeenAt.length > 0,
      busy: this.deps.session.busy && !goesAlongside(state),
      goesAlongside: goesAlongside(state),
      stepsLeft: acting && outlook.activation ? Math.max(0, this.deps.session.context.tactics.steps(acting) - outlook.activation.walked) : 0,
      kinds: this.deps.kinds,
      notice: this.notice,
      news: this.news,
      endByHand: this.deps.endByHand?.model(state, this.deps.sideId) ?? null,
      history: this.deps.goesBack ? battleHistory(this.deps.session.steps, this.deps.sideId) : null,
      ...(this.deps.title ? { title: this.deps.title } : {}),
      ...(this.deps.leaveLabel ? { leaveLabel: this.deps.leaveLabel } : {}),
    }));
  }
}
