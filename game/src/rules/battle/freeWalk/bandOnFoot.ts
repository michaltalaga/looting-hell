import type { BattleFighter, BattleFighterId, BattleState } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { doneStriking } from "../../../domain/battle/blow";
import type { Board } from "../../../domain/battle/board";
import type { Pace } from "../../../domain/battle/pace";
import type { FreeWalk } from "../../../domain/battle/ports/freeWalk";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { isSameSpot, metresBetween } from "../../../domain/battle/point";
import { levelOf } from "../../../domain/battle/storeys";
import { hasPrize, lyingPrize, prizesLying } from "../../../domain/battle/prize";
import type { Way } from "../../../domain/battle/tacticalEvents";
import { strollBeside } from "../tactics/paces";
import type { Courtesies } from "./courtesies";
import { OpenGround } from "./openGround";
import { Patience } from "./patience";
import { cellsAt, isAtStairs, sharedOut } from "./sharedSpots";
import { takenCells } from "./takenCells";
import { isOnTheWay, Walkers } from "./walkers";

/** The most metres anybody goes before all look out for each other again. */
const LONGEST_STEP = 0.15;
/** Whoever got less far than this in a moment, in metres, stands and waits. */
const STANDS_STILL = 0.001;
/** Whoever is held up this near to where they were sent, in metres, may as well stand somewhere beside it. */
const AS_GOOD_AS_THERE = 3;
/** Whoever has got this far, in metres, is out of the crowd that held them up. */
const OUT_OF_A_CROWD = 1.5;

/**
 * A band going about a board at a steady pace, asked for anew each moment as the player may change it: straight where the ground is
 * open, round what stands there, and nobody through anybody. The prize is gone round as well, but by whoever is sent right to it.
 */
export class BandOnFoot implements FreeWalk {
  private readonly space: GridSpace;
  private readonly ground: OpenGround;
  private readonly pace: () => Pace;
  private readonly patience = new Patience();
  private readonly courtesies: Courtesies = new Map();
  /** Those who brush past others, and where they began to. */
  private readonly brushing = new Map<BattleFighterId, Point>();
  /** Those on their way to a cell they made do with. */
  private readonly madeDo = new Set<BattleFighterId>();

  constructor(board: Pick<Board, "obstacles"> & Partial<Pick<Board, "stairs">>, space: GridSpace, pace: () => Pace) {
    this.space = space;
    this.ground = new OpenGround(board, space);
    this.pace = pace;
  }

  waysTo(battle: BattleState, fighterIds: readonly BattleFighterId[], to: Point): readonly Way[] {
    const { going: sent, others } = apart(battle, fighterIds);
    // Whoever has the prize gets the very spot, as that may be the way out with it.
    const [laden, free] = [sent.filter((fighter) => hasPrize(battle, fighter)), sent.filter((fighter) => !hasPrize(battle, fighter))];
    const going = [...laden, ...free];
    const cells = this.roomAt(battle, to, going, others);
    const spots = [...cells.slice(0, laden.length), ...sharedOut(free.slice(0, cells.length - laden.length).map(({ at }) => at), cells.slice(laden.length))];
    const standing = whereTheyStand(others);
    return going.flatMap((fighter, index) => {
      const spot = spots[index];
      if (!spot) return [];
      const isSpot = (cell: Point) => this.space.sameCell(cell, spot);
      return this.wayOf(fighter, isSpot, [...standing, ...prizesLying(battle).filter((at) => !isSpot(at))]);
    });
  }

  cellAt(battle: BattleState, fighterIds: readonly BattleFighterId[], to: Point): Point | null {
    const { going, others } = apart(battle, fighterIds);
    return this.roomAt(battle, to, going.slice(0, 1), others)[0] ?? null;
  }

  waysWhere(battle: BattleState, fighterIds: readonly BattleFighterId[], suits: (fighter: BattleFighter, cell: Point) => boolean): readonly Way[] {
    const { going, others } = apart(battle, fighterIds);
    const things = prizesLying(battle);
    const taken = [...others.map(boundFor), ...things];
    const standing = [...whereTheyStand(others), ...things];
    const ways: Way[] = [];
    for (const fighter of going) {
      const [way] = this.wayOf(fighter, (cell) => suits(fighter, cell) && !taken.some((other) => this.space.sameCell(other, cell)), standing);
      if (!way) continue;
      ways.push(way);
      taken.push(way.route.at(-1) ?? fighter.at);
    }
    return ways;
  }

