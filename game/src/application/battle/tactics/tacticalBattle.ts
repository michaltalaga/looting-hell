import type { BattleFighter, BattleFighterId, BattleState, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, lastSideStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalFact, TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { FighterKind } from "../../../domain/model/fighterKind";
import type { EventBus, Unsubscribe } from "../../../domain/ports/eventBus";
import type { BoardSign, TurnShown } from "../../view/battle/battlePicture";
import type { BoardIntent, TacticalIntent } from "../../view/battle/tacticalIntent";
import { ComputersTurns } from "./computersTurns";
import { findSigns, goalSigns } from "./goalSign";
import type { FightCommand } from "./ordersAhead";
import { OrdersAhead } from "./ordersAhead";
import { Attention } from "./player/attention";
import { Chosen } from "./player/chosen";
import { Highlights } from "./player/highlights";
import { Pause } from "./player/pause";
import type { ScreenDeps } from "./player/playersScreen";
import { PlayersScreen } from "./player/playersScreen";
import { Pointing } from "./player/pointing";
import { Sight } from "./player/sight";
import { Told } from "./player/told";
import type { TacticalHighlights } from "./tacticalHighlights";
import { kindOf } from "./tacticalModel";
import type { CalledOff } from "./whyNot";
import { describeCalledOff } from "./whyNot";

/** Seconds of battle that pass in one frame at most while only fighters out of the player's sight move, as nobody waits for what they can't see; and how often it is looked meanwhile whether one of them has come in sight, so that they are seen from there on. */
const UNSEEN_AT_ONCE = 5;
const UNSEEN_LOOK = 0.05;

export interface TacticalBattleDeps extends ScreenDeps {
  readonly bus: EventBus<TacticalSessionEvent>;
  readonly computer: TacticalController;
  /** Called once the player leaves the field after the battle, with how it ended and all that led there. */
  readonly finish: (state: TacticalState, course: readonly TacticalFact[]) => void;
}

/**
 * A battle on a grid between the player's side and the computer's: the player sends their fighters about freely, those
 * picked all at once, until the two sides meet; then these take turns to activate a fighter each, until nobody is left
 * who knows of the player's. Once nobody of the enemy is left, the battle goes on until the player finishes it. The player may order what comes next while somebody is still on the way. What the player
 * sees, whom they command, what they point at, what is lit up for them, whom they are to look at, what they were told
 * and what their screen says, whether time stands still and when the computer moves are pieces of their own; this one carries out what the player
 * asks for and has the pieces hear what comes of it.
 */
export class TacticalBattle {
  private readonly deps: TacticalBattleDeps;
  /** What the player ordered in a fight that waits for its moment. */
  private readonly orders: OrdersAhead;
  private readonly sight: Sight;
  private readonly chosen: Chosen;
  private readonly pointing: Pointing;
  private readonly lit: Highlights;
  private readonly told = new Told();
  private readonly attention: Attention;
  private readonly pause = new Pause();
  private readonly computer: ComputersTurns;
  private readonly screen: PlayersScreen;
  private finished = false;

  constructor(deps: TacticalBattleDeps) {
    const { session, sideId, computer } = deps;
    this.deps = deps;
    const sight = this.sight = new Sight(session, sideId);
    const orders = this.orders = new OrdersAhead({ session, sideId, seen: () => sight.enemies });
    const chosen = this.chosen = new Chosen(session, sideId, orders);
    const pointing = this.pointing = new Pointing(session, sideId, { sight, chosen, orders });
    this.lit = new Highlights(session, sideId, { sight, chosen, pointing, orders });
    this.attention = new Attention(session, sideId, { chosen, told: this.told });
    this.computer = new ComputersTurns(session, computer, sideId);
    this.screen = new PlayersScreen(deps, { sight, chosen, orders, pause: this.pause, told: this.told });
  }

  get state(): TacticalState {
    return this.deps.session.state;
  }

  /** Whether time stands still until the player has it go on. */
  get isPaused(): boolean {
    return this.pause.isOn;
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
    return this.sight.battle;
  }

  /** Those the player's orders go to while they walk about freely. */
  get pickedNow(): ReadonlySet<BattleFighterId> {
    return this.chosen.picked;
  }

  /** The action points left to whoever the player gives orders to in a fight; null while there is nobody. */
  get turn(): TurnShown | null {
    return this.chosen.turn;
  }

  /** The fighters to look at now. */
  get selection(): ReadonlySet<BattleFighterId> {
    return this.attention.selection;
  }

  /** Those whose move it is. */
  get active(): ReadonlySet<BattleFighterId> {
    return this.attention.active;
  }

  /** Those whose floor of a house is to be seen. */
  get followed(): ReadonlySet<BattleFighterId> {
    return this.attention.followed;
  }

  /** Those of whom nothing more is asked now. */
  get atRest(): ReadonlySet<BattleFighterId> {
    return this.chosen.atRest;
  }

  /** Where those of the player's are bound who are on the way, or are to go somewhere once their turn comes. */
  get bound(): readonly Point[] {
    return this.chosen.bound;
  }

  /** Where the enemies were as the player lost sight of them, as long as the battle goes on: they may be anywhere by now. */
  get lastSeenAt(): readonly Point[] {
    return this.sight.lostAt;
  }

  get highlights(): TacticalHighlights {
    return this.lit.now;
  }

  /** What is said over spots of the board: over anything there is to take that the player's fighters have found, and last, so over all of these, over where they are to go next for what, or whom, they have come for. */
  get signs(): readonly BoardSign[] {
    return [...findSigns(this.state, this.sideId, this.deps.currency), ...goalSigns(this.state, this.sideId, this.sight.enemies, this.deps.session.context.goals)];
  }

  /** What lies there to be taken that the player points at without clicking, by its id. */
  get pointedFind(): string | null {
    return this.pointing.find;
  }

  /** Whether the player points at a thing their fighters can do something with, such as a door. */
  get isAtThing(): boolean {
    return this.pointing.isAtThing;
  }

  /** Shows all the ground that enemies in sight watch, and which cells can be walked on and which are closed, until told to stop. */
  lookOverGround(looking: boolean): void {
    this.lit.isLookedOver = looking;
  }

  /** What the player points at without clicking, or that they point at nothing: `highlights` says where a click there would send somebody. */
  considers(pointing: BoardIntent | null): void {
    this.pointing.considers(pointing);
  }

  /** Whoever in sight the player points at without clicking, friend or enemy. */
  get pointedFighter(): BattleFighter | null {
    return this.pointing.fighter;
  }

  /** Why whoever acts can't strike the enemy the player points at; null where they can, or no enemy is there. */
  get whyNot(): TacticalRefusal | null {
    return this.pointing.whyNot;
  }

  /** What kind of fighter one on the board is, which says how it looks; null for a kind nobody knows. */
  kindOf(fighter: BattleFighter): FighterKind | null {
    return kindOf(fighter, this.state.battle.sides, this.deps.kinds);
  }

  /** Hears everything the battle announces, until unsubscribed: the board shows blows landing. */
  listen(listener: (event: TacticalSessionEvent) => void): Unsubscribe {
    return this.deps.bus.subscribe(listener);
  }

  start(): Unsubscribe {
    const stop = this.deps.bus.subscribe((event) => {
      this.hear(event);
      this.screen.isToChange();
    });
    this.screen.draw();
    return stop;
  }

  handle(intent: TacticalIntent): void {
    this.told.startAnew();
    this.carryOut(intent);
    this.screen.draw();
  }

  /** Moves the battle on by the time since the last frame, unless the player has stopped it: what was decided plays out, the computer takes its turn, then what the player ordered ahead is carried out, at once as their turn comes. */
  frame(seconds: number): void {
    if (!this.isPaused) {
      this.passTime(seconds);
      this.computer.pass(seconds);
      this.goOnWithOrders();
      this.sight.look();
      if (this.pause.waitFor(this.bound.length > 0)) this.screen.isToChange();
    }
    this.screen.look();
  }

  /** Lets the time of a frame pass. A walk out of the player's sight passes at once, but no further than to where they see it. */
  private passTime(seconds: number): void {
    const { session } = this.deps;
    // While the band comes to a stand for somebody in sight, they stand too, or they would be gone again by the time it does.
    if (!this.sight.isOnlyUnseenMoving) return session.advance(seconds, () => this.pause.awaitsOrder);
    for (let passed = 0; passed < UNSEEN_AT_ONCE && this.sight.isOnlyUnseenMoving; passed += UNSEEN_LOOK) session.advance(UNSEEN_LOOK);
  }

  private carryOut(intent: TacticalIntent): void {
    const { sideId, endByHand } = this.deps;
    switch (intent.type) {
      case "chooseFighter":
        return this.choose(intent.fighterId, intent.add);
      case "nextFighter": {
        const next = this.chosen.next(intent.back ? -1 : 1);
        return next === null ? undefined : this.choose(next);
      }
      case "pickFighters":
        return this.chosen.pick(intent.fighterIds, intent.add);
      case "pickEverybody":
        if (this.state.phase === "fighting") this.told.say("In a fight they act one at a time.");
        return this.chosen.pickEverybody();
      case "pause":
        return this.pause.set(intent.paused && this.state.phase === "walking" && !lastSideStanding(this.state.battle));
      case "pointAtCell":
      case "pointAtFighter":
      case "pointAtDoor":
      case "pointAtFind":
        return this.pointAt(intent);
      case "putDown":
        return this.state.phase === "fighting" ? this.order({ ...intent, sideId }) : this.dispatch({ ...intent, sideId });
      case "endActivation":
        return this.order({ type: "endActivation", sideId });
      case "letGo":
        return this.letGo();
      case "retreat":
        return this.dispatch({ type: "retreat", sideId });
      case "finish":
        return this.dispatch({ type: "finish", sideId });
      case "pickOutcome":
      case "pickFate":
        return endByHand?.pick(intent);
      case "endByHand":
        return endByHand && this.dispatch(endByHand.command(this.state, sideId));
      case "goBack":
        return this.goBack(intent.to);
      case "leave":
        return this.leave();
    }
  }

  /** What an event changes for the player, beyond the battle itself. */
  private hear(event: TacticalSessionEvent): void {
    switch (event.type) {
      case "fightBegan":
        this.told.of(event);
        this.pause.awaitOrder(false);
        this.computer.openFight();
        break;
      case "permitAsked":
      case "permitAccepted":
        this.told.of(event);
        this.pause.set(false);
        break;
      case "fightEnded":
        this.orders.callOff();
        this.chosen.pickEverybody();
        break;
      case "battleWon":
        this.orders.callOff();
        break;
      case "sighted":
        this.told.of(event);
        // Whoever attacks already is on their way, and time with them.
        this.pause.awaitOrder(Object.keys(this.state.hunts).length === 0);
        break;
      case "strikeRolled":
        this.told.of(event);
        if (this.orders.ordered.has(event.defenderId)) this.callOff("struck");
        break;
      case "joinedFight":
      case "prizeTaken":
      case "prizeDropped":
        this.told.of(event);
        this.callOff("joined");
        break;
      case "findsSeen":
      case "findTaken":
      case "findsDropped":
        this.told.of(event);
        break;
      case "fighterDown":
        if (findBattleFighter(this.state.battle, event.fighterId)?.sideId === this.deps.sideId) this.callOff("fallen");
        break;
      case "heard":
        this.told.heard(event.by);
        break;
      default:
    }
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
    this.told.say(describeCalledOff(why));
    this.screen.isToChange();
  }

  /** Picks a fighter to send about, or, in a fight, makes them the one acting, or next to act; `add` lets one go who is that already. */
  private choose(fighterId: BattleFighterId, add = false): void {
    if (this.state.phase === "walking") this.chosen.pickOne(fighterId, add);
    else if (add && this.chosen.acting?.id === fighterId) this.letGo();
    else if (this.told.allows(this.orders.choose(fighterId))) this.chosen.noteActing(fighterId);
  }

  /** Nobody is picked any more to send about: those on their way walk on. In a fight, whoever was chosen to act isn't any more. */
  private letGo(): void {
    if (this.state.phase === "walking") this.chosen.pickNobody();
    else this.told.allows(this.orders.letGo());
  }

  /** A click on the board chooses one of the player's own who stands there, or sends those chosen. */
  private pointAt(pointing: BoardIntent): void {
    const there = this.pointing.whoStandsAt(pointing);
    const command = this.pointing.asks(pointing);
    if (there?.sideId === this.deps.sideId) this.choose(there.id, pointing.type === "pointAtFighter" && pointing.add);
    else if (command?.type === "walk" || command?.type === "strike" || (command?.type === "useDoor" && this.state.phase === "fighting")) this.order(command);
    else if (command) this.dispatch(command);
  }

  /** Goes back to an earlier moment of the battle, even once it is over, until the player has left the field. */
  private goBack(to: number): void {
    if (!this.deps.goesBack || this.finished) return;
    this.orders.callOff();
    this.deps.session.goBack(to);
    this.told.of(null);
    this.chosen.pickEverybody();
    this.sight.forget();
    this.pause.set(false);
    this.computer.startAgain();
  }

  private leave(): void {
    if (this.state.phase !== "over" || this.finished) return;
    this.finished = true;
    this.deps.finish(this.state, this.deps.session.course);
  }

  /** Carries out what the player asked for, telling them why not when it can't be done. */
  private dispatch(command: TacticalCommand): void {
    const outcome = this.deps.session.dispatch(command);
    if (this.told.allows(outcome.ok ? null : outcome.refusal)) this.pause.goOnAfterOrder(this.state.phase === "walking");
  }

  /** Has the one acting do this in the fight, or whoever acts next once their turn comes. */
  private order(command: Exclude<FightCommand, { type: "activate" }>): void {
    this.told.allows(this.orders.order(command));
  }
}
