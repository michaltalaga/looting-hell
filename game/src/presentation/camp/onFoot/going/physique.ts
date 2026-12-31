import { turning } from "../../../battle/room/room";
import type { Room } from "../../../battle/room/room";
import { movesIn } from "../../road/poses";
import type { Pose } from "../../road/poses";
import { floorOf } from "../floors/floors";
import type { Stance } from "../performer";
import { postureOf } from "../postures/postures";
import type { Gait, Rooms } from "../rooms";
import { passageFor, roomThere, STANDS, STROLL, TURNS, walksWith } from "../rooms";
import type { Clock } from "./clock";
import type { Bound, Goer } from "./goer";
import { inPlace } from "./goer";

/** What everybody shows who goes anywhere. */
const EVERYBODYS_MOVES: readonly string[] = [STROLL.stands.clip, STROLL.walk];
/** Whoever turns on the spot has what they hold over whatever is low. */
const HANDS_FREE: readonly Pose[] = STANDS.map((pose) => ({ ...pose, holds: false }));
/** The feet of whoever turns on the spot come so far out of where they stand at least, in metres. */
export const HARDLY_SHUFFLES = 0.05;

/** What is known of people's bodies. */
export interface Bodies {
  /** Whether somebody has all of these moves at hand; those they lack are made ready, after everybody else's if they are `atLeisure`. */
  hasReady(id: string, moves: readonly string[], atLeisure: boolean): boolean;
  /** How much room each of them takes, whatever they do. Where that has to be measured first, which takes a while, it says what it `knows` already. */
  readonly rooms: Rooms & { knows?(id: string, poses: readonly Pose[], but?: "hands"): boolean };
  /** How many rounds of steps somebody takes a second who has other legs than people; undefined: as many as anybody. */
  roundsOf?(id: string): number | undefined;
}

/** A pose without what is laid over it. */
const byItself = ({ clip, holds, loaded, bears, inMouth, raised }: Pose): Pose => ({ clip, holds, ...(loaded && { loaded }), ...(bears && { bears }), ...(inMouth !== undefined && { inMouth }), raised });

/** What of anybody's going about comes from who they are: how they go, which moves they need for it, and how much room they take meanwhile. */
export class Physique {
  private readonly bodies: Bodies;
  /** How everybody goes about who isn't told otherwise. */
  private readonly usual: Gait;
  private readonly clock: Clock;
  /** The people whose room is all known. */
  private known: ReadonlyMap<string, Goer> | null = null;

  constructor(bodies: Bodies, usual: Gait, clock: Clock) {
    this.bodies = bodies;
    this.usual = usual;
    this.clock = clock;
  }

  /** How somebody goes where they are bound. */
  gaitOf({ id, goes, rounds = this.bodies.roundsOf?.(id), brings }: Pick<Bound, "id" | "goes" | "rounds" | "brings">): Gait {
    if (goes) return goes;
    if (rounds === undefined && brings === undefined) return this.usual;
    const { stands } = this.usual;
    return { ...this.usual, ...(rounds !== undefined && { rounds }), ...(brings !== undefined && { stands: { ...stands, inMouth: brings } }) };
  }

  /** The room somebody takes who does this, however they move as they do, or `but` their hands and what is in them. */
  roomOf(id: string, pose: Pose, but?: "hands"): Room {
    return this.bodies.rooms(id, [byItself(pose)], but);
  }

  /** Whether that is known by now; it is measured once all that takes is at hand. */
  knowsRoomOf(id: string, pose: Pose, but?: "hands"): boolean {
    this.roomOf(id, pose, but);
    return this.bodies.rooms.knows?.(id, [byItself(pose)], but) !== false;
  }

  /** The room somebody takes who does all of this, one thing after another; "not yet" until it can be measured. */
  roomDoing(id: string, poses: readonly Pose[]): Room | "not yet" {
    const room = this.bodies.rooms(id, poses);
    return this.bodies.rooms.knows?.(id, poses) === false ? "not yet" : room;
  }

