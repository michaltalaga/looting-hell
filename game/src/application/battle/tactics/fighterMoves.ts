import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";
import type { Walk } from "../../../domain/battle/ports/gridSpace";
import type { StrikeOdds, TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { armsOf, bestStrike, weaponsReaching } from "../../../domain/battle/strikes";
import type { Activation, TacticalState } from "../../../domain/battle/tacticalState";
import { having, stepsWalked } from "../../../domain/battle/tacticalState";
import { enemiesWithinReach, walksOf, wayTo } from "../../../domain/battle/walks";
import type { WayShown } from "../../view/battle/boardHighlights";
import { lengthTold } from "./lengths";

/** An enemy the fighter acting may strike, and what striking it would do. */
export interface Aim {
  readonly fighterId: BattleFighterId;
  readonly odds: StrikeOdds;
  /** From how far away it would be heard, as the player is told it, such as "12 steps". */
  readonly heardFrom: string;
}

/** The strike with these odds as an aim at this enemy; none where nothing reaches them. */
export function aimsAt(fighterId: BattleFighterId, odds: StrikeOdds | null | undefined, { tactics, space }: Pick<TacticalKnowledge, "tactics" | "space">): readonly Aim[] {
  return odds ? [{ fighterId, odds, heardFrom: lengthTold(tactics.loudness(odds.weapon), space) }] : [];
}

/** How far beside the ground they can get to the player may point for the nearest spot of it to be meant, in metres: right at a wall, or at somebody's feet. */
const NEAR_ENOUGH = 0.7;

/**
 * What a fighter can be told to do from where they stand, or are to stand by then: the cells to walk to, and the enemies to strike.
 * On ground without cells to choose from, whoever strikes finds the spot to do it from themselves, so all are among these whom they
 * can come up to; and told to go further than they can, they go as far as that.
 */
export class FighterMoves {
  readonly acting: Point;
  readonly walks: readonly Point[];
  readonly targets: readonly Point[];
  readonly aims: readonly Aim[];
  private readonly state: TacticalState;
  private readonly fighter: BattleFighter;
  private readonly activation: Activation;
  private readonly knowledge: TacticalKnowledge;
  /** The walk to each cell. */
  private readonly ways: ReadonlyMap<Point, Walk>;
  /** The walk each enemy can be struck after who is out of reach yet. */
  private readonly comingUpTo: ReadonlyMap<BattleFighterId, Walk>;
  /** The way last asked for: it is for as long as the mouse rests. */
  private last: { readonly to: Point; readonly going: WayShown | null } | null = null;

  /** `activation` is their turn by then: what they have done in it says what they may still do. */
  constructor(state: TacticalState, fighter: BattleFighter, activation: Activation, knowledge: TacticalKnowledge) {
    const { allowance, tactics, space } = knowledge;
    this.state = state;
    this.fighter = fighter;
    this.activation = activation;
    this.knowledge = knowledge;
    this.acting = fighter.at;
    const walks = allowance.forbids("walk", activation) ? [] : walksOf(state.battle, fighter, allowance.stepsLeft(activation, tactics.steps(fighter, state.battle)), knowledge);
    this.walks = walks.map(({ to }) => to);
    this.ways = new Map(walks.map((walk) => [walk.to, walk]));
    const inReach = allowance.forbids("strike", activation) ? [] : enemiesWithinReach(state, fighter, knowledge);
    const mayStrikeAfter = walks.filter(({ steps }) => !allowance.forbids("strike", having(activation, { type: "walk", steps })));
    this.comingUpTo = space.isSeamless ? this.comeUpTo(mayStrikeAfter, state.battle.fighters.filter((other) => other.sideId !== fighter.sideId && isStanding(other) && !inReach.includes(other))) : new Map();
    const comeUpTo = state.battle.fighters.filter(({ id }) => this.comingUpTo.has(id));
    this.targets = [...inReach, ...comeUpTo].map(({ at }) => at);
    this.aims = [
      ...inReach.flatMap((enemy) => this.aimFrom(fighter.at, enemy, stepsWalked(activation))),
      ...comeUpTo.flatMap((enemy) => {
        const { to, steps } = this.comingUpTo.get(enemy.id) as Walk;
        return this.aimFrom(to, enemy, stepsWalked(activation) + steps);
      }),
    ];
  }

  /** Where they have to go first to strike this enemy; null for one they reach as it is, or can't come up to. */
  comeTo(enemyId: BattleFighterId): WayShown | null {
    const walk = this.comingUpTo.get(enemyId);
    return walk ? { to: walk.to, route: walk.route, beyond: [] } : null;
  }

  /** The fighter as they would stand to strike once they have gone this way, or without going anywhere; null where they may not strike any more by then. */
  strikingAfter(way: WayShown | null): BattleFighter | null {
    const walk = way && this.ways.get(way.to);
    const by = walk ? having(this.activation, { type: "walk", steps: walk.steps }) : this.activation;
    return this.knowledge.allowance.forbids("strike", by) ? null : { ...this.fighter, at: walk?.to ?? this.fighter.at };
  }

  /** Where they go who are told to go to this spot; null where nothing leads there. On cells one can see, a cell out of reach is refused instead. */
  goingTo(at: Point): WayShown | null {
    const { space } = this.knowledge;
    if (!space.isSeamless) return null;
    const to = space.cellAt(at);
    if (!to) return null;
    if (this.last?.to !== to) this.last = { to, going: this.lookFor(to, at) };
    return this.last.going;
  }

  private lookFor(to: Point, at: Point): WayShown | null {
    const walk = this.ways.get(to) ?? this.nearestTo(at);
    if (walk) return { to: walk.to, route: walk.route, beyond: [] };
    const { space } = this.knowledge;
    const { fighter, state: { battle } } = this;
    const way = wayTo(battle, fighter, to, this.knowledge)?.route ?? [];
    const end = way.findLastIndex((spot) => this.ways.has(space.cellAt(spot) as Point));
    const last = this.ways.get(space.cellAt(way[end] ?? fighter.at) as Point);
    return last ? { to: last.to, route: last.route, beyond: [last.to, ...way.slice(end + 1)] } : null;
  }

  /** The walk that ends nearest to a spot beside all of them, but near enough to be meant. */
  private nearestTo(at: Point): Walk | null {
    let nearest: Walk | null = null;
    let metres = NEAR_ENOUGH;
    for (const walk of this.ways.values()) {
      const away = metresBetween(walk.to, at);
      if (away < metres) [nearest, metres] = [walk, away];
    }
    return nearest;
  }

  /** For each of these enemies the shortest walk after which one of the fighter's weapons reaches them, if any does. */
  private comeUpTo(walks: readonly Walk[], enemies: readonly BattleFighter[]): ReadonlyMap<BattleFighterId, Walk> {
    const { state, fighter, knowledge } = this;
    const { space, tactics } = knowledge;
    const furthest = Math.max(...armsOf(state, fighter, knowledge).map((weapon) => tactics.range(weapon)));
    const reaches = (at: Point, enemy: BattleFighter) => space.distance(at, enemy.at) <= furthest && weaponsReaching(state, { ...fighter, at }, enemy, knowledge).length > 0;
    return new Map(enemies.flatMap((enemy) => {
      const walk = walks.find(({ to }) => reaches(to, enemy));
      return walk ? [[enemy.id, walk] as const] : [];
    }));
  }

  private aimFrom(at: Point, enemy: BattleFighter, walked: number): readonly Aim[] {
    return aimsAt(enemy.id, bestStrike(this.state, { ...this.fighter, at }, enemy, walked, this.knowledge), this.knowledge);
  }
}
