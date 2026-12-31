import { between } from "../../../battle/room/room";
import type { Room } from "../../../battle/room/room";
import { floorOf } from "../floors/floors";
import { placed } from "../rooms";
import type { Takes, Track, Turns } from "../takingTurns";
import { firstMeeting, HERE, LOOKS, takesAlong, taking } from "../takingTurns";
import type { Clock } from "./clock";
import type { Everybody } from "./everybody";
import type { Goer } from "./goer";
import { isMoving, isNearlyThere } from "./goer";
import type { Physique } from "./physique";

/** Where those on the move will be from now on, and what room they take there. */
export class Movements {
  private readonly everybody: Everybody;
  private readonly physique: Physique;
  private readonly turns: Turns;
  private readonly clock: Clock;

  constructor(everybody: Everybody, physique: Physique, turns: Turns, clock: Clock) {
    this.everybody = everybody;
    this.physique = physique;
    this.turns = turns;
    this.clock = clock;
  }

  /** The room that everybody who is on the move, or about to be, will take for so many looks from now on, and where: no longer than until they have come to rest, as they stay there. */
  takesAhead(looks: number): readonly Takes[] {
    const movers = this.everybody.about.filter(({ waits, rests, lent }) => !lent && (waits || this.clock.now < rests));
    return movers.map((goer) => this.takesOf(goer, looks));
  }

  /** Everybody who goes somewhere on their own feet, or is about to. */
  get movers(): readonly Goer[] {
    return this.everybody.about.filter((goer) => !goer.lent && isMoving(goer, this.clock.now));
  }

  /** Everybody who will meet somebody on the way they go, and is to look for a better one by now. */
  get lookingAgain(): readonly Goer[] {
    const { now } = this.clock;
    return this.movers.filter((goer) => !goer.waits && goer.looksAgain <= now && !isNearlyThere(goer, now));
  }

  /** The room that somebody on the move takes from now on until they come to their place, and where. */
  wayAhead(goer: Goer): Takes {
    return this.takesOf(goer, Math.ceil((goer.arrives - this.clock.now) * LOOKS));
  }

  /** Everybody who comes too near to whatever takes this room on the way they go, and isn't to go another already: whoever comes there the soonest before the others. */
  comingBy(room: Room): readonly Goer[] {
    const coming = this.everybody.all.filter(({ waits }) => !waits).map((goer) => ({ goer, looks: this.looksUntilBy(goer, room) })).filter(({ looks }) => looks >= 0);
    return coming.toSorted((one, other) => one.looks - other.looks).map(({ goer }) => goer);
  }

  /** Everybody who comes too near, on the way they go, to something that takes this room and goes these ways from now on, and isn't to go another already. */
  meeting(tracks: readonly Track[], room: Room): readonly Goer[] {
    const looks = Math.max(...tracks.map(({ length }) => length));
    const passing = tracks.map((track) => takesAlong(track, room));
    return this.movers.filter((goer) => !goer.waits && firstMeeting(passing, this.takesOf(goer, looks), looks) < Infinity);
  }

  /** Whether anybody is where something is to be put down who doesn't belong there, or is still to come by there, carried or before they turn off to another way: those who bring it do, and whoever sits down on it. */
  isInTheWayOf(room: Room): boolean {
    const { now } = this.clock;
    const isThere = ({ bound, performer }: Goer) => this.physique.roomIn(bound.id, performer.at(now)).some((taken) => between(taken, room) < 0);
    return this.turns.isToBePassed(room, now) || this.everybody.about.some((goer) => !goer.lent && (goer.waits || isMoving(goer, now)) && (isThere(goer) || (goer.waits && this.looksUntilBy(goer, room) >= 0)));
  }

  /** In how many looks somebody who walks now comes too near to whatever takes this room; -1 if they never do. */
  private looksUntilBy(goer: Goer, room: Room): number {
    const there = taking(room)(HERE);
    return goer.lent || !isMoving(goer, this.clock.now) ? -1 : this.wayAhead(goer).findIndex((at) => at.meets(there));
  }

  /** The room somebody takes at each of so many looks from now on, and where, up to the one from which on they stay as they are. */
  private takesOf({ bound, performer }: Goer, looks: number): Takes {
    const { now } = this.clock;
    const untilAtRest = Math.max(0, Math.ceil((performer.freeAt - now) * LOOKS)) + 1;
    // Hardly any two looks differ in more than where they are, so what somebody takes is asked for once.
    let walking: Room | null = null;
    const takes = new Map<Room, ReturnType<typeof taking>>();
    return Array.from({ length: Math.min(looks, untilAtRest) }, (_, look) => {
      const stance = performer.at(now + look / LOOKS);
      const { pose, ...at } = floorOf(stance).fromTheGround(stance);
      const room = pose.over ? (walking ??= this.physique.roomWalking(bound)) : this.physique.roomOf(bound.id, pose);
      const taken = takes.get(room) ?? taking(room);
      takes.set(room, taken);
      return taken(placed(at));
    });
  }
}
