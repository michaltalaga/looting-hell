import { applyTacticalEvent, applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter, BattleFighterId, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { notStriking } from "../../../domain/battle/blow";
import type { Point } from "../../../domain/battle/point";
import { isSameSpot } from "../../../domain/battle/point";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf } from "../../../domain/battle/tacticalState";
import type { Trait } from "../../../domain/battle/trait";
import { turnLeft } from "../../../domain/battle/turnLeft";
import { enemiesToStrike } from "../../../domain/battle/walks";
import { FighterMoves } from "./fighterMoves";
import { loadedSince } from "./loadedSince";
import type { Asked } from "./player/asked";
import type { TacticalOutcome } from "./commandOutcome";
import { handleTacticalCommand } from "./tacticalCommands";
import type { SessionContext, TacticalSession } from "./tacticalSession";
import { takingUp } from "./takingUp";
import { isUsedUp } from "./turns";

/** What a side may be told to do in its turn. */
export type FightCommand = Extract<TacticalCommand, { type: "activate" | "walk" | "strike" | "call" | "load" | "useDoor" | "putDown" | "endActivation" }>;

/** An order not carried out yet, and whose it is. */
interface Order {
  readonly fighterId: BattleFighterId;
  readonly command: FightCommand;
}

/** Why an order can't be carried out only yet. */
const NOT_YET: ReadonlySet<TacticalRefusal["code"]> = new Set(["stillMoving", "notYourTurn"]);

/** What it takes to give orders ahead: the battle, whose they are, and the enemies this side has in sight now. */
export interface OrdersAheadDeps {
  readonly session: TacticalSession;
  readonly sideId: SideId;
  readonly seen: () => ReadonlySet<BattleFighterId>;
  /** What whoever acts is to do in place of a plain blow; none: nothing ever. */
  readonly asked?: Pick<Asked, "of">;
}

/**
 * The orders a side gives in a fight, carried out one after the other, each as soon as the rules let it: at once, or once whoever
 * is on the way has arrived, or the enemy has had their turn. So the player orders what comes next while somebody still walks.
 * Orders are given on the `outlook`, the battle as it is to stand by then, in which only what the side sees counts: neither what
 * is offered ahead nor what is refused says anything about enemies out of sight.
 */
export class OrdersAhead {
  private readonly deps: OrdersAheadDeps;
  private waiting: readonly Order[] = [];
  /** The enemies in sight as the last order was given: one more, and the player may want to think again. */
  private known: ReadonlySet<BattleFighterId> = new Set();
  /** The outlook last worked out, and from what: it is asked for several times a frame. */
  private last: { readonly state: TacticalState; readonly waiting: readonly Order[]; readonly outlook: TacticalState } | null = null;

  /** What the one acting could be told to do last, and what that was worked out from: finding their ways takes a while, and somebody moves in nearly every frame. */
  private lastMoves: { readonly outlook: TacticalState; readonly asked: Trait | undefined; readonly from: string; readonly moves: FighterMoves } | null = null;

  constructor(deps: OrdersAheadDeps) {
    this.deps = deps;
  }

  /** The battle as the side can expect it to stand once everybody is where they are going and all orders are carried out: its own turn, and none of the enemy but those it sees, where they are now. */
  get outlook(): TacticalState {
    const { state } = this.deps.session;
    if (this.last?.state !== state || this.last.waiting !== this.waiting) this.last = { state, waiting: this.waiting, outlook: this.lookAhead(this.waiting) };
    return this.last.outlook;
  }

  /** Whoever of the side acts at this moment, done with their part or not. */
  get actingNow(): BattleFighter | null {
    const { activation, battle } = this.deps.session.state;
    const acting = activation && findBattleFighter(battle, activation.fighterId);
    return acting?.sideId === this.deps.sideId ? acting : null;
  }

  /** Whoever acts now, or is to act next, as they are to stand by then; nobody while that isn't chosen. */
  get acting(): BattleFighter | null {
    const { activation, battle } = this.outlook;
    return (activation && findBattleFighter(battle, activation.fighterId)) ?? null;
  }

  /** What they can be told to do: the very same until anything changes that has to do with it. */
  get moves(): FighterMoves | null {
    const { acting, outlook } = this;
    if (!acting || !outlook.activation) return null;
    const asked = this.deps.asked?.of(acting.id);
    if (this.lastMoves?.outlook === outlook && this.lastMoves.asked === asked) return this.lastMoves.moves;
    const { board: _board, clock: _clock, ...standing } = outlook.battle;
    const from = JSON.stringify([outlook.activation, standing, asked?.id]);
    const moves = this.lastMoves?.from === from ? this.lastMoves.moves : new FighterMoves(outlook, acting, outlook.activation, this.contextOf(outlook), asked);
    this.lastMoves = { outlook, asked, from, moves };
    return moves;
  }

  /** Where those of the side are to stand by then who aren't there yet. */
  get places(): readonly Point[] {
    return fightersOf(this.deps.session.state, this.deps.sideId).flatMap(({ id, at }) => {
      const there = findBattleFighter(this.outlook.battle, id)?.at ?? at;
      return isSameSpot(there, at) ? [] : [there];
    });
  }

