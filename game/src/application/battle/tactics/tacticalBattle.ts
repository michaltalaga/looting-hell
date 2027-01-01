import type { BattleFighter, BattleFighterId, BattleState, SideId } from "../../../domain/battle/battleState";
import { lastSideStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalFact, TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { FighterKind } from "../../../domain/model/fighterKind";
import type { EventBus, Unsubscribe } from "../../../domain/ports/eventBus";
import type { AskShown, BoardSign, TurnShown } from "../../view/battle/battlePicture";
import type { BoardIntent, TacticalIntent } from "../../view/battle/tacticalIntent";
import { ComputersTurns } from "./computersTurns";
import { findSigns, goalSigns } from "./goalSign";
import type { FightCommand } from "./ordersAhead";
import { OrdersAhead } from "./ordersAhead";
import { Asked } from "./player/asked";
import { Askings } from "./player/askings";
import { Attention } from "./player/attention";
import { Chosen } from "./player/chosen";
import { Highlights } from "./player/highlights";
import { Pause } from "./player/pause";
import type { ScreenDeps } from "./player/playersScreen";
import { PlayersScreen } from "./player/playersScreen";
import { Pointing } from "./player/pointing";
import { Sight } from "./player/sight";
import { Told } from "./player/told";
import { WhatHappened } from "./player/whatHappened";
import type { TacticalHighlights } from "./tacticalHighlights";
import { kindOf } from "./tacticalModel";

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
  private readonly asked = new Asked();
  private readonly askings: Askings;
  private readonly pointing: Pointing;
  private readonly lit: Highlights;
  private readonly told = new Told();
  private readonly attention: Attention;
  private readonly pause = new Pause();
  private readonly computer: ComputersTurns;
  private readonly screen: PlayersScreen;
  private readonly whatHappened: WhatHappened;
  private finished = false;

  constructor(deps: TacticalBattleDeps) {
    const { session, sideId, computer } = deps;
    const { asked } = this;
    this.deps = deps;
    const sight = this.sight = new Sight(session, sideId);
    const orders = this.orders = new OrdersAhead({ session, sideId, seen: () => sight.enemies, asked });
    const chosen = this.chosen = new Chosen(session, sideId, orders);
    this.askings = new Askings(session, { chosen, orders, asked });
    const pointing = this.pointing = new Pointing(session, sideId, { sight, chosen, orders, asked });
    this.lit = new Highlights(session, sideId, { sight, chosen, pointing, orders });
    this.attention = new Attention(session, sideId, { chosen, told: this.told });
    this.computer = new ComputersTurns(session, computer, sideId);
    const screen = this.screen = new PlayersScreen(deps, { sight, chosen, orders, asked, pause: this.pause, told: this.told });
    this.whatHappened = new WhatHappened(session, sideId, { chosen, orders, screen, pause: this.pause, told: this.told, computer: this.computer });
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

  /** What the player can tell the one acting, or picked alone, to do besides plain blows. */
  get asks(): readonly AskShown[] {
    return this.askings.now;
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

  /** Whether a click where the player points has somebody break down what stands in their way. */
  get isAtBarrier(): boolean {
    return this.pointing.isAtBarrier;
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
      this.whatHappened.hear(event);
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
      this.whatHappened.goOnWithOrders();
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
      case "pointAtBarrier":
        return this.pointAt(intent);
      case "askFor":
        return this.askFor(intent);
      case "putDown":
        return this.state.phase === "fighting" ? this.order({ ...intent, sideId }) : this.dispatch({ ...intent, sideId });
      case "load":
        return this.order({ ...intent, sideId });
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

  /** Has one of them do something of their own: a call at once, a blow once the player says at whom; asked for again, that one is a plain blow after all. */
  private askFor({ fighterId, traitId }: Extract<TacticalIntent, { type: "askFor" }>): void {
    const { sideId, state: { phase } } = this;
    const asking = this.askings.find(fighterId, traitId);
    if (!asking) return;
    if (asking.kind.asked === "blow") return this.asked.turn(fighterId, asking.trait);
    const call = { type: "call", sideId, fighterId, trait: traitId } as const;
    if (phase === "fighting") this.order(call);
    else this.dispatch(call);
  }

  /** Picks a fighter to send about, or, in a fight, makes them the one acting, or next to act; `add` lets one go who is that already. */
  private choose(fighterId: BattleFighterId, add = false): void {
    this.asked.drop();
    if (this.state.phase === "walking") this.chosen.pickOne(fighterId, add);
    else if (add && this.chosen.acting?.id === fighterId) this.letGo();
    else if (this.told.allows(this.orders.choose(fighterId))) this.chosen.noteActing(fighterId);
  }

  /** Whoever was to do something else than strike a plain blow isn't; or else nobody is picked any more to send about, and those on their way walk on. In a fight, whoever was chosen to act isn't any more. */
  private letGo(): void {
    if (this.asked.drop()) return;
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
    this.asked.drop();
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
    if (this.told.allows(this.orders.order(command)) && command.type === "strike") this.asked.drop();
  }
}
