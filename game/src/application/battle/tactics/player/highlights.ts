import type { BattleFighter, SideId } from "../../../../domain/battle/battleState";
import { findBattleFighter } from "../../../../domain/battle/battleState";
import { armsOf, bestStrike } from "../../../../domain/battle/strikes";
import { fightersOf } from "../../../../domain/battle/tacticalState";
import { freeEffort } from "../../../../domain/battle/turnLeft";
import type { GroundCells, ReachedCells } from "../../../view/battle/boardHighlights";
import { NOT_REACHED, NOTHING_LIT } from "../../../view/battle/boardHighlights";
import type { Aim } from "../fighterMoves";
import { aimsAt } from "../fighterMoves";
import { wayOutFor } from "../goalSign";
import type { OrdersAhead } from "../ordersAhead";
import type { TacticalHighlights } from "../tacticalHighlights";
import type { TacticalSession } from "../tacticalSession";
import type { Chosen } from "./chosen";
import type { Pointing } from "./pointing";
import type { Sight } from "./sight";
import { WeaponReach } from "./weaponReach";

/** What it takes to know what is lit up: what the player sees, commands, points at and has ordered. */
interface LitBy {
  readonly sight: Sight;
  readonly chosen: Chosen;
  readonly pointing: Pointing;
  readonly orders: OrdersAhead;
}

/** What of the board is lit up for the player now. */
export class Highlights {
  private readonly session: TacticalSession;
  private readonly sideId: SideId;
  private readonly sight: Sight;
  private readonly chosen: Chosen;
  private readonly pointing: Pointing;
  private readonly orders: OrdersAhead;
  private readonly weapons = new WeaponReach();
  /** The ground as it was looked over last, and past whom: it stays the same one until one of them moves. */
  private lastGround: { readonly past: string; readonly ground: GroundCells } | null = null;
  /** Whether the player looks the ground over: all that the enemies in sight watch is shown, how far the weapons of those picked reach, and the cells that can be walked on and those that are closed, where there are any to see. */
  isLookedOver = false;

  constructor(session: TacticalSession, sideId: SideId, { sight, chosen, pointing, orders }: LitBy) {
    this.session = session;
    this.sideId = sideId;
    this.sight = sight;
    this.chosen = chosen;
    this.pointing = pointing;
    this.orders = orders;
  }

  get now(): TacticalHighlights {
    const { state } = this.session;
    const isWalking = state.phase === "walking";
    const moves = { ...NOTHING_LIT, aims: [], ...(isWalking ? { aims: this.surprise } : this.moves) };
    const { targets } = this.orders;
    const { space } = this.session.context;
    const watched = this.sight.watchedBy((watcher) => this.isLookedOver || this.pointing.isAtGroundOf(watcher), this.chosen.noticedShare);
    // Only on cells one can see is there any telling them apart, those free to walk on from those closed.
    const under = this.isLookedOver && !space.isSeamless ? { ...this.ground, watched } : { watched };
    return { ...moves, targets: targets.length > 0 ? [...moves.targets, ...targets] : moves.targets, ...under, reach: this.reach, hasLines: this.isLookedOver || !isWalking, wayOut: wayOutFor(state, this.sideId, this.session.context.goals), pointed: this.pointing.cellAmong(moves) };
  }

  /** The strike on the enemy pointed at that one of those picked can make from where they stand, while nobody fights: a click there does just that. */
  private get surprise(): readonly Aim[] {
    const { state, context } = this.session;
    const { command } = this.pointing;
    if (command?.type !== "attack") return [];
    const target = findBattleFighter(state.battle, command.targetId);
    const [plan] = (target ? this.pickedAndStill : []).flatMap((fighter) => bestStrike(state, fighter, target as BattleFighter, freeEffort(state.battle, fighter, context), context) ?? []);
    // The blow struck before anybody knows of them costs nothing of a turn.
    return aimsAt(command.targetId, plan, context).map((aim) => ({ ...aim, points: 0 }));
  }

  /** Those picked who are on no way anywhere. */
  private get pickedAndStill(): readonly BattleFighter[] {
    return fightersOf(this.session.state, this.sideId).filter(({ id, route }) => this.chosen.picked.has(id) && route.length === 0);
  }

  /** The ground that weapons reach, where no cells are seen that would tell it: those of the one acting, from where they would stop, or while nobody fights those of all who are picked and could strike first. */
  private get reach(): ReachedCells {
    const { state, context } = this.session;
    if (!context.space.isSeamless) return NOT_REACHED;
    if (state.phase === "walking") return this.isLookedOver || this.pointing.command?.type === "attack" ? this.weapons.of(this.pickedAndStill.map((fighter) => ({ fighter, arms: armsOf(state, fighter, context) })), state, context) : NOT_REACHED;
    const striking = state.phase === "fighting" ? this.orders.moves?.strikingAfter(this.pointing.way) : null;
    return striking ? this.weapons.of([striking], this.orders.outlook, context) : NOT_REACHED;
  }

  /** What the one acting can do now, or can be told to do next. */
  private get moves(): Partial<TacticalHighlights> {
    if (this.session.state.phase !== "fighting") return {};
    const { moves } = this.orders;
    if (!moves) return { acting: this.orders.actingNow?.at ?? null };
    const { acting, walks, ready, targets, aims } = moves;
    return { acting, walks, ready, targets, aims, way: this.pointing.way };
  }

  private get ground(): GroundCells {
    const { space } = this.session.context;
    const { standing } = this.sight;
    const past = JSON.stringify(standing.map(({ at }) => at));
    if (this.lastGround?.past !== past) this.lastGround = { past, ground: { open: space.cells.filter((cell) => !standing.some((fighter) => space.crowds(fighter.at, cell))), closed: space.closed } };
    return this.lastGround.ground;
  }
}
