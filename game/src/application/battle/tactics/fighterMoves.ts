import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";
import type { Walk } from "../../../domain/battle/ports/gridSpace";
import type { StrikeOdds, StrikePlan, TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { armsAsked, armsOf, bestStrike, isToBeHad, mainArmsOf, weaponsFor, whyNoBlow } from "../../../domain/battle/strikes";
import { inBothHands } from "../../../domain/battle/plunder";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { Activation, TacticalState } from "../../../domain/battle/tacticalState";
import { having } from "../../../domain/battle/tacticalState";
import type { Effort } from "../../../domain/battle/ports/turnAllowance";
import { toLoad } from "../../../domain/battle/toLoad";
import { turnLeft } from "../../../domain/battle/turnLeft";
import { enemiesToStrike, walksOf, wayTo } from "../../../domain/battle/walks";
import type { Trait } from "../../../domain/battle/trait";
import { othersStruck, withinOf } from "../../../domain/battle/traits";
import type { Weapon } from "../../../domain/battle/weapon";
import type { Attack, WayShown } from "../../view/battle/boardHighlights";
import { lengthTold } from "./lengths";
import { attackWith, leavesTold, pointsTold } from "./pointsTold";

/** An enemy the fighter acting may strike, and what striking it would do. */
export interface Aim {
  readonly fighterId: BattleFighterId;
  readonly odds: StrikeOdds;
  /** How many action points it takes, those of coming up to them among them. */
  readonly points: number;
  /** From how far away it would be heard, as the player is told it, such as "12 steps". */
  readonly heardFrom: string;
  /** Whom else it would strike, friends too. */
  readonly alsoStruck?: readonly BattleFighterId[];
}

/** A fighter with those of their weapons that are to be had. */
export interface Armed {
  readonly fighter: BattleFighter;
  readonly arms: readonly Weapon[];
  /** How many metres they get with these at the most, where what they are to do reaches less far than the weapons do. */
  readonly within?: number | undefined;
}

/** The first blow of a plan as an aim at this enemy, once they have come up to them for so many action points; none where there is no blow to be had. */
export function aimsAt(fighterId: BattleFighterId, plan: StrikePlan | null | undefined, { tactics, space }: Pick<TacticalKnowledge, "tactics" | "space">, comingUp = 0): readonly Aim[] {
  return plan ? [{ fighterId, odds: plan.first, points: comingUp + plan.first.points, heardFrom: lengthTold(tactics.loudness(plan.first.weapon), space) }] : [];
}

/** What somebody walks no further for than they have to: an attack, or loading again, which they still have so many points for, or not. */
interface Keeps {
  readonly does: Attack | "load";
  readonly isToBeHad: (effort: Effort) => boolean;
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
  /** Those of them from where they could still do what they are here for (`keeps`). */
  readonly ready: readonly Point[];
  readonly targets: readonly Point[];
  readonly aims: readonly Aim[];
  private readonly state: TacticalState;
  private readonly fighter: BattleFighter;
  private readonly activation: Activation;
  private readonly knowledge: TacticalKnowledge;
  /** What they are to do in place of a plain blow, if anything. */
  private readonly asked: Trait | undefined;
  /** What they may still give to blows as they stand. */
  private readonly effort: Effort;
  /** What they are here for and can do as they stand: to attack, or else to load what they have shot with; null: neither. */
  private readonly keeps: Keeps | null;
  /** The walk to each cell. */
  private readonly ways: ReadonlyMap<Point, Walk>;
  /** The walk each enemy can be struck after who is out of reach yet. */
  private readonly comingUpTo: ReadonlyMap<BattleFighterId, Walk>;
  /** The way last asked for: it is for as long as the mouse rests. */
  private last: { readonly to: Point; readonly going: WayShown | null } | null = null;

  /** `activation` is their turn by then: what they have done in it says what they may still do. `asked`: the enemies are those who can be struck so. */
  constructor(state: TacticalState, fighter: BattleFighter, activation: Activation, knowledge: TacticalKnowledge, asked?: Trait) {
    const { space } = knowledge;
    this.state = state;
    this.fighter = fighter;
    this.activation = activation;
    this.knowledge = knowledge;
    this.asked = asked;
    this.acting = fighter.at;
    const { steps: stepsLeft, effort } = turnLeft(state.battle, fighter, activation, knowledge);
    this.effort = effort;
    const walks = stepsLeft > 0 ? walksOf(state.battle, fighter, stepsLeft, knowledge) : [];
    this.walks = walks.map(({ to }) => to);
    this.ways = new Map(walks.map((walk) => [walk.to, walk]));
    this.keeps = [this.attacking(this.mainArms), this.loading].find(({ isToBeHad: isLeft }) => isLeft(effort)) ?? null;
    this.ready = this.keeps ? this.whileThereIs(this.keeps, walks).map(({ to }) => to) : [];
    const inReach = enemiesToStrike(state, fighter, effort, knowledge, asked);
    this.comingUpTo = space.isSeamless ? this.comeUpTo(walks, state.battle.fighters.filter((other) => other.sideId !== fighter.sideId && isStanding(other) && !inReach.includes(other))) : new Map();
    const comeUpTo = state.battle.fighters.filter(({ id }) => this.comingUpTo.has(id));
    this.targets = [...inReach, ...comeUpTo].map(({ at }) => at);
    this.aims = [
      ...inReach.flatMap((enemy) => this.aimFrom(fighter.at, enemy, effort)),
      ...comeUpTo.flatMap((enemy) => {
        const walk = this.comingUpTo.get(enemy.id) as Walk;
        return this.aimFrom(walk.to, enemy, this.effortAfter(walk), this.pointsFor(walk));
      }),
    ];
  }

  /** Where they have to go first to strike this enemy; null for one they reach as it is, or can't come up to. */
  comeTo(enemyId: BattleFighterId): WayShown | null {
    const walk = this.comingUpTo.get(enemyId);
    return walk ? this.shown(walk) : null;
  }

  /** The fighter as they would stand to strike once they have gone this way, or without going anywhere, with the weapons there is enough left for by then; null where that is none of them. */
  strikingAfter(way: WayShown | null): Armed | null {
    const { state, fighter, knowledge, asked } = this;
    const walk = way && this.ways.get(way.to);
    const effort = this.effortAfter(walk ?? null);
    const arms = armsAsked(state, fighter, knowledge, asked).filter((weapon) => isToBeHad(weapon, fighter, effort, knowledge));
    return arms.length > 0 ? { fighter: { ...fighter, at: walk?.to ?? fighter.at }, arms, ...(asked && { within: withinOf(asked, knowledge) }) } : null;
  }

  /** Why this enemy isn't among those they may strike. */
  whyNot(enemy: BattleFighter): TacticalRefusal {
    return whyNoBlow(this.state, this.fighter, enemy, this.knowledge, this.asked);
  }

  /** The weapons they are here for, while their hands are free to use them. */
  private get mainArms(): readonly Weapon[] {
    const { state, fighter, knowledge, asked } = this;
    if (inBothHands(state.battle, fighter)) return [];
    return asked ? armsAsked(state, fighter, knowledge, asked) : mainArmsOf(state, fighter, knowledge);
  }

  /** A blow with any of these weapons. */
  private attacking(arms: readonly Weapon[]): Keeps {
    return { does: attackWith(arms), isToBeHad: (effort) => arms.some((weapon) => isToBeHad(weapon, this.fighter, effort, this.knowledge)) };
  }

  private get loading(): Keeps {
    const empty = toLoad(this.state, this.fighter, this.knowledge);
    return { does: "load", isToBeHad: ({ points }) => empty.some((each) => each.points <= points) };
  }

  /** Those of these walks, which come the shortest first, that leave enough for this: the further one walks, the less is left. */
  private whileThereIs({ isToBeHad: isLeft }: Keeps, walks: readonly Walk[]): readonly Walk[] {
    return walks.slice(0, walks.findLastIndex((walk) => isLeft(this.effortAfter(walk))) + 1);
  }

  /** What they may still give to blows once they have gone this way, or without going anywhere. */
  private effortAfter(walk: Pick<Walk, "steps"> | null): Effort {
    const by = walk ? having(this.activation, { type: "walk", steps: walk.steps }) : this.activation;
    return turnLeft(this.state.battle, this.fighter, by, this.knowledge).effort;
  }

  /** How many action points it takes to go this way. */
  private pointsFor(walk: Walk): number {
    return this.effort.points - this.effortAfter(walk).points;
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
    if (walk) return this.shown(walk);
    const { space } = this.knowledge;
    const { fighter, state: { battle } } = this;
    const way = wayTo(battle, fighter, to, this.knowledge)?.route ?? [];
    const end = way.findLastIndex((spot) => this.ways.has(space.cellAt(spot) as Point));
    const last = this.ways.get(space.cellAt(way[end] ?? fighter.at) as Point);
    return last ? this.shown(last, [last.to, ...way.slice(end + 1)]) : null;
  }

  private shown(walk: Walk, beyond: readonly Point[] = []): WayShown {
    const points = this.pointsFor(walk);
    return { to: walk.to, route: walk.route, beyond, points, cost: pointsTold(points), leaves: this.leftAfter(walk) };
  }

  /** What is to be said of an attack, or of loading, after this walk; null for whoever has neither left as it is. */
  private leftAfter(walk: Walk): string | null {
    const { keeps } = this;
    return keeps && leavesTold(keeps.does, keeps.isToBeHad(this.effortAfter(walk)));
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

  /** For each of these enemies the shortest walk after which one of the fighter's weapons reaches them and is still to be had for what they have left, if there is one. */
  private comeUpTo(walks: readonly Walk[], enemies: readonly BattleFighter[]): ReadonlyMap<BattleFighterId, Walk> {
    const { state, fighter, knowledge } = this;
    const { space, tactics } = knowledge;
    const furthest = Math.max(...armsOf(state, fighter, knowledge).map((weapon) => tactics.range(weapon)));
    const mayStrikeAfter = this.whileThereIs(this.attacking(armsOf(state, fighter, knowledge)), walks);
    const reaches = ({ to: at, steps }: Walk, enemy: BattleFighter) => space.distance(at, enemy.at) <= furthest && weaponsFor(state, { ...fighter, at }, enemy, knowledge, this.asked).some((weapon) => isToBeHad(weapon, fighter, this.effortAfter({ steps }), knowledge));
    return new Map(enemies.flatMap((enemy) => {
      const walk = mayStrikeAfter.find((each) => reaches(each, enemy));
      return walk ? [[enemy.id, walk] as const] : [];
    }));
  }

  private aimFrom(at: Point, enemy: BattleFighter, effort: Effort, comingUp = 0): readonly Aim[] {
    const { state, knowledge, asked } = this;
    const attacker = { ...this.fighter, at };
    const alsoStruck = (weapon: Weapon) => othersStruck({ state, battle: state.battle, attacker, defender: enemy, weapon, space: knowledge.space }, knowledge, asked).map(({ id }) => id);
    return aimsAt(enemy.id, bestStrike(state, attacker, enemy, effort, knowledge, asked), knowledge, comingUp).map((aim) => ({ ...aim, alsoStruck: alsoStruck(aim.odds.weapon) }));
  }
}
