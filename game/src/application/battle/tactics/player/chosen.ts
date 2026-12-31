import type { BattleFighter, BattleFighterId, SideId } from "../../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../../domain/battle/battleState";
import type { Point } from "../../../../domain/battle/point";
import { fightersOf } from "../../../../domain/battle/tacticalState";
import { noticedShare } from "../../../../domain/battle/traits";
import type { TurnShown } from "../../../view/battle/battlePicture";
import type { OrdersAhead } from "../ordersAhead";
import { turnOf } from "../pointsTold";
import type { TacticalSession } from "../tacticalSession";

/** Whom the player commands now: those they have picked while their band walks about freely, and in a fight the one acting, or ordered next. */
export class Chosen {
  private readonly session: TacticalSession;
  private readonly sideId: SideId;
  private readonly orders: OrdersAhead;
  private ids: ReadonlySet<BattleFighterId>;
  /** Whom the player chose last: the next fighter is the one after them. */
  private last: BattleFighterId | null = null;

  constructor(session: TacticalSession, sideId: SideId, orders: OrdersAhead) {
    this.session = session;
    this.sideId = sideId;
    this.orders = orders;
    this.ids = this.everybody;
  }

  /** Who goes where the player points next, while they walk about freely. */
  get picked(): ReadonlySet<BattleFighterId> {
    return this.ids;
  }

  /** Whom the player gives orders to in a fight: the one acting, or whoever is to act next, as they are to stand by then; nobody while that isn't chosen. */
  get acting(): BattleFighter | null {
    return this.session.state.phase === "fighting" ? this.orders.acting : null;
  }

  /** The action points they have left by then; null while there is nobody. */
  get turn(): TurnShown | null {
    const { acting, orders: { outlook } } = this;
    return acting && outlook.activation ? turnOf(outlook.battle, acting, outlook.activation, this.session.context) : null;
  }

  /** Those of whom nothing more is asked now: they have acted this round, and got where they were going, or the player sends others about. */
  get atRest(): ReadonlySet<BattleFighterId> {
    const { state, context: { turns } } = this.session;
    const isDone = (fighter: BattleFighter | undefined) => !fighter || (fighter.route.length === 0 && !turns.isYetToAct(state, fighter));
    if (state.phase !== "walking") return new Set(state.spent.filter((id) => isDone(findBattleFighter(state.battle, id))));
    return new Set(this.band.flatMap(({ id }) => (this.ids.has(id) ? [] : [id])));
  }

  /** Up to which share of the usual distance those picked are noticed: as whoever of them is the easiest to notice. */
  get noticedShare(): number {
    const shares = this.band.filter(({ id }) => this.ids.has(id)).map((fighter) => noticedShare(fighter, this.session.context));
    return shares.length > 0 ? Math.max(...shares) : 1;
  }

  /** The player's fighters who are on their way somewhere. */
  get underWay(): readonly BattleFighter[] {
    return this.band.filter(({ route }) => route.length > 0);
  }

  /** Where those of the player's are bound who are on the way, or are to go somewhere once their turn comes. */
  get bound(): readonly Point[] {
    return this.session.state.phase === "fighting" ? this.orders.places : this.underWay.flatMap(({ route }) => route.slice(-1));
  }

  pickEverybody(): void {
    this.ids = this.everybody;
  }

  pickNobody(): void {
    this.ids = new Set();
  }

  /** Picks those of the player's own among these who can still go anywhere, instead of those picked before or beside them. */
  pick(fighterIds: readonly BattleFighterId[], add = false): void {
    const { everybody } = this;
    const own = fighterIds.filter((id) => everybody.has(id));
    if (own.length > 0) this.ids = new Set([...(add ? this.ids : []), ...own]);
  }

  /** Picks one alone, or beside the others, or takes them out again. */
  pickOne(fighterId: BattleFighterId, add: boolean): void {
    this.last = fighterId;
    if (add && this.ids.has(fighterId)) this.ids = new Set([...this.ids].filter((id) => id !== fighterId));
    else this.pick([fighterId], add);
  }

  /** The player has made one of theirs the one who acts, or is to act next. */
  noteActing(fighterId: BattleFighterId): void {
    this.last = fighterId;
  }

  /** Whoever comes this many places after the last one chosen, in the order of the band and round again, among those who can still do something. */
  next(step: 1 | -1): BattleFighterId | null {
    const { turns } = this.session.context;
    const isWalking = this.session.state.phase === "walking";
    const state = isWalking ? this.session.state : this.orders.outlook;
    const band = fightersOf(state, this.sideId);
    const canAct = (fighter: BattleFighter) => (isWalking ? isStanding(fighter) : turns.isYetToAct(state, fighter));
    const last = band.findIndex(({ id }) => id === (this.acting?.id ?? this.last));
    // With nobody chosen yet, the first one comes next, and the last one before.
    const from = last < 0 && step < 0 ? 0 : last;
    const after = band.map((_, index) => band[(from + step * (index + 1) + band.length * 2) % band.length] as BattleFighter);
    return after.find(canAct)?.id ?? null;
  }

  private get band(): readonly BattleFighter[] {
    return fightersOf(this.session.state, this.sideId);
  }

  /** All of the player's who can be sent anywhere. */
  private get everybody(): ReadonlySet<BattleFighterId> {
    return new Set(this.band.filter(isStanding).map(({ id }) => id));
  }
}
