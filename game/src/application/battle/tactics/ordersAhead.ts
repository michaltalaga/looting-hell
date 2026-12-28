import type { BattleFighter, BattleFighterId, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { notStriking } from "../../../domain/battle/blow";
import type { Point } from "../../../domain/battle/point";
import { isSameSpot } from "../../../domain/battle/point";
import type { StrikeOdds, TacticalRules } from "../../../domain/battle/ports/tacticalRules";
import { bestStrike } from "../../../domain/battle/strikes";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf, isInFight } from "../../../domain/battle/tacticalState";
import { enemiesWithinReach, walksOf } from "../../../domain/battle/walks";
import { isUsedUp } from "./onTheWay";
import type { TacticalOutcome } from "./tacticalCommands";
import { handleTacticalCommand } from "./tacticalCommands";
import type { SessionContext, TacticalSession } from "./tacticalSession";
import { takingUp } from "./takingUp";

/** What a side may be told to do in its turn. */
export type FightCommand = Extract<TacticalCommand, { type: "activate" | "walk" | "strike" | "useDoor" | "putDown" | "endActivation" }>;

/** An enemy the fighter acting may strike, and what striking it would do. */
export interface Aim {
  readonly fighterId: BattleFighterId;
  readonly odds: StrikeOdds;
  /** From how many cells away it would be heard. */
  readonly loudness: number;
}

/** The strike with these odds as an aim at this enemy; none where nothing reaches them. */
export function aimsAt(fighterId: BattleFighterId, odds: StrikeOdds | null | undefined, tactics: TacticalRules): readonly Aim[] {
  return odds ? [{ fighterId, odds, loudness: tactics.loudness(odds.weapon) }] : [];
}

/** What a fighter can be told to do from where they stand, or are to stand by then: the cells to walk to, and the enemies to strike. */
export interface Moves {
  readonly acting: Point;
  readonly walks: readonly Point[];
  readonly targets: readonly Point[];
  readonly aims: readonly Aim[];
}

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

  /** What they can be told to do. */
  get moves(): Moves | null {
    const { acting, outlook } = this;
    if (!acting || !outlook.activation) return null;
    const { walked } = outlook.activation;
    const context = this.contextOf(outlook);
    const inReach = enemiesWithinReach(outlook, acting, context);
    const aims = inReach.flatMap((enemy) => aimsAt(enemy.id, bestStrike(outlook, acting, enemy, walked, context), context.tactics));
    const walks = walksOf(outlook.battle, acting, context.tactics.steps(acting, outlook.battle) - walked, context).map(({ to }) => to);
    return { acting: acting.at, walks, targets: inReach.map(({ at }) => at), aims };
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

  /** Orders this of whoever is to act by then; refused at once where it couldn't be done. */
  order(command: Exclude<FightCommand, { type: "activate" }>): TacticalRefusal | null {
    return this.give(this.outlook.activation?.fighterId ?? "", command, this.waiting);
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
      const endsFirst = command.type === "activate" && hasBegun(session.state) && activation?.fighterId !== fighterId;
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
    if (!acting || !hasBegun(by)) return null;
    const isAtRest = kept.length === 0 && !session.busy && session.state.sideToAct === sideId;
    return isAtRest || enemiesWithinReach(by, acting, session.context).length > 0 ? { code: "anotherActing", fighterId: acting.id } : null;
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
    const from = command.type === "activate" && hasBegun(by) && by.activation?.fighterId !== fighterId ? this.settled(hasActed(by)) : by;
    const outcome = handleTacticalCommand(from, command, this.contextOf(from));
    return outcome.ok && (command.type === "strike" || command.type === "endActivation") ? { ...outcome, state: hasActed(from) } : outcome;
  }

  /** The battle now as the side sees it, whoever strikes having done so. */
  private expected(): TacticalState {
    const { session: { state }, sideId } = this.deps;
    const seen = this.deps.seen();
    const { actingNow } = this;
    const by = { ...state, sideToAct: sideId, activation: actingNow ? state.activation : null, battle: { ...state.battle, fighters: state.battle.fighters.filter((fighter) => fighter.sideId === sideId || !isStanding(fighter) || seen.has(fighter.id)) } };
    return actingNow?.blow ? hasActed(by) : by;
  }

  /** The battle once everybody has got where they are going, and taken up what they went for, with whoever can do nothing more having acted, and the next round begun if all of the side have. */
  private settled(state: TacticalState): TacticalState {
    const { sideId } = this.deps;
    const arrivedAll = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((fighter) => arrived(fighter, sideId)) } };
    const there = takingUp(arrivedAll, this.contextOf(arrivedAll))?.state ?? arrivedAll;
    const by = isUsedUp(there, this.contextOf(there)) ? hasActed(there) : there;
    const isRoundOver = !by.activation && fightersOf(by, sideId).every((fighter) => !isInFight(by, fighter) || by.spent.includes(fighter.id));
    return isRoundOver ? { ...by, spent: [] } : by;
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

/** Whether the fighter acting has done anything yet: until then another may act in their place. */
function hasBegun({ activation }: TacticalState): boolean {
  return activation !== null && (activation.walked > 0 || activation.struck);
}

/** The battle with the fighter acting done for this round. A free blow is nobody's turn: the round begins after it. */
function hasActed(state: TacticalState): TacticalState {
  const { activation, spent } = state;
  return activation ? { ...state, activation: null, spent: activation.isFree ? [] : [...spent, activation.fighterId] } : state;
}

/** One of the side's own at the end of their way. Where an enemy goes isn't known until they are there: they stand where they are now. */
function arrived(fighter: BattleFighter, sideId: SideId): BattleFighter {
  const end = fighter.sideId === sideId ? fighter.route.at(-1) : undefined;
  return { ...notStriking(fighter), at: end ?? fighter.at, route: [], activity: isStanding(fighter) ? "idle" : fighter.activity };
}