  /** Whether any order still waits. */
  get isWaiting(): boolean {
    return this.waiting.length > 0;
  }

  /** Those whose orders still wait. */
  get ordered(): ReadonlySet<BattleFighterId> {
    return new Set(this.waiting.map(({ fighterId }) => fighterId));
  }

  /** Where the enemies stand whom somebody is to strike. */
  get targets(): readonly Point[] {
    return this.waiting.flatMap(({ command }) => (command.type === "strike" ? (findBattleFighter(this.deps.session.state.battle, command.targetId)?.at ?? []) : []));
  }

  /** Has this fighter be the next to act, which ends the turn of whoever is on the way; choosing somebody with orders that wait takes these back, and all after them. */
  choose(fighterId: BattleFighterId): TacticalRefusal | null {
    if (this.outlook.activation?.fighterId === fighterId) return null;
    const before = this.waiting.slice(0, Math.max(0, this.waiting.findIndex((order) => order.fighterId === fighterId)));
    if (this.lookAhead(before).activation?.fighterId === fighterId) {
      this.waiting = before;
      return null;
    }
    const kept = withoutMereChoice(this.ordered.has(fighterId) ? before : this.waiting);
    const problem = this.whyNotDone(kept);
    return problem ? this.refused(problem) : this.give(fighterId, { type: "activate", sideId: this.deps.sideId, fighterId }, kept);
  }

  /** Orders this of whoever is to act by then; refused at once where it couldn't be done. Whoever has to come up to an enemy before they can strike them does that first. */
  order(command: Exclude<FightCommand, { type: "activate" }>): TacticalRefusal | null {
    const fighterId = this.outlook.activation?.fighterId ?? "";
    const first = command.type === "strike" ? this.moves?.comeTo(command.targetId) : null;
    const problem = first ? this.give(fighterId, { type: "walk", sideId: command.sideId, fighterId, to: first.to }, this.waiting) : null;
    return problem ?? this.give(fighterId, command, this.waiting);
  }

  /** Has nobody chosen any more, one step at a time: takes back the last choice while it waits with no orders, or else all orders that wait, or else the turn of the one acting, who may have done nothing in it. */
  letGo(): TacticalRefusal | null {
    const { session, sideId } = this.deps;
    if (this.isWaiting) {
      const kept = withoutMereChoice(this.waiting);
      this.waiting = kept.length < this.waiting.length ? kept : [];
      return null;
    }
    const { acting, outlook } = this;
    if (!acting) return null;
    if (this.hasBegun(outlook)) return this.refused({ code: "alreadyBegun", fighterId: acting.id });
    const outcome = session.dispatch({ type: "deactivate", sideId });
    return outcome.ok ? null : outcome.refusal;
  }

  /** Takes back all orders not carried out yet. */
  callOff(): void {
    this.waiting = [];
  }

  /** Whether an enemy has come in sight who wasn't as the last order was given, while any still waits. */
  meetSomebodyNew(): boolean {
    return this.isWaiting && [...this.deps.seen()].some((id) => !this.known.has(id));
  }

  /** Carries out all orders whose moment has come. One that can't be done after all, as when somebody has taken the cell meanwhile, calls off the rest. */
  carryOut(): TacticalRefusal | null {
    const { session } = this.deps;
    while (this.waiting.length > 0 && !this.isOnlyChoosing()) {
      const [{ fighterId, command }, ...others] = this.waiting as readonly [Order, ...Order[]];
      const { activation } = session.state;
      const isOver = command.type === "endActivation" && activation?.fighterId !== fighterId;
      const endsFirst = command.type === "activate" && this.hasBegun(session.state) && activation?.fighterId !== fighterId;
      const now: FightCommand = endsFirst ? { type: "endActivation", sideId: command.sideId } : command;
      if (!isOver) {
        const outcome = handleTacticalCommand(session.state, now, session.context);
        if (!outcome.ok && NOT_YET.has(outcome.refusal.code)) return null;
      }
      if (!endsFirst) this.waiting = others;
      const outcome = isOver ? null : session.dispatch(now);
      if (outcome && !outcome.ok) {
        this.waiting = [];
        return outcome.refusal;
      }
    }
    return null;
  }

  /** Whether the player has only chosen who is next so far, while somebody is still on the way: until those arrive the player may change their mind. */
  private isOnlyChoosing(): boolean {
    return this.deps.session.busy && this.waiting.every(({ command }) => command.type === "activate" || command.type === "endActivation");
  }

  private give(fighterId: BattleFighterId, command: FightCommand, kept: readonly Order[]): TacticalRefusal | null {
    const order = { fighterId, command };
    const outcome = this.given(this.lookAhead(kept), order);
    if (!outcome.ok) return this.refused(outcome.refusal);
    this.waiting = [...kept, order];
    this.known = this.deps.seen();
    return this.carryOut();
  }

