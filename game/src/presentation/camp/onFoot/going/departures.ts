import type { Room } from "../../../battle/room/room";
import type { Steps } from "../../../figures/bitByBit";
import type { Ladder } from "../../road/gathering";
import type { Climber } from "../floors/floor";
import { areOnOneFloor, floorOf } from "../floors/floors";
import type { Act, Stance } from "../performer";
import { standsBy } from "../placesRound";
import { postureOf } from "../postures/postures";
import { FREE } from "../rooms";
import { isSamePlace } from "../samePlace";
import type { Trip, Turns } from "../takingTurns";
import type { Walker } from "../walking";
import { endOf, standing, stays, walks } from "../walking";
import { atPace, PACINGS } from "./atPace";
import type { Clock } from "./clock";
import type { Errands } from "./errands";
import type { Bound, Goer } from "./goer";
import { inPlace, isUnderWay, isYetToCome, WALKS_ON } from "./goer";
import type { Physique } from "./physique";
import type { Surroundings } from "./surroundings";
import type { WaysThere, WayThere } from "./waysThere";

/** Whoever has come to their place is counted as on the move for this much longer, in seconds: until their last move has flowed into what they do there. */
const COMES_TO_REST = 0.5;

/** Whoever meets somebody on their way however they go looks for a better one after so many seconds. */
const LOOKS_AGAIN_AFTER = 5;

/** How somebody goes about who has been sent off; null where they let others go first, or "again" where something has come to stand in their way meanwhile. */
export type SentOff = Goer | null | "again";

const lastingOf = (acts: readonly Act[]): number => acts.reduce((sum, { lasts }) => sum + lasts, 0);

/** What sending somebody off takes. */
interface Needs {
  readonly walker: Walker;
  /** The room that all takes that stands on the loft a ladder leads up to, by its height over the floor there. */
  readonly onLoft: (ladder: Ladder) => readonly Room[];
  readonly errands: Errands;
  readonly physique: Physique;
  readonly surroundings: Surroundings;
  readonly ways: WaysThere;
  readonly turns: Turns;
  readonly clock: Clock;
  /** How long after one the next sets off at the soonest, in seconds. */
  readonly apart: number;
}

/** Sends people off: off what they are on, onto their feet, along their way once it is their turn, and into their place. */
export class Departures {
  private readonly needs: Needs;
  /** When the next one may set off at the soonest: people don't all get up at once. */
  private nextFrom = 0;

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** Has somebody go to their place, once they are done with what they are at; one who walks already turns to it a little further on. Null where they `mayWait` and would brush against somebody who is about to leave, or would meet somebody halfway, or where whoever walks already has found no way in time but one through something: they go on to where they were bound, and there is time to look for one from there. */
  *send(goer: Goer, mayWait: boolean): Steps<SentOff> {
    const { performer } = goer;
    const { ways, surroundings, physique, clock: { now } } = this.needs;
    const bound = this.withRoom(goer.bound);
    const isWalking = isUnderWay(goer, now);
    const free = isWalking ? now + WALKS_ON : Math.max(now, performer.freeAt);
    const [stance, place] = [performer.at(free), inPlace(bound)];
    if (!isWalking && isOnTheVerySpot(stance, place)) return this.doneThere({ ...goer, bound }, stance, place, free);

    // Whoever has come in by a way keeps to it only until they are where they belong, or somebody stands on it.
    const past = isWalking || isYetToCome(goer, now) ? surroundings.openAlong(bound.id, physique.roomWalking(bound), stance, goer.comesBy?.past(stance, bound) ?? []) : [];
    const [from, to] = [floorOf(stance), floorOf(place)];
    const getsDown = yield* from.getsDown(stance, this.climber(bound.id));
    const getsOnto = yield* to.getsOnto(place, this.climber(bound.id));
    const asked = { goer, from: from.fromTheGround(stance), place: to.fromTheGround(place), past, by: isWalking ? free : null };
    const find = () => ways.find({ ...asked, leaving: mayWait ? surroundings.aboutToLeave(bound.id) : [] });
    let way = yield* find();
    while (way && ways.isCutOff(way, goer)) {
      if (isWalking) return "again";
      way = yield* find();
    }
    if (way && isWalking && !goer.isCutOff && ways.leadsThroughSomething(way, goer)) return null;
    return way && (yield* this.setOff({ ...goer, bound }, { stance, place, way, getsDown, getsOnto, free, isWalking }));
  }

  /** Has somebody make room for whoever is to stand where they do, and wait there for their own place to be free; null where there is no room to. */
  stepAside(goer: Goer): Steps<SentOff> | null {
    const { id } = goer.bound;
    const { place, free } = standsBy(goer.performer.at(this.needs.clock.now), this.needs.physique.roomStanding(id), this.needs.surroundings.roundSomebody(id));
    if (free < FREE) return null;
    const { up: _up, ...bound } = goer.bound;
    const aside = this.send({ ...goer, bound: { ...bound, ...place, doing: "stand" } }, false);
    return (function*() {
      const gone = yield* aside;
      return gone === null || gone === "again" ? gone : { ...gone, bound: goer.bound, waits: true };
    })();
  }

  /** Somebody has set off, and the next one does so a little later. */
  letPass(): void {
    this.nextFrom = Math.max(this.needs.clock.now, this.nextFrom) + this.needs.apart;
  }