  /** The room somebody takes where they are, as others have to keep clear of it; none of their own where what they are on takes it, such as a bed. */
  roomIn(id: string, stance: Stance): readonly Room[] {
    const there = floorOf(stance).fromTheGround(stance);
    return postureOf(there.pose).on ? [] : [roomThere(this.roomOf(id, there.pose), there)];
  }

  /** The room somebody takes as they stand about. */
  roomStanding(id: string): Room {
    return this.bodies.rooms(id, STANDS);
  }

  /** The room somebody takes on their way to where they are bound. */
  roomWalking(bound: Bound): Room {
    return this.bodies.rooms(bound.id, this.walksOf(bound));
  }

  /** The same with empty hands. */
  roomEmptyHanded(id: string): Room {
    return this.bodies.rooms(id, TURNS);
  }

  /** The room somebody takes who comes to a place as they usually go, from whichever side, and turns round there. */
  roomComing(id: string): Room {
    return turning(this.bodies.rooms(id, walksWith(this.usual)), 0);
  }

  /** How far apart two of these must stand for any of them to walk through between, in metres. */
  passageFor(ids: readonly string[]): number {
    return passageFor(this.bodies.rooms, ids);
  }

  /** The room it takes somebody at least to turn on the spot; "not yet" until it can be measured. */
  roomToTurn(id: string): Room | "not yet" {
    const room = this.roomDoing(id, HANDS_FREE);
    return room === "not yet" ? room : turning(room, HARDLY_SHUFFLES);
  }

  /** The room somebody takes who turns on the spot, their feet coming so far out of where they stand, in metres. */
  roomTurning(id: string, shuffles: number): Room {
    return turning(this.bodies.rooms(id, HANDS_FREE), shuffles);
  }

  /** Whether somebody has the moves at hand that going where they are bound takes. */
  areMovesReady({ bound, performer }: Goer): boolean {
    const [there, now] = [inPlace(bound), performer.at(this.clock.now)];
    const between = [there, now].flatMap((stance) => [...postureOf(stance.pose).moves, ...floorOf(stance).moves]);
    return this.bodies.hasReady(bound.id, [...EVERYBODYS_MOVES, this.gaitOf(bound).walk, there.pose.clip, ...between], bound.atLeisure === true);
  }

  /** Measures the rooms not known yet of those whose moves are at hand: only so many in one go. Says whether there may be more. */
  isMeasuring(goers: ReadonlyMap<string, Goer>): boolean {
    if (this.known === goers) return false;
    for (let left = this.clock.tries; left > 0; left -= 1) {
      const unknown = this.unknownOf(goers);
      const next = unknown.find(({ id, poses }) => this.bodies.hasReady(id, poses.flatMap(movesIn), false));
      if (!next) {
        if (unknown.length === 0) this.known = goers;
        return false;
      }
      this.bodies.rooms(next.id, next.poses);
    }
    return true;
  }

  /** Whose room isn't known yet, and in which poses: where they belong, and as they leave for there and go. */
  private unknownOf(goers: ReadonlyMap<string, Goer>): readonly { readonly id: string; readonly poses: readonly Pose[] }[] {
    return [...goers.values()].flatMap(({ bound, performer, waits, lent }) => {
      const goes = waits && !lent;
      const stances = [inPlace(bound), ...(goes ? [performer.at(this.clock.now)] : [])];
      const shown = stances.map((stance) => floorOf(stance).fromTheGround(stance).pose);
      const onTheWay = [
        this.walksOf(bound),
        ...(shown.some((pose) => postureOf(pose).isBeside || !pose.holds) ? [HANDS_FREE] : []),
        ...stances.map((stance) => floorOf(stance).shows).filter(({ length }) => length > 0),
      ];
      const all = [...shown.filter((pose) => !postureOf(pose).on).map((pose) => [byItself(pose)]), ...(goes ? onTheWay : [])];
      return all.filter((poses) => this.bodies.rooms.knows?.(bound.id, poses) === false).map((poses) => ({ id: bound.id, poses }));
    });
  }

  /** What somebody shows on their way there. */
  private walksOf(bound: Bound): readonly Pose[] {
    return walksWith(this.gaitOf(bound));
  }
}