  advance(battle: BattleState, seconds: number, strolling: readonly BattleFighterId[] = []): BattleState {
    const clock = battle.clock + seconds;
    if (!battle.fighters.some((fighter) => isOnTheWay(fighter) || (isStanding(fighter) && fighter.activity !== "idle"))) return { ...battle, clock };
    const pace = this.pace();
    const stroll = strollBeside(pace);
    const paceOf = (id: BattleFighterId) => (strolling.includes(id) || hasPrize(battle, { id }) ? stroll : pace);
    const walkers = new Walkers(battle.fighters, this.ground, this.courtesies, this.brushing, prizesLying(battle));
    const steps = Math.ceil((pace.speed * seconds) / LONGEST_STEP);
    for (let step = 0; step < steps; step += 1) walkers.goOn((id) => (paceOf(id).speed * seconds) / steps);
    const fighters = battle.fighters.map((fighter) => {
      const now = walkers.get(fighter.id);
      if (!now) return fighter;
      if (now.blow) return doneStriking(now, clock);
      const moves = isOnTheWay(now) && metresBetween(now.at, fighter.at) > STANDS_STILL;
      return { ...now, activity: moves ? paceOf(now.id).gait : "idle" } as const;
    });
    const getOn = fighters.filter(({ id, activity }) => activity === paceOf(id).gait);
    return this.outOfCrowds({ ...battle, clock, fighters }, fighters.filter((fighter) => isOnTheWay(fighter) && !walkers.waitsItsTurn(fighter, getOn)));
  }

  cellsFor(battle: BattleState, fighterIds: readonly BattleFighterId[]): ReadonlyMap<BattleFighterId, Point> {
    return takenCells(battle.fighters, fighterIds, this.space.withOpen(battle.openDoors ?? []), this.ground, prizesLying(battle));
  }

  /** The cells at a spot for all of these, none of them one where somebody else stops, nor where the prize lies unless that is the very spot, and theirs to take. */
  private roomAt(battle: BattleState, to: Point, going: readonly BattleFighter[], others: readonly BattleFighter[]): readonly Point[] {
    const prize = lyingPrize(battle);
    const isMeant = prize !== null && this.space.sameCell(prize.at, to) && going[0]?.sideId === prize.sideId;
    const taken = [...others.map(boundFor), ...(isMeant ? [] : prizesLying(battle))];
    return cellsAt(this.space, to, going.length, (cell) => taken.some((other) => this.space.sameCell(other, cell)));
  }

  /** Whoever of these is held up in a crowd for good makes do with a cell nearby; where that won't do they brush past those in their way, until they are out of the crowd. */
  private outOfCrowds(battle: BattleState, getOn: readonly BattleFighter[]): BattleState {
    for (const [id, from] of this.brushing) {
      const now = findBattleFighter(battle, id);
      if (!now || !isOnTheWay(now) || metresBetween(now.at, from) > OUT_OF_A_CROWD) this.brushing.delete(id);
    }
    for (const id of this.madeDo) if (!getOn.some((fighter) => fighter.id === id)) this.madeDo.delete(id);
    const stuck = this.patience.endsFor(getOn, battle.clock);
    if (!stuck) return battle;
    const way = this.madeDo.has(stuck.id) ? null : this.wayNearby(stuck, apart(battle, [stuck.id]).others, prizesLying(battle));
    if (way) this.madeDo.add(stuck.id);
    if (way) return { ...battle, fighters: battle.fighters.map((one) => (one.id === stuck.id ? { ...one, route: way.route } : one)) };
    this.brushing.set(stuck.id, stuck.at);
    return battle;
  }

  /** The way to the nearest other cell that nobody has and nothing lies on; null where there is none. Whoever has yet to come through a door or up stairs isn't as good as there on this side of it: only a cell near the end of their way will do for them. */
  private wayNearby(stuck: BattleFighter, elsewhere: readonly BattleFighter[], things: readonly Point[]): Way | null {
    const end = boundFor(stuck);
    const willDo = (at: Point) => this.ground.isOpenFor(stuck) || metresBetween(at, end) <= AS_GOOD_AS_THERE;
    if (!willDo(stuck.at)) return null;
    const others = [end, ...elsewhere.map(boundFor), ...things];
    const isFree = (cell: Point) => !others.some((other) => this.space.sameCell(other, cell)) && levelOf(cell) === levelOf(end) && !isAtStairs(this.space, cell);
    const [way] = this.wayOf(stuck, isFree, [...elsewhere.map(({ at }) => at), ...things]);
    return way && willDo(way.route.at(-1) ?? stuck.at) ? way : null;
  }

  /** The way to the nearest cell that will do, round these people; between them where there is no way round. */
  private wayOf(fighter: BattleFighter, will: (cell: Point) => boolean, people: readonly Point[]): readonly Way[] {
    const route = this.ground.wayTo(fighter.at, will, people) ?? this.ground.wayThrough(fighter.at, will, people);
    return route ? [{ fighterId: fighter.id, route: route.filter((spot) => !isSameSpot(spot, fighter.at)) }] : [];
  }
}

/** Those who go, in the order they are named, and everybody else on their feet. */
function apart(battle: BattleState, fighterIds: readonly BattleFighterId[]): { readonly going: readonly BattleFighter[]; readonly others: readonly BattleFighter[] } {
  const going = fighterIds.flatMap((id) => findBattleFighter(battle, id) ?? []);
  return { going, others: battle.fighters.filter((fighter) => isStanding(fighter) && !fighterIds.includes(fighter.id)) };
}

/** Where those of them are who go nowhere: whoever has only to finish a blow first will be gone as well. */
function whereTheyStand(others: readonly BattleFighter[]): readonly Point[] {
  return others.filter(({ route }) => route.length === 0).map(({ at }) => at);
}

/** Where somebody stops: where they are bound, or where they stand. */
function boundFor({ at, route }: BattleFighter): Point {
  return route.at(-1) ?? at;
}
