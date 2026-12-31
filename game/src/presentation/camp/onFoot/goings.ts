import type { Room } from "../../battle/room/room";
import { between } from "../../battle/room/room";
import type { Arrangement, Placement } from "../road/arrangeBand";
import type { Ladder } from "../road/gathering";
import type { GroundPoint, Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import { Beds } from "./going/beds";
import { Clock } from "./going/clock";
import { Departures } from "./going/departures";
import { Dispatch } from "./going/dispatch";
import { entranceFor } from "./going/entrance";
import { Errands } from "./going/errands";
import { Everybody } from "./going/everybody";
import { atRest, comingFrom, inPlace, isYetToCome, laidOutAnew, rebound, stanceNow, toBeSent } from "./going/goer";
import type { Errand, Goer, Kept } from "./going/goer";
import { Line } from "./going/line";
import { Movements } from "./going/movements";
import { Physique } from "./going/physique";
import type { Bodies } from "./going/physique";
import { Surroundings } from "./going/surroundings";
import type { Ground } from "./going/surroundings";
import { WaysThere } from "./going/waysThere";
import { bedRoom } from "./inTheWay";
import type { Stance } from "./performer";
import { Performer } from "./performer";
import { firstFree, standsBy } from "./placesRound";
import { FREE, roomThere, STROLL } from "./rooms";
import type { Takes, Track } from "./takingTurns";
import { APART, Turns } from "./takingTurns";
import type { Walker } from "./walking";
import type { Obstacle } from "./wayRound";
import { apart } from "./wayRound";

/** What whoever goes somewhere in the camp needs of it. */
export interface Paths extends Bodies, Ground {
  readonly walker: Walker;
  /** The room that all takes that stands on the loft this ladder leads up to, by its height over the floor there. */
  onLoft?(ladder: Ladder): readonly Room[];
  /** How many rounds of steps whoever goes somewhere takes a second; a stroll unless told otherwise. */
  readonly rounds?: number;
  /** How long after one the next sets off at the soonest, in seconds, as people don't all go at once; as in the camp unless told otherwise. */
  readonly apart?: number;
}

/** Whoever makes way for others is this many steps of `standsBy` from their place at most: about 6 m. */
const STEPS_OUT_OF_THE_WAY = 75;

/**
 * Everybody in the camp as they are, moment by moment. Whoever is given another place gets to their feet, walks there round
 * what stands or lies in the way, and only then does what is done there. It draws nothing.
 *
 * It is put together from pieces, each of which knows one thing that somebody's going about comes from: `Errands` where they
 * are to be, `Physique` who they are, a `Floor` what they are on, a `Posture` how they get up and go down, `Surroundings`
 * what is in the way, `WaysThere` which way leads round it, `Turns` when that is free, and `Line` who goes before whom.
 */
export class Goings {
  private readonly clock = new Clock();
  private readonly everybody = new Everybody(this.clock);
  private readonly errands = new Errands();
  private readonly turns = new Turns();
  private readonly beds = new Beds(this.everybody, this.clock);
  private readonly physique: Physique;
  private readonly surroundings: Surroundings;
  private readonly movements: Movements;
  private readonly dispatch: Dispatch;

  constructor(paths: Paths) {
    const { clock, everybody, errands, turns, beds } = this;
    const physique = this.physique = new Physique(paths, { ...STROLL, rounds: paths.rounds ?? STROLL.rounds }, clock);
    const surroundings = this.surroundings = new Surroundings(paths, everybody, physique, beds, clock);
    this.movements = new Movements(everybody, physique, turns, clock);
    const ways = new WaysThere(paths.walker, physique, surroundings, clock);
    const departures = new Departures({ walker: paths.walker, onLoft: (ladder) => paths.onLoft?.(ladder) ?? [], errands, physique, surroundings, ways, turns, clock, apart: paths.apart ?? APART });
    this.dispatch = new Dispatch(everybody, errands, new Line(everybody, surroundings, clock), departures, clock);
  }

  /** Everybody is to be in these places from now on. They go there on foot, whoever is new from where one comes into the camp; with no such place, everybody is where they belong at once, as is whoever is new where nobody can get to. */
  settle({ fighters, villagers, beds }: Arrangement, comesIn: GroundPoint | null): void {
    const { everybody, errands, clock: { now } } = this;
    const added = this.beds.settle(beds, comesIn === null);
    const all = [...fighters, ...villagers];
    errands.settle(all);
    const bounds = all.map((own) => errands.boundOf(own));
    if (!comesIn) {
      everybody.become(bounds.map((bound) => {
        const goer = everybody.get(bound.id);
        return goer?.lent ? rebound(goer, bound, now) : atRest(bound);
      }));
      return;
    }
    everybody.become(bounds.flatMap((bound) => {
      const goer = everybody.get(bound.id);
      return goer ? [laidOutAnew(goer, bound, now)] : [];
    }));
    const ways = this.movements.movers.map((goer) => this.movements.wayAhead(goer));
    for (const own of all) if (!everybody.get(own.id)) everybody.put(own.high === undefined ? comingFrom(this.entranceOf(own.id, comesIn, ways), own) : atRest(own));
    for (const bed of added) this.standsInTheWay(bedRoom(bed));
  }

  /** Has these come in to where they belong, one after another, each by the way given for how manieth they are; nobody sees them before they set off. */
  comeIn(ids: readonly string[], by: (nth: number) => Kept): void {
    const comers = ids.flatMap((id) => this.everybody.get(id) ?? []).filter(({ lent }) => !lent);
    this.everybody.askAnew(...comers.map(({ bound }, nth) => {
      const comesBy = by(nth);
      return { ...comingFrom(comesBy.start, bound), comesBy, appears: Infinity };
    }));
  }

  /** Whether somebody waits to be sent off who has something to do. */
  get isAnybodyCalled(): boolean {
    return this.everybody.waiting.some(({ bound }) => !bound.atLeisure);
  }

  /** Whether somebody has still to come in, whom nobody sees yet. */
  get isAnybodyToCome(): boolean {
    return this.everybody.all.some((goer) => !goer.lent && isYetToCome(goer, this.clock.now));
  }

  /** Where everybody is now who goes somewhere on their own feet, or is about to. */
  get walkers(): readonly GroundPoint[] {
    return this.movements.movers.map(({ performer }) => performer.at(this.clock.now));
  }

  /** Has whoever sets off from now on keep clear of something that goes these ways, starting now, and takes so much room; with none, nobody has to any more. */
  giveWayTo(id: string, tracks: readonly Track[], room: Room): void {
    this.turns.giveWayTo(id, tracks, room, this.clock.now);
  }

  /** The room that everybody who is on the move, or about to be, will take for so many looks from now on, and where. */
  takesAhead(looks: number): readonly Takes[] {
    return this.movements.takesAhead(looks);
  }

  /** Has whoever is already on their way past where something comes to stand look for another way from where they are: it takes this room. Whoever comes to it first does so first, or those behind would choose theirs before those they walk behind. */
  standsInTheWay(room: Room): void {
    this.cutOff(this.movements.comingBy(room));
  }

  /** Has whoever is already on their way and would walk into something that goes these ways, starting now, look for another way or another pace from where they are: it can go no otherwise. */
  cannotGiveWay(tracks: readonly Track[], room: Room): void {
    this.cutOff(this.movements.meeting(tracks, room));
  }

  /** What somebody who takes so much room as they go has to go round: these things, beds, and everybody else in their place, whether or not they are back there yet. */
  inTheWayOf(id: string, room: Room, things: readonly Room[]): readonly Obstacle[] {
    return this.surroundings.obstaclesFor(id, room, things);
  }

  /** Sends somebody to do something elsewhere, on foot, until they are sent back to where they belong with null. */
  send(id: string, errand: Errand | null): void {
    const { goer, own } = this.known(id);
    if (goer && own) this.everybody.put(rebound(goer, this.errands.send(own, errand), this.clock.now));
  }

  /** Has somebody belong in another place from now on. They go there, or, while they are sent elsewhere, once they are sent back. */
  moveOn(id: string, stop: Errand): void {
    const { goer, own } = this.known(id);
    if (!goer || !own) return;
    const bound = this.errands.moveOn(own, stop);
    if (!this.errands.isElsewhere(id)) this.everybody.put(rebound(goer, bound, this.clock.now));
  }

  /** Has somebody be elsewhere at once, as if they had been sent there before, until they are sent back. */
  waitAt(id: string, errand: Errand): void {
    const own = this.ownPlaceOf(id);
    if (own) this.everybody.put(atRest(this.errands.send(own, errand)));
  }

  /** Has somebody be where they belong at once. */
  putInPlace(id: string): void {
    const own = this.ownPlaceOf(id);
    if (own) this.everybody.put(atRest(this.errands.send(own, null)));
  }

  /** Where somebody belongs, wherever they are sent for now; null for nobody known here. */
  ownPlaceOf(id: string): Placement | null {
    return this.errands.ownPlaceOf(id);
  }

  /** The nearest place to where somebody belongs where they stand in nobody's way, nor in any of these `ways` that others are to go by. */
  asideFrom(id: string, ways: readonly Room[]): Standing | null {
    const own = this.ownPlaceOf(id);
    return own ? standsBy({ x: own.x, z: own.z, turn: own.turn }, this.physique.roomStanding(id), [...this.surroundings.roundSomebody(id), ...ways], STEPS_OUT_OF_THE_WAY).place : null;
  }

  /** The first of these places where somebody who holds themselves so there is in nothing and nobody's way, `but` for their hands where those are to touch something, nor in what else is `kept` free; null where there is none, and "not yet" while it isn't known how much room they take so. */
  firstClear(id: string, places: readonly Standing[], pose: Pose, but?: "hands", kept: readonly Room[] = []): Standing | "not yet" | null {
    if (!this.physique.knowsRoomOf(id, pose, but)) return "not yet";
    const found = firstFree(places, this.physique.roomOf(id, pose, but), [...this.surroundings.roundSomebody(id), ...kept], this.surroundings.fences);
    return found && found.free >= FREE ? found.place : null;
  }

  /** The same for a place to stay at for a while: one with room to turn round and go again, clear of where others belong too who are elsewhere now, as they may be back before that. Where there is none, one that is clear for now will do. */
  firstToStayAt(id: string, places: readonly Standing[], pose: Pose): Standing | "not yet" | null {
    const turning = this.physique.roomToTurn(id);
    if (turning === "not yet" || !this.physique.knowsRoomOf(id, pose)) return "not yet";
    const found = firstFree(places, [...turning, ...this.physique.roomOf(id, pose)], [...this.surroundings.roundSomebody(id), ...this.roomOfThoseElsewhere(id)], this.surroundings.fences);
    return found && found.free >= FREE ? found.place : this.firstClear(id, places, pose);
  }

  /** The same for somebody who does all of this there, one thing after another, and keeps clear of these rooms too. */
  firstClearFor(id: string, places: readonly Standing[], poses: readonly Pose[], besides: readonly Room[] = []): Standing | "not yet" | null {
    const room = this.physique.roomDoing(id, poses);
    if (room === "not yet") return room;
    const found = firstFree(places, room, [...this.surroundings.roundSomebody(id), ...besides], this.surroundings.fences);
    return found && found.free >= FREE ? found.place : null;
  }

  /** Whether somebody may come to a place, and turn round there, with nobody so near who has been sent there for a while, and nothing that stands there for a while, that they would brush against it: where people and things belong there is room for that. */
  isRoomToCome(id: string, to: Standing): boolean {
    const comes = roomThere(this.physique.roomComing(id), to);
    const visitors = this.everybody.all.filter(({ bound, lent }) => bound.id !== id && !lent && this.errands.isElsewhere(bound.id));
    const there = [...this.surroundings.standsForNow, ...visitors.flatMap(({ bound }) => this.physique.roomIn(bound.id, inPlace(bound)))];
    return !there.some((taken) => between(comes, taken) < FREE);
  }

  /** The room somebody takes who does all of this at a place; "not yet" while it isn't known. */
  roomDoing(id: string, poses: readonly Pose[], at: Standing): Room | "not yet" {
    const room = this.physique.roomDoing(id, poses);
    return room === "not yet" ? room : roomThere(room, at);
  }

  /** How far apart two of these people must stand for any of them to walk through between, in metres. */
  passageFor(ids: readonly string[]): number {
    return this.physique.passageFor(ids);
  }

  /** Has somebody be as is said here from now on, or not to be seen at all, instead of going about on their own. */
  lend(id: string, as: () => Stance | null): void {
    const goer = this.everybody.get(id);
    if (goer) this.everybody.put({ ...goer, lent: as });
  }

  /** Gives somebody back their own will: they are as they were left. They go from there to where they belong, or, if they `stay`, once they are to be elsewhere. */
  giveBack(id: string, stays = false): void {
    const goer = this.everybody.get(id);
    if (goer?.lent) this.everybody.put({ ...atRest(goer.bound), performer: new Performer(goer.lent() ?? inPlace(goer.bound), this.clock.now), waits: goer.waits || !stays });
  }

  /** Whether somebody is where they are bound now, and does what they are to do there. */
  isInPlace(id: string): boolean {
    const goer = this.everybody.get(id);
    return goer !== undefined && !goer.waits && !goer.lent && this.clock.now >= goer.rests;
  }

  /** Whether somebody has been sent elsewhere than where they belong, or is lent out. */
  isCalledAway(id: string): boolean {
    return this.errands.isElsewhere(id) || (this.everybody.get(id)?.lent ?? null) !== null;
  }

  /** Whether somebody is still to be sent where they are bound: nobody knows yet which way they will go. */
  isToBeSent(id: string): boolean {
    return this.everybody.get(id)?.waits ?? false;
  }

  /** Whether somebody who is bound elsewhere still is where they were: they have still to be sent, or let others by first. */
  isYetToSetOff(id: string): boolean {
    const goer = this.everybody.get(id);
    return goer !== undefined && (goer.waits || this.clock.now < goer.setsOff);
  }

  /** Whether somebody is on their way to their place, or has only just come to it. */
  isOnTheMove(id: string): boolean {
    const goer = this.everybody.get(id);
    return goer !== undefined && (goer.lent !== null || this.clock.now < goer.rests);
  }

  /** Whether anybody is still up a ladder no further from here than this, in metres. */
  isAnybodyUp(by: GroundPoint, reach: number): boolean {
    return this.everybody.all.some((goer) => {
      const loft = stanceNow(goer, this.clock.now)?.loft;
      return loft !== undefined && apart(loft, by) < reach;
    });
  }

  /** How somebody is now; null for whoever can't be seen. */
  stanceOf(id: string): Stance | null {
    const goer = this.everybody.get(id);
    return goer ? stanceNow(goer, this.clock.now) : null;
  }

  /** The beds put out for people to lie in, or not yet cleared away. */
  get bedsOut(): readonly Standing[] {
    return this.beds.out;
  }

  /**
   * Lets so many seconds pass. Those who are to go somewhere wait until all of them have their moves at hand, and it is known
   * how much room they take, so that they can keep out of each other's way; they don't wait for whoever goes at leisure.
   * Only whoever walks into what has come to stand in their way is sent round it all the same: they would be through it by then.
   */
  pass(seconds: number): void {
    this.clock.pass(seconds);
    this.beds.putOut((bed) => this.movements.isInTheWayOf(bed));
    this.cutOff(this.movements.lookingAgain);
    const { waiting } = this.everybody;
    const ready = waiting.filter((goer) => this.physique.areMovesReady(goer));
    const isAllKnown = !this.physique.isMeasuring(this.everybody.byId) && waiting.every((goer) => goer.bound.atLeisure || ready.includes(goer));
    const sent = isAllKnown ? ready : ready.filter(({ isCutOff }) => isCutOff);
    if (isAllKnown || sent.length > 0) this.dispatch.goOn(sent);
  }

  /** These can't go on as they were. */
  private cutOff(goers: readonly Goer[]): void {
    this.everybody.put(...goers.map((goer) => ({ ...toBeSent(goer, this.clock.now), isCutOff: true })));
  }

  private known(id: string): { readonly goer: Goer | undefined; readonly own: Placement | null } {
    return { goer: this.everybody.get(id), own: this.ownPlaceOf(id) };
  }

  /** The room that all others take where they belong who are sent elsewhere for now. */
  private roomOfThoseElsewhere(id: string): readonly Room[] {
    const others = this.everybody.all.map(({ bound }) => bound.id).filter((other) => other !== id && this.errands.isElsewhere(other));
    return others.flatMap((other) => this.ownPlaceOf(other) ?? []).flatMap((own) => this.physique.roomIn(own.id, inPlace(own)));
  }

  /** Where somebody new waits to come in. Whoever came in before may have hardly set off. */
  private entranceOf(id: string, comesIn: GroundPoint, ways: readonly Takes[]): Standing {
    const now = this.everybody.all.flatMap((goer) => this.surroundings.takenUntilTheyLeave(goer));
    return entranceFor(this.physique.roomStanding(id), comesIn, [...this.surroundings.staysRound(id), ...now], ways);
  }
}
