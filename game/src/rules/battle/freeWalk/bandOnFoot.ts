import type { BattleFighter, BattleFighterId, BattleState } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { doneStriking } from "../../../domain/battle/blow";
import type { Board } from "../../../domain/battle/board";
import type { Pace } from "../../../domain/battle/pace";
import type { FreeWalk } from "../../../domain/battle/ports/freeWalk";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import type { Way } from "../../../domain/battle/tacticalEvents";
import { strollBeside } from "../tactics/paces";
import { OpenGround } from "./openGround";
import { Patience } from "./patience";
import { cellsAt, sharedOut } from "./sharedSpots";
import { takenCells } from "./takenCells";
import { isOnTheWay, Walkers } from "./walkers";

/** The most metres anybody goes before all look out for each other again. */
const LONGEST_STEP = 0.15;
/** Whoever got less far than this in a moment, in metres, stands and waits. */
const STANDS_STILL = 0.001;

/** A band going about a board at a steady pace, asked for anew each moment as the player may change it: straight where the ground is open, round what stands there, and nobody through anybody. */
export class BandOnFoot implements FreeWalk {
  private readonly space: GridSpace;
  private readonly ground: OpenGround;
  private readonly pace: () => Pace;
  private readonly patience = new Patience();

  constructor(board: Pick<Board, "obstacles">, space: GridSpace, pace: () => Pace) {
    this.space = space;
    this.ground = new OpenGround(board, space);
    this.pace = pace;
  }

  waysTo(battle: BattleState, fighterIds: readonly BattleFighterId[], to: Point): readonly Way[] {
    const { going, others } = apart(battle, fighterIds);
    const standing = whereTheyStand(others);
    const cells = this.roomAt(to, going.length, others);
    const spots = sharedOut(going.slice(0, cells.length).map(({ at }) => at), cells);
    return going.flatMap((fighter, index) => {
      const spot = spots[index];
      return spot ? this.wayOf(fighter, (cell) => this.space.sameCell(cell, spot), standing) : [];
    });
  }

  cellAt(battle: BattleState, fighterIds: readonly BattleFighterId[], to: Point): Point | null {
    const { going, others } = apart(battle, fighterIds);
    return going.length > 0 ? this.roomAt(to, 1, others)[0] ?? null : null;
  }

  waysWhere(battle: BattleState, fighterIds: readonly BattleFighterId[], suits: (fighter: BattleFighter, cell: Point) => boolean): readonly Way[] {
    const { going, others } = apart(battle, fighterIds);
    const taken = others.map(boundFor);
    const standing = whereTheyStand(others);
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
    const paceOf = (id: BattleFighterId) => (strolling.includes(id) ? stroll : pace);
    const walkers = new Walkers(battle.fighters, this.ground);
    const steps = Math.ceil((pace.speed * seconds) / LONGEST_STEP);
    for (let step = 0; step < steps; step += 1) walkers.goOn((id) => (paceOf(id).speed * seconds) / steps);
    const fighters = battle.fighters.map((fighter) => {
      const now = walkers.get(fighter.id);
      if (!now) return fighter;
      if (now.blow) return doneStriking(now, clock);
      const moves = isOnTheWay(now) && Math.hypot(now.at.x - fighter.at.x, now.at.z - fighter.at.z) > STANDS_STILL;
      return { ...now, activity: moves ? paceOf(now.id).gait : "idle" } as const;
    });
    return this.settled({ ...battle, clock, fighters });
  }

  cellsFor(battle: BattleState, fighterIds: readonly BattleFighterId[]): ReadonlyMap<BattleFighterId, Point> {
    return takenCells(battle.fighters, fighterIds, this.space.withOpen(battle.openDoors ?? []), this.ground);
  }

  /** The cells at a spot for this many, none of them one where somebody else stops. */
  private roomAt(to: Point, count: number, others: readonly BattleFighter[]): readonly Point[] {
    const taken = others.map(boundFor);
    return cellsAt(this.space, to, count, (cell) => taken.some((other) => this.space.sameCell(other, cell)));
  }

  /** Whoever is held up in a crowd for good makes do with the nearest cell that nobody has. */
  private settled(battle: BattleState): BattleState {
    return this.patience.endsFor(battle.fighters, battle.clock).reduce((so, { id }) => {
      const { going: [fighter], others } = apart(so, [id]);
      const taken = others.map(boundFor);
      const isFree = (cell: Point) => !taken.some((other) => this.space.sameCell(other, cell));
      const [way] = fighter ? this.wayOf(fighter, isFree, others.map(({ at }) => at)) : [];
      return way ? { ...so, fighters: so.fighters.map((one) => (one.id === id ? { ...one, route: way.route } : one)) } : so;
    }, battle);
  }

  /** The way to the nearest cell that will do, round these people; between them where there is no way round. */
  private wayOf(fighter: BattleFighter, will: (cell: Point) => boolean, people: readonly Point[]): readonly Way[] {
    const route = this.ground.wayTo(fighter.at, will, people) ?? this.ground.wayThrough(fighter.at, will, people);
    return route ? [{ fighterId: fighter.id, route: route.filter((spot) => spot.x !== fighter.at.x || spot.z !== fighter.at.z) }] : [];
  }
}

/** Those who go, in the order they are named, and everybody else on their feet. */
function apart(battle: BattleState, fighterIds: readonly BattleFighterId[]): { readonly going: readonly BattleFighter[]; readonly others: readonly BattleFighter[] } {
  const going = fighterIds.flatMap((id) => findBattleFighter(battle, id) ?? []);
  return { going, others: battle.fighters.filter((fighter) => isStanding(fighter) && !fighterIds.includes(fighter.id)) };
}

/** Where those of them are who go nowhere. */
function whereTheyStand(others: readonly BattleFighter[]): readonly Point[] {
  return others.filter((other) => !isOnTheWay(other)).map(({ at }) => at);
}

/** Where somebody stops: where they are bound, or where they stand. */
function boundFor({ at, route }: BattleFighter): Point {
  return route.at(-1) ?? at;
}
