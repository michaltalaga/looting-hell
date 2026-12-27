import type { Room } from "../../../battle/room/room";
import type { Standing } from "../../road/ground";
import { bedRoom } from "../inTheWay";
import { postureOf } from "../postures/postures";
import { isAmong } from "../samePlace";
import type { Clock } from "./clock";
import type { Everybody } from "./everybody";
import type { Goer } from "./goer";
import { untilTheyLeave } from "./goer";

/** The beds of a camp: they are put out for whoever is to lie in them, and stay until whoever gets up from them has come to their place. */
export class Beds {
  private readonly everybody: Everybody;
  private readonly clock: Clock;
  private beds: readonly Standing[] = [];
  /** Those of them that somebody still is in the way of, so that they can't be put out yet. */
  private toCome: readonly Standing[] = [];

  constructor(everybody: Everybody, clock: Clock) {
    this.everybody = everybody;
    this.clock = clock;
  }

  /** People are to lie in these from now on, put out at once or as soon as nobody is in the way; says which of them are new. */
  settle(beds: readonly Standing[], areThereAtOnce: boolean): readonly Standing[] {
    const added = beds.filter((bed) => !isAmong(this.there, bed));
    this.beds = beds;
    this.toCome = areThereAtOnce ? [] : beds.filter((bed) => isAmong(added, bed) || isAmong(this.toCome, bed));
    return added;
  }

  /** Puts out those that nobody is in the way of any more. */
  putOut(isInTheWayOf: (bed: Room) => boolean): void {
    this.toCome = this.toCome.filter((bed) => isInTheWayOf(bedRoom(bed)));
  }

  /** Those put out: the beds people are to lie in, but for one that somebody is still in the way of, and those whose sleeper has yet to get up from them and come to their place. */
  get out(): readonly Standing[] {
    return this.there.filter((bed) => !isAmong(this.toCome, bed));
  }

  /** The same with those that are still to come: nobody is sent through them. */
  get there(): readonly Standing[] {
    const left = this.everybody.all.flatMap((goer) => this.leftBy(goer));
    return left.reduce((beds, bed) => (isAmong(beds, bed) ? beds : [...beds, bed]), this.beds);
  }

  /** The beds somebody has yet to get up from, or has got up from to go to their place. */
  leftBy(goer: Goer): readonly Standing[] {
    const { now } = this.clock;
    if (goer.lent) return [];
    const lies = goer.waits ? untilTheyLeave(goer, now).filter(({ pose }) => postureOf(pose).on).map(({ x, z, turn }) => ({ x, z, turn })) : [];
    return goer.leaves && now < goer.rests ? [...lies, goer.leaves] : lies;
  }
}