  private refused(refusal: TacticalRefusal): TacticalRefusal {
    this.deps.session.refuse(refusal);
    return refusal;
  }

  /** Why whoever acts by then isn't done, so nobody else can be chosen: they have begun, and could still strike somebody, or nobody is on the way and the player looks at the choice they have. */
  private whyNotDone(kept: readonly Order[]): TacticalRefusal | null {
    const { session, sideId } = this.deps;
    const by = this.lookAhead(kept);
    const acting = by.activation && findBattleFighter(by.battle, by.activation.fighterId);
    if (!acting || !this.hasBegun(by)) return null;
    const isAtRest = kept.length === 0 && !session.busy && session.state.sideToAct === sideId;
    return isAtRest || this.inReachOf(acting, by, session.context).length > 0 ? { code: "anotherActing", fighterId: acting.id } : null;
  }

  private lookAhead(orders: readonly Order[]): TacticalState {
    let by = this.settled(this.expected());
    for (const order of orders) {
      const outcome = this.given(by, order);
      // Something has come between since: it is told of once it is this order's turn.
      if (!outcome.ok) break;
      by = this.settled(outcome.state);
    }
    return by;
  }

  /** What an order would do to the battle as it is to stand by then: an enemy struck at still stands, as nobody knows what the dice will say. */
  private given(by: TacticalState, { fighterId, command }: Order): TacticalOutcome {
    const from = command.type === "activate" && this.hasBegun(by) && by.activation?.fighterId !== fighterId ? this.settled(hasActed(by, this.contextOf(by))) : by;
    const outcome = handleTacticalCommand(from, command, this.contextOf(from));
    return outcome.ok && command.type === "endActivation" ? { ...outcome, state: hasActed(from, this.contextOf(from)) } : outcome;
  }

  /** The battle now as the side sees it. */
  private expected(): TacticalState {
    const { session: { state }, sideId } = this.deps;
    const seen = this.deps.seen();
    const { actingNow } = this;
    return { ...state, sideToAct: sideId, activation: actingNow ? state.activation : null, battle: { ...state.battle, fighters: state.battle.fighters.filter((fighter) => fighter.sideId === sideId || !isStanding(fighter) || seen.has(fighter.id)) } };
  }

  /** The battle once everybody has got where they are going, struck whom they strike at, and taken up what they went for, with whoever can do nothing more having acted, and the next round begun if all of the side have. */
  private settled(state: TacticalState): TacticalState {
    const { session: { context: { turns } }, sideId } = this.deps;
    const arrivedAll = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((fighter) => arrived(fighter, sideId)) } };
    const there = takingUp(arrivedAll, this.contextOf(arrivedAll))?.state ?? arrivedAll;
    const by = isUsedUp(there, this.contextOf(there)) ? hasActed(there, this.contextOf(there)) : there;
    const isRoundOver = !by.activation && fightersOf(by, sideId).every((fighter) => !turns.isYetToAct(by, fighter));
    return isRoundOver ? applyTacticalEvent(by, { type: "roundStarted", round: by.round + 1, sideId }) : by;
  }

  /** Whether the fighter acting has done anything yet that counts: until then another may act in their place. */
  private hasBegun({ activation }: TacticalState): boolean {
    return activation !== null && this.deps.session.context.allowance.hasBegun(activation);
  }

  /** The enemies whom the fighter acting by then could strike with what they have left. */
  private inReachOf(acting: BattleFighter, by: TacticalState, context: SessionContext): readonly BattleFighter[] {
    return by.activation ? enemiesToStrike(by, acting, turnLeft(by.battle, acting, by.activation, context).effort, context) : [];
  }

  private contextOf({ battle }: TacticalState): SessionContext {
    const { context } = this.deps.session;
    return { ...context, space: context.space.withOpen(battle.openDoors ?? []) };
  }
}

/** The orders without the last one if it only chose somebody, who was told nothing yet: they give way to whoever is chosen instead, with no orders of their own. */
function withoutMereChoice(orders: readonly Order[]): readonly Order[] {
  return orders.at(-1)?.command.type === "activate" ? orders.slice(0, -1) : orders;
}

/** The battle with the fighter acting done for this round, and what they shot loaded again where they leave enough for it. A free blow is nobody's turn: the round begins after it. */
function hasActed(state: TacticalState, context: SessionContext): TacticalState {
  const { activation } = state;
  if (!activation) return state;
  const { fighterId, isFree } = activation;
  const done = applyTacticalEvents(state, [...loadedSince(state, fighterId, context), { type: "activationEnded", fighterId, next: null }]);
  return isFree ? { ...done, spent: [] } : done;
}

/** One of the side's own at the end of their way. Where an enemy goes isn't known until they are there: they stand where they are now. */
function arrived(fighter: BattleFighter, sideId: SideId): BattleFighter {
  const end = fighter.sideId === sideId ? fighter.route.at(-1) : undefined;
  return { ...notStriking(fighter), at: end ?? fighter.at, route: [], activity: isStanding(fighter) ? "idle" : fighter.activity };
}
