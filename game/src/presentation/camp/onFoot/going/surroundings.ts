import { linesApart } from "../../../battle/room/lines";
import { between } from "../../../battle/room/room";
import type { Room } from "../../../battle/room/room";
import type { GroundPoint } from "../../road/ground";
import { bedRoom } from "../inTheWay";
import { postureOf } from "../postures/postures";
import { inTheWayOf } from "../rooms";
import { isAmong } from "../samePlace";
import type { Obstacle } from "../wayRound";
import type { Beds } from "./beds";
import type { Clock } from "./clock";
import type { Everybody } from "./everybody";
import type { Bound, Goer } from "./goer";
import { inPlace, untilTheyLeave } from "./goer";
import type { Physique } from "./physique";

/** What stands in a camp, besides beds and people. */
export interface Ground {
  /** The room that all takes that stands there. */
  things(): readonly Room[];
  /** What of that stands there for a while only, or is about to, such as a stretcher. */
  standsForNow?(): readonly Room[];
  /** Where nobody can walk, whatever stands there. */
  fences?(): readonly Obstacle[];
}

/** What is in anybody's way: things, beds, and people where they are, or are to be. */
export class Surroundings {
  private readonly ground: Ground;
  private readonly everybody: Everybody;
  private readonly physique: Physique;
  private readonly beds: Beds;
  private readonly clock: Clock;

  constructor(ground: Ground, everybody: Everybody, physique: Physique, beds: Beds, clock: Clock) {
    this.ground = ground;
    this.everybody = everybody;
    this.physique = physique;
    this.beds = beds;
    this.clock = clock;
  }

  get fences(): readonly Obstacle[] | undefined {
    return this.ground.fences?.();
  }

  /** Those whose way something has come to stand in and who have yet to find another: nobody needs to keep clear of the one they were on. */
  get yetToTurnOff(): readonly string[] {
    return this.everybody.waiting.filter(({ isCutOff }) => isCutOff).map(({ bound }) => bound.id);
  }

  /** The room that all takes that stands there for a while only, or is about to. */
  get standsForNow(): readonly Room[] {
    return this.ground.standsForNow?.() ?? [];
  }

  /** What somebody who takes so much room as they go has to go round: these things, beds, and everybody else in their place, whether or not they are back there yet. */
  obstaclesFor(id: string, room: Room, things: readonly Room[]): readonly Obstacle[] {
    return [...(this.fences ?? []), ...this.roundSomebody(id, things).flatMap((taken) => inTheWayOf(room, taken))];
  }

  /** The room that all takes that somebody has to go round: whatever is to stay there, and those who have yet to leave for their place where they are now. */
  roundSomebody(id: string, things = this.ground.things()): readonly Room[] {
    return [...this.staysRound(id, things), ...this.aboutToLeave(id)];
  }

  /** The same for somebody on their way: whoever waits for them to leave comes to stand there only once they have. */
  metBy(goer: Goer): readonly Room[] {
    const { id } = goer.bound;
    return [...this.staysRound(id, this.ground.things(), ({ waits, bound }) => goer.waits && waits && this.isInPlaceOf(goer, bound)), ...this.aboutToLeave(id)];
  }

  /** The room that all takes that is to stay there but somebody: things, beds, and everybody else in their place, but for those who are yet to come there. */
  staysRound(id: string, things = this.ground.things(), comesLater: (other: Goer) => boolean = () => false): readonly Room[] {
    return [...things, ...this.beds.there.map(bedRoom), ...this.othersInPlace(id, comesLater)];
  }

  /** As many of these places, to be passed one after another by somebody who takes so much room as they go, as nobody else is to stand on the way to. */
  openAlong(id: string, room: Room, from: GroundPoint, past: readonly GroundPoint[]): readonly GroundPoint[] {
    const inTheWay = this.othersInPlace(id).flatMap((taken) => inTheWayOf(room, taken));
    const isShut = (to: GroundPoint, index: number) => inTheWay.some((obstacle) => linesApart({ from: past[index - 1] ?? from, to }, obstacle) < obstacle.clear);
    const shut = past.findIndex(isShut);
    return shut < 0 ? past : past.slice(0, shut);
  }

  /** The room that everybody else takes in their place, but for those who are yet to come there. */
  private othersInPlace(id: string, comesLater: (other: Goer) => boolean = () => false): readonly Room[] {
    const others = this.everybody.all.filter((other) => other.bound.id !== id && !comesLater(other));
    return others.flatMap(({ bound }) => this.physique.roomIn(bound.id, inPlace(bound)));
  }

  /** The room that those others take now who have yet to leave for their place. */
  aboutToLeave(id: string): readonly Room[] {
    const { now } = this.clock;
    const stillHere = this.everybody.about.filter(({ bound, waits, setsOff, lent }) => bound.id !== id && !lent && (waits || now < setsOff));
    return stillHere.flatMap((goer) => this.takenUntilTheyLeave(goer));
  }

  /** The room somebody takes until they leave for their place. */
  takenUntilTheyLeave(goer: Goer): readonly Room[] {
    return untilTheyLeave(goer, this.clock.now).flatMap((stance) => this.physique.roomIn(goer.bound.id, stance));
  }

  /** Whether somebody stands where this one is to be, or where their bed is, or may still come to, or has yet to get up from the same bed. */
  isInPlaceOf(goer: Goer, place: Bound): boolean {
    const there = inPlace(place);
    const { on } = postureOf(there.pose);
    if (on && isAmong(this.beds.leftBy(goer), place)) return true;
    const rooms = on ? [on(place)] : this.physique.roomIn(place.id, there);
    return this.takenUntilTheyLeave(goer).some((room) => rooms.some((other) => between(room, other) < 0));
  }
}