  /** Has somebody do what they are to do right where they are. */
  private doneThere(goer: Goer, stance: Stance, place: Stance, free: number): Goer {
    const [leaves, comes] = [postureOf(stance.pose), postureOf(place.pose)];
    const getsUp = leaves === comes ? [] : leaves.standsUpThere(stance, goer.bound);
    return { ...goer, waits: false, isCutOff: false, looksAgain: Infinity, rises: free, setsOff: free, arrives: free, leaves: null, rests: goer.performer.from(free, ...getsUp, stays(place, 0)) + COMES_TO_REST };
  }

  /** Has somebody go this way as soon as it is their turn; null where whoever walks already can't turn to it, as they would meet somebody. Whoever's way was cut off can't go on as they were, so they go slower or quicker to keep clear of others, or are among them for as short as they can where that doesn't help, and look again a little later. Those whose way is cut off as well keep clear of them in turn. */
  private *setOff(goer: Goer, leaving: Leaving): Steps<Goer | null> {
    const { isWalking, way } = leaving;
    if (!isWalking) return this.goes(goer, leaving);
    if (!goer.isCutOff) return this.nearOthersFor(goer, leaving) > 0 ? null : this.goes(goer, leaving);
    let [best, least] = [leaving, Infinity];
    for (const pacing of PACINGS) {
      const paced = { ...leaving, way: { ...way, footings: atPace(way.footings, pacing) } };
      const near = this.nearOthersFor(goer, paced);
      if (near < least) [best, least] = [paced, near];
      if (least === 0) break;
      yield;
    }
    return { ...this.goes(goer, best), looksAgain: least === 0 ? Infinity : this.needs.clock.now + LOOKS_AGAIN_AFTER };
  }

  /** For how long, in seconds, somebody who walks already would be too near to others if they turned to this way. */
  private nearOthersFor(goer: Goer, leaving: Leaving): number {
    const { turns, surroundings } = this.needs;
    return turns.nearOthersFor(leaving.free, this.partsOf(goer, leaving).trip, surroundings.yetToTurnOff);
  }

  /** Has somebody go this way, from their turn on. */
  private goes(goer: Goer, leaving: Leaving): Goer {
    const { stance, place, way: { up, footings }, free, isWalking } = leaving;
    const { bound, performer } = goer;
    const { before, after, there, trip } = this.partsOf(goer, leaving);
    const turn = isWalking ? this.needs.turns.goesOn(free, trip) : this.needs.turns.after(Math.max(free, this.needs.clock.now, this.nextFrom), trip);
    const { setsOff } = turn;
    const walk = walks(footings, this.needs.physique.gaitOf(bound));
    performer.from(turn.rises, ...before, ...(isWalking ? [] : [stays(standing(up.by), 0)]));
    // Whoever has nothing left to do to be in their place is where their steps have brought them.
    const settled = after.length > 0 ? place : { ...place, ...there };
    const rests = performer.thereafter(setsOff, walk, ...after, stays(settled, 0)) + COMES_TO_REST;
    // Whoever walks already has set off long ago, though they turn off only then.
    const began = isWalking ? { rises: goer.rises, setsOff: goer.setsOff } : turn;
    const leaves = postureOf(stance.pose).on ? { x: stance.x, z: stance.z, turn: stance.turn } : null;
    return { ...goer, waits: false, isCutOff: false, looksAgain: Infinity, ...began, arrives: setsOff + walk.lasts, rests, appears: isYetToCome(goer, this.needs.clock.now) ? setsOff : goer.appears, leaves };
  }

  /** What somebody does before they walk and after it, where their steps end, and what others need to know of all that to keep clear of them. */
  private partsOf({ bound }: Goer, { place, way: { up, down, footings }, getsDown, getsOnto }: Leaving) {
    const room = this.needs.physique.roomWalking(bound);
    const before = [...getsDown, ...up.acts];
    const there = endOf(footings, down.by);
    const after = [...down.acts(there), ...getsOnto];
    const bed = postureOf(place.pose).on?.(bound);
    // Until they are down there they stand beside it, where nobody is to come by.
    const trip: Trip = { id: bound.id, rises: lastingOf(before), there: footings, stays: lastingOf(after), back: [], rooms: { walking: room, there: room }, ...(bed && { bed }) };
    return { before, after, there, trip };
  }

  /** The place somebody is sent to, or the nearest to it where they are in nothing: whoever sends them needn't know what else stands there. Where people belong is arranged so already. */
  private withRoom(bound: Bound): Bound {
    const there = inPlace(bound);
    if (!this.needs.errands.isElsewhere(bound.id) || bound.goes || postureOf(there.pose).on || there.loft) return bound;
    return { ...bound, ...standsBy(bound, this.needs.physique.roomOf(bound.id, there.pose), this.needs.surroundings.staysRound(bound.id)).place };
  }

  private climber(id: string): Climber {
    const { walker, onLoft, physique } = this.needs;
    return {
      walker,
      id,
      // Measured only for whoever does climb.
      get room() {
        return physique.roomEmptyHanded(id);
      },
      onLoft,
    };
  }
}

/** Somebody about to leave: how they are then and are to be, the way they go, what they do before it and after it to be off what they are on and onto the other, and from when they are free to. */
interface Leaving {
  readonly stance: Stance;
  readonly place: Stance;
  readonly way: WayThere;
  readonly getsDown: readonly Act[];
  readonly getsOnto: readonly Act[];
  readonly free: number;
  readonly isWalking: boolean;
}

/** Whether somebody has nowhere to go, as they are on the ground of their place already. */
const isOnTheVerySpot = (stance: Stance, place: Stance): boolean => ![stance, place].some(({ pose }) => postureOf(pose).on) && areOnOneFloor(stance, place) && isSamePlace(stance, place);
