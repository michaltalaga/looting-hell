import type { Room } from "../../battle/room/room";
import type { Marker } from "../road/cemetery";
import { graveOf } from "../road/cemetery";
import type { GraveWork } from "../road/graveWork";
import { isCovered, UNTOUCHED } from "../road/graveWork";
import type { Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import type { Pose } from "../road/poses";
import type { RoadPlan } from "../road/roadPlan";
import type { Bearers, Carried, Gone, Litter, Route, Steps } from "./carrying";
import { APART, Carrying, liesIn, movesOf, waitingOn } from "./carrying";
import { SAME_PLACE } from "./goings";
import type { Goings } from "./goings";
import { Gravedigging } from "./gravedigging";
import type { MarkerPaths } from "./gravestones";
import { bedRoom } from "./inTheWay";
import type { Left, Stance } from "./performer";
import type { Start } from "./routes";
import { BEHIND, BY_STRETCHER, fetchedFrom, LIE_IN_SIGHT, startOf, wayToBed, wayToGrave } from "./routes";
import type { Takes, Track } from "./takingTurns";
import { LOOKS, takesAlong, willMeet } from "./takingTurns";
import type { Obstacle } from "./wayRound";
import { apart } from "./wayRound";

/** Somebody who fell in battle and is brought home: to their grave, by its number, which is then marked, or to where their bed would be. */
export type Brought =
  | { readonly id: string; readonly grave: number; readonly marker: Marker }
  | { readonly id: string; readonly bed: Standing };

/** Whoever sees to the dead, and whoever looks after the wounded, by their ids; null where there is nobody. */
export interface Helpers {
  readonly priest: string | null;
  readonly gravedigger: string | null;
  readonly carer: string | null;
}

/** Those who can carry, by their ids: some come out of the gate of Hell with whoever they carry, others fetch them from there. */
export interface Hands {
  readonly inHell: readonly string[];
  readonly inCamp: readonly string[];
  /** Whether those from the camp stand ready at the gate, as somebody was expected home; or else they walk up there first. */
  readonly areReady: boolean;
}

/** What bringing somebody home needs of the camp. */
export interface HomecomingPaths {
  readonly plan: RoadPlan;
  readonly goings: Goings;
  /** How somebody walks with the moves of a bearer; null while they haven't all of them at hand, and for one who has no such moves. */
  stepsOf(id: string, bearer: keyof Bearers<unknown>): Steps | null;
  /** Whether somebody has all of these moves at hand; those they lack are made ready. */
  hasReady(id: string, moves: readonly string[]): boolean;
  /** What this one of the band has to go round. */
  inTheWayOf(id: string): readonly Obstacle[];
  /** Whoever helps with those brought home here. */
  helpers(): Helpers;
  readonly markers: MarkerPaths;
}

/** So many are carried at once, at most: as many as can lie in sight at the gate of Hell. */
export const AT_ONCE = LIE_IN_SIGHT;
/** How many hands it takes to bring so many home. */
export const handsFor = (brought: number): number => 2 * Math.min(brought, AT_ONCE);
/** Where the priest stands beside a grave to bless it, and how long that takes, in seconds. */
const BLESSING = { at: { x: 1.0, out: -0.1, turn: -90 }, takes: 6.6 } as const;
/** Those with a stretcher stop for whoever is to come too near to them within so many looks from now: longer than they take to stop, or to get all of the stretcher across somebody's way from where they stand. */
const LOOKS_AHEAD = 4 * LOOKS;
/** Once stopped, they go on only when the way will be free for this many looks more, or they would set off and stop again at every moment, their feet dragged along. */
const GOES_ON = LOOKS;
/** And only when it would be as free if somebody were so many looks early or late: nobody goes quite as was foreseen. */
const TO_SPARE = 0.4 * LOOKS;
/** How often along its way it is looked at how much room a stretcher takes, in metres. */
const SWEPT = 0.4;
const BEARERS = ["front", "rear"] as const;

/** What goes on round somebody who is brought home, one after another. */
type Doing = "waits" | "carried" | "blessed" | "buried" | "over";

/** Somebody brought home by two: whether those fetch them from the gate of Hell, and stand ready there already. */
interface Trip {
  readonly brought: Brought;
  readonly bearers: Bearers<string>;
  readonly isFetched: boolean;
  readonly isExpected: boolean;
}

interface Homecomer {
  readonly brought: Brought;
  readonly bearers: Bearers<string>;
  /** Where they are taken up, by how manieth of those who lie at the gate of Hell they are, and whether their bearers have been sent there yet; null for whoever is carried out of the gate. */
  readonly lies: number | null;
  readonly isSentFor: boolean;
  readonly carrying: Carrying | null;
  readonly doing: Doing;
  /** For how long they have been blessed, in seconds. */
  readonly since: number;
}

/**
 * Those who fell, brought home from the gate of Hell on stretchers: the wounded to their beds, the dead to the
 * cemetery, where a grave is dug for each while they are on their way, the priest blesses them and the grave is filled in and marked.
 * All of that goes on by itself: nobody waits for it.
 */
export class Homecoming {
  private readonly paths: HomecomingPaths;
  private readonly digging: Gravedigging;
  private comers: readonly Homecomer[] = [];
  /** How long ago those who carry last looked out for others, in seconds, and whether they do now: every frame would be a waste. */
  private sinceLook = 0;
  private isLookingOut = false;
  /** Where whoever looks after the wounded stands meanwhile, out of the way of all who are carried to a bed; null while nobody is. */
  private carerWaits: Standing | null = null;

  constructor(paths: HomecomingPaths) {
    this.paths = paths;
    this.digging = new Gravedigging(paths.goings, () => paths.helpers().gravedigger, paths.markers);
  }

  /**
   * Has these brought home, those bound for a bed first, each by two of these `hands`, and says who is, in the order
   * they set off. Whoever is to be fetched lies at the gate of Hell from now on, and those whose bearers stand ready there
   * go before those who have yet to come out of it. Nobody goes back for another one, as that would take too long: where
   * there are more than can be carried at once, the first of them are where they belong already.
   */
  bring(brought: readonly Brought[], hands: Hands): readonly string[] {
    const free = this.nextToLie;
    const trips = tripsOf(brought, hands);
    const fetched = trips.filter(({ isFetched }) => isFetched);
    const comers = trips.map((trip): Homecomer => ({ brought: trip.brought, bearers: trip.bearers, lies: trip.isFetched ? free + fetched.indexOf(trip) : null, isSentFor: trip.isExpected, carrying: null, doing: "waits", since: 0 }));
    this.comers = [...this.comers, ...comers];
    for (const comer of comers) this.expect(comer);
    this.carerWaits = null;
    this.seeToGraves();
    return comers.map(({ brought: { id } }) => id);
  }

  /** Has whoever is to be fetched lie at the gate of Hell, and their bearers stand there if they are ready; those who come out of it aren't seen before they do. */
  private expect(comer: Homecomer): void {
    const { brought, bearers, lies, isSentFor } = comer;
    const { goings } = this.paths;
    const start = this.startFor(comer);
    this.lend(brought.id);
    for (const bearer of BEARERS) {
      if (lies === null) this.lend(bearers[bearer]);
      else if (isSentFor) goings.waitAt(bearers[bearer], { ...start[bearer], doing: "stand" });
    }
    for (const room of this.roomsOf(comer)) goings.standsInTheWay(room);
  }

  /** Where the next one lies who is to be fetched: further up than all who still lie at the gate of Hell, so that they aren't in anybody's way. */
  private get nextToLie(): number {
    return 1 + Math.max(-1, ...this.comers.filter(({ doing, carrying }) => doing === "waits" || (doing === "carried" && (carrying?.gone ?? 0) < BEHIND)).map(({ lies }) => lies ?? -1));
  }

  /** Goes on only with those who are still to be brought to the same place, by two who still can. The rest are where they belong from now on, with nothing more to be seen of how they get there. */
  keepOnly(isStillBrought: (brought: Brought) => boolean, canCarry: (id: string) => boolean): void {
    const goesOn = ({ brought, bearers, doing }: Homecomer) => doing === "over" || (isStillBrought(brought) && (doing === "buried" || BEARERS.every((bearer) => canCarry(bearers[bearer]))));
    const all = this.comers;
    if (all.every(goesOn)) return;
    this.comers = all.filter(goesOn);
    for (const comer of all) if (!goesOn(comer)) this.callOff(comer);
    const { priest, carer } = this.paths.helpers();
    for (const helper of [priest, carer]) this.dismiss(helper);
    this.carerWaits = null;
    this.seeToGraves();
  }

  /** Has it all be over at once: everybody is where they belong. */
  end(): void {
    for (const { brought, bearers } of this.comers) for (const id of [brought.id, bearers.front, bearers.rear]) this.paths.goings.putInPlace(id);
    if (this.comers.length > 0 || this.digging.isGoingOn) { for (const helper of Object.values(this.paths.helpers())) if (helper !== null) this.paths.goings.putInPlace(helper); }
    this.comers = [];
    this.digging.end();
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    this.sinceLook += seconds;
    this.isLookingOut = this.sinceLook >= 1 / LOOKS;
    if (this.isLookingOut) this.sinceLook = 0;
    for (const [index, comer] of this.comers.entries()) this.replace(index, this.goneOn(comer, index, seconds));
    this.comers = this.comers.filter((comer) => comer.doing !== "over" || this.isLainOn(comer));
    this.seeToGraves();
    this.digging.pass(seconds);
    this.callCarer();
  }

  /** How somebody is who is carried or carries, or lies at the gate of Hell until they are fetched; null for anybody else, for whoever hasn't come out of the gate yet, for whoever lies in a bed they were brought to, and for the dead once earth covers them. */
  stanceOf(id: string): Stance | null {
    const waits = this.comers.find(({ brought }) => brought.id === id);
    const lies = waits && this.waitingOf(waits)?.lies;
    if (lies) return lies;
    const isAtIt = (comer: Homecomer) => comer.doing === "carried" || comer.doing === "blessed" || (comer.brought.id === id && this.isLowered(comer));
    return this.comers.filter(isAtIt).map(({ carrying }) => carrying?.stanceOf(id) ?? null).find((stance) => stance !== null) ?? null;
  }

  /** What whoever digs does at every moment of it, so that the spade goes with the earth; null for anybody else, and while nobody digs. */
  digs(id: string): Pose | null {
    return this.digging.poseOf(id);
  }

  /** Where somebody left what they hold, for now; null for whoever has it in hand. */
  leftBy(id: string): Left | null {
    return this.digging.leftBy(id);
  }

  /** Whether what marks somebody's grave has yet to be set up there. */
  isUnmarked(grave: number): boolean {
    return this.comers.some(({ brought, doing }) => "grave" in brought && brought.grave === grave && doing !== "over");
  }
  /** The kind of marker of which none stands ready now, as it is on its way to a grave; null while one of each does. */
  get markerOut(): Marker | null {
    return this.digging.markerOut;
  }

  /** The stretchers seen in the camp. One that somebody was laid down on stays there as their bed, and one let down into a grave is buried with them. */
  get litters(): readonly Litter[] {
    return this.comers.flatMap((comer) => this.waitingOf(comer)?.litter ?? (comer.carrying && ("bed" in comer.brought || comer.doing === "carried" || this.isLowered(comer)) ? [comer.carrying.litter] : []));
  }

  /** The room of the stretchers that stand somewhere for a while, or are going to, with their bearers, and of a spade left standing. */
  get rooms(): readonly Room[] {
    return [...this.comers.flatMap((comer) => this.roomsOf(comer)), ...this.digging.rooms];
  }

  private roomsOf(comer: Homecomer): readonly Room[] {
    const { carrying, doing } = comer;
    const waits = this.waitingOf(comer);
    if (waits) return [bedRoom(waits.litter.at)];
    return carrying && (doing === "carried" || doing === "blessed") ? roomsOfStands(carrying) : [];
  }

  /** Whoever lies at the gate of Hell until they are fetched, and the stretcher under them; null for anybody else, and for one there is no room for in sight until their bearers come. */
  private waitingOf(comer: Homecomer): ReturnType<typeof waitingOn> | null {
    const { brought, bearers, lies, isSentFor, doing } = comer;
    if (doing !== "waits" || lies === null || (lies >= LIE_IN_SIGHT && !isSentFor)) return null;
    return waitingOn(carriedOf(brought), bearers, this.startFor(comer));
  }

  private startFor({ lies }: Homecomer): Start {
    return lies === null ? startOf(this.paths.plan) : fetchedFrom(this.paths.plan, lies);
  }

  /** Whether a stretcher stands there in place of a bed, or is on its way there. */
  isBed(bed: Standing): boolean {
    return this.comers.some(({ brought }) => "bed" in brought && apart(brought.bed, bed) < SAME_PLACE);
  }

  /** The graves of those who are still to be buried, by their numbers, and how far the work at each has got. */
  get graves(): ReadonlyMap<number, GraveWork> {
    return this.digging.graves;
  }

  /** Whether somebody lies in their grave, still to be seen there. */
  private isLowered({ brought, doing }: Homecomer): boolean {
    return "grave" in brought && (doing === "blessed" || (doing === "buried" && !isCovered(this.graves.get(brought.grave) ?? UNTOUCHED)));
  }

  /** Whether anything is still going on. */
  get isGoingOn(): boolean {
    return this.digging.isGoingOn || this.comers.some(({ doing }) => doing !== "over");
  }

  /** Whether any of the dead isn't in their grave yet, or it has yet to be filled in and marked. */
  get isBurying(): boolean {
    return this.comers.some(({ brought, doing }) => "grave" in brought && doing !== "over");
  }

  /** Whether somebody is on their way home, or about to be, or isn't buried yet. */
  isCarried(id: string): boolean {
    return this.comers.some((comer) => comer.brought.id === id && !this.isHome(comer));
  }

  /** Whether somebody is where they belong: in their bed, or under the earth of their grave, whether or not that is marked. */
  private isHome({ brought, doing }: Homecomer): boolean {
    return doing === "over" || (doing === "buried" && "grave" in brought && this.digging.isFilled(brought.grave));
  }

  /** Whether somebody carries now, or is about to. */
  isBusy(id: string): boolean {
    return this.comers.some((comer) => isAtWork(comer) && isBearer(comer, id));
  }

  /** Whether the bed somebody was brought on is still out: a sleeper who gets up leaves it. */
  private isLainOn({ brought }: Homecomer): boolean {
    return "bed" in brought && this.paths.goings.bedsOut.some((bed) => apart(bed, brought.bed) < SAME_PLACE);
  }

  private replace(index: number, comer: Homecomer): void {
    if (this.comers[index] !== comer) this.comers = this.comers.with(index, comer);
  }

  private goneOn(comer: Homecomer, index: number, seconds: number): Homecomer {
    if (comer.doing === "waits") return this.setOff(comer, index);
    if (comer.doing === "carried") return this.carried(comer, index, seconds);
    if (comer.doing === "blessed") return this.blessed(comer, seconds);
    return comer.doing === "buried" ? this.buried(comer) : comer;
  }

  /**
   * Whoever is fetched is taken up as soon as their bearers stand there, and the others come out of the gate of Hell once it
   * is their turn; both need their moves at hand. Nobody is seen to be brought by bearers whose moves can't be had.
   */
  private setOff(comer: Homecomer, index: number): Homecomer {
    const { brought, bearers, lies, isSentFor } = comer;
    const { goings } = this.paths;
    const start = this.startFor(comer);
    // All are asked for at once, so that nobody waits for one after another.
    const isReady = [this.paths.hasReady(brought.id, liesIn("grave" in brought)), ...BEARERS.map((bearer) => this.paths.hasReady(bearers[bearer], movesOf(bearer).all))].every(Boolean);
    if (lies !== null && !isSentFor) {
      for (const bearer of BEARERS) goings.send(bearers[bearer], { ...start[bearer], doing: "stand" });
      return { ...comer, isSentFor: true };
    }
    const areThere = lies === null ? this.isNext(index, start) && this.isGateFree(start, index) : BEARERS.every((bearer) => goings.isInPlace(bearers[bearer]));
    if (!isReady || !areThere) return comer;
    const steps = { front: this.paths.stepsOf(bearers.front, "front"), rear: this.paths.stepsOf(bearers.rear, "rear") };
    if (!steps.front || !steps.rear) {
      this.callOff(comer);
      return { ...comer, doing: "over" };
    }
    for (const bearer of BEARERS) this.lend(bearers[bearer]);
    const carrying = new Carrying(carriedOf(brought), bearers, this.routeOf(comer, index), { front: steps.front, rear: steps.rear });
    this.clearTheWay(carrying);
    return { ...comer, carrying, doing: "carried" };
  }

  /** Which way somebody is brought, round what is there now, from the gate of Hell or from where they have come to. */
  private routeOf(comer: Homecomer, index: number, gone?: Gone): Route {
    const { brought } = comer;
    const { plan } = this.paths;
    const from = { start: this.startFor(comer), gone };
    const around = this.paths.inTheWayOf(brought.id);
    const inLine = this.boundLike(comer, index).filter((other) => !this.isHome(other)).length;
    return "grave" in brought ? wayToGrave(plan, graveOf(brought.grave), around, Math.max(0, inLine - 1), from) : wayToBed(plan, brought.bed, around, inLine > 0 ? inLine - 1 : null, from);
  }

  /** Whether it is somebody's turn to go down the road: everybody who walks home is out of the gate of Hell and past where they start, and those who go before them are far enough ahead of there. */
  private isNext(index: number, { front }: Start): boolean {
    const { goings } = this.paths;
    if (goings.isAnybodyToCome || goings.walkers.some(({ z }) => z > front.z)) return false;
    return this.comers.slice(0, index).every(({ bearers, carrying, doing }) => {
      if (!carrying || doing !== "carried") return doing !== "waits";
      const last = carrying.stanceOf(bearers.rear);
      return carrying.gone > 0 && last !== null && last.z < front.z - (BEHIND - APART);
    });
  }

  /** Whether nobody is near who has just come out of the gate of Hell. */
  private isGateFree({ front, rear }: Start, index: number): boolean {
    return this.isFree([front, rear].map((at) => Array.from({ length: LOOKS_AHEAD }, () => at)), index);
  }

  private carried(comer: Homecomer, index: number, seconds: number): Homecomer {
    const { brought, bearers, carrying } = comer;
    const { goings } = this.paths;
    if (!carrying) return comer;
    if (this.isLookingOut) this.lookOut(comer, carrying, index);
    const [was, wasDown] = [carrying.isThere, carrying.isDown];
    carrying.pass(seconds);
    const hasCome = carrying.isThere && !was;
    // They stand there for a while now: whoever was to come by later, as if they were gone by then, goes round them.
    if (hasCome) this.clearTheWay(carrying);
    if (hasCome && "grave" in brought) this.callPriest(brought.grave);
    if ("bed" in brought && carrying.isDown && !wasDown) goings.giveBack(brought.id, true);
    if (!carrying.isOver) return comer;
    if ("grave" in brought) return { ...comer, doing: "blessed", since: 0 };
    this.letGo(bearers);
    return { ...comer, doing: "over" };
  }

  /** They go on from where they wait once it is their turn and the way is free, and stop for whoever crosses it. */
  private lookOut(comer: Homecomer, carrying: Carrying, index: number): void {
    if (carrying.isHeldUp && this.isLetIn(comer, index) && this.mayGoOn(comer, carrying, index, Infinity, "letThrough")) {
      carrying.letThrough();
      this.clearTheWay(carrying);
    }
    if (carrying.isYielding) {
      const isTheirTurn = carrying.gone > 0 || this.isNext(index, this.startFor(comer));
      if (!carrying.isStopped || !isTheirTurn || !this.mayGoOn(comer, carrying, index, LOOKS_AHEAD + GOES_ON, "goOn")) return;
    } else if (carrying.isThere || this.isFree(carrying.ahead(LOOKS_AHEAD, "goOn"), index)) return;
    carrying.giveWay(!carrying.isYielding);
    this.clearTheWay(carrying);
  }

  /** Whether those who wait may go on so far now. Before they do, they look for a way round what has come to stand on theirs meanwhile: only then, as that takes a while. */
  private mayGoOn(comer: Homecomer, carrying: Carrying, index: number, ...ahead: Parameters<Carrying["ahead"]>): boolean {
    const isFree = () => this.isFree(carrying.ahead(...ahead), index, TO_SPARE);
    if (!isFree()) return false;
    const { soFar } = carrying;
    if (soFar) carrying.turnTo(this.routeOf(comer, index, soFar));
    return isFree();
  }

  /** Whoever sets off from now on waits for this stretcher to go by; one that stands for somebody is gone round instead, also by those already on their way. */
  private clearTheWay(carrying: Carrying): void {
    for (const room of roomsOfStands(carrying)) this.paths.goings.standsInTheWay(room);
    this.paths.goings.giveWayTo(`stretcher of ${carrying.carried.id}`, carrying.isYielding ? [] : carrying.ahead(), BY_STRETCHER);
  }

  /** Those brought before somebody to the same kind of place: a bed or a grave. */
  private boundLike({ brought }: Homecomer, index: number): readonly Homecomer[] {
    return this.comers.slice(0, index).filter((other) => areBoundAlike(other.brought, brought));
  }

  /** Whether it is somebody's turn: whoever is brought to a bed before them lies in it, or the grave before theirs is filled in and theirs is dug, with nobody at its foot, and their bearers are on their way back. */
  private isLetIn(comer: Homecomer, index: number): boolean {
    const isReady = !("grave" in comer.brought) || this.digging.isReady(comer.brought.grave);
    return isReady && this.boundLike(comer, index).every((other) => this.isHome(other) && !BEARERS.some((bearer) => this.paths.goings.isToBeSent(other.bearers[bearer])));
  }

  /** Whether nobody on the move, nor any stretcher that set off before this one, comes too near to one that goes these ways from now on. */
  private isFree(tracks: readonly Track[], index: number, late = 0): boolean {
    const looks = Math.max(...tracks.map(({ length }) => length));
    const stretchers = this.comers.slice(0, index).flatMap(({ carrying, doing }) => (carrying && (doing === "carried" || doing === "blessed") ? carrying.ahead(looks) : []));
    const take = (track: Track): Takes => takesAlong(track, BY_STRETCHER);
    const ours = tracks.map(take);
    return ![...this.paths.goings.takesAhead(looks), ...stretchers.map(take)].some((other) => ours.some((track) => willMeet(track, other, late)));
  }

  /** Tells whoever digs whose graves there is work at. */
  private seeToGraves(): void {
    this.digging.see(this.comers.flatMap(({ brought, doing, carrying }) => ("grave" in brought && doing !== "over" ? [{ grave: brought.grave, marker: brought.marker, isLetIn: carrying !== null && !carrying.isHeldUp, isLaid: doing === "buried" }] : [])));
  }

  /** Whoever looks after the wounded is out of the way of the stretchers until the last of them stands by the others. They are sent once, as each call has them set off again. */
  private callCarer(): void {
    const { carer } = this.paths.helpers();
    if (carer === null) return;
    // Whoever carries goes back to the wounded afterwards.
    const isNeededOut = this.boundForBeds.length > 0 && !this.isBusy(carer);
    if (isNeededOut === (this.carerWaits !== null)) return;
    this.carerWaits = isNeededOut ? this.offTheirWays(carer) : null;
    if (!this.isBusy(carer)) this.paths.goings.send(carer, this.carerWaits && { ...this.carerWaits, doing: "stand" });
  }

  private get boundForBeds(): readonly Homecomer[] {
    return this.comers.filter(({ brought, doing }) => "bed" in brought && doing !== "over");
  }

  /** Where somebody is in the way of nobody who is brought to a bed, near where they belong. */
  private offTheirWays(id: string): Standing | null {
    return this.paths.goings.asideFrom(id, this.boundForBeds.flatMap((comer) => sweptOn(this.routeOf(comer, 0))));
  }

  /** The bearers stand by until the priest has come and is done. */
  private blessed(comer: Homecomer, seconds: number): Homecomer {
    const { priest } = this.paths.helpers();
    if (priest !== null && !this.paths.goings.isInPlace(priest)) return comer;
    const since = comer.since + seconds;
    if (priest !== null && since < BLESSING.takes) return { ...comer, since };
    this.dismiss(priest);
    this.letGo(comer.bearers);
    return { ...comer, doing: "buried" };
  }

  private buried(comer: Homecomer): Homecomer {
    return "grave" in comer.brought && this.digging.isMarked(comer.brought.grave) ? { ...comer, doing: "over" } : comer;
  }

  private callPriest(grave: number): void {
    const { priest } = this.paths.helpers();
    if (priest !== null) this.paths.goings.send(priest, { ...besideOf(graveOf(grave), BLESSING.at), doing: "bless" });
  }

  private dismiss(id: string | null): void {
    if (id !== null) this.paths.goings.send(id, null);
  }

  private lend(id: string): void {
    this.paths.goings.lend(id, () => this.stanceOf(id));
  }

  /** Has somebody be where they were to be brought. */
  private callOff(comer: Homecomer): void {
    if (isAtWork(comer)) this.letGo(comer.bearers);
    this.paths.goings.putInPlace(comer.brought.id);
  }

  /** The bearers go back to where they belong. */
  private letGo(bearers: Bearers<string>): void {
    for (const bearer of BEARERS) {
      this.paths.goings.giveBack(bearers[bearer]);
      this.paths.goings.send(bearers[bearer], null);
    }
  }
}

/** Who is brought home by whom, in the order they go down the road: first those whose bearers stand ready at the gate of Hell. Those bound for beds stay in the order given, and so do those bound for graves, as nobody can be carried past whoever lies before them. */
function tripsOf(brought: readonly Brought[], hands: Hands): readonly Trip[] {
  const pairs = pairsOf(hands).slice(0, Math.min(brought.length, AT_ONCE));
  const carried = brought.slice(brought.length - pairs.length);
  const trips = carried.map((each, index): Trip => {
    const bearers = pairs[index] as Bearers<string>;
    const isFetched = BEARERS.some((bearer) => hands.inCamp.includes(bearers[bearer]));
    return { brought: each, bearers, isFetched, isExpected: isFetched && hands.areReady };
  });
  const inTurn = [...trips.filter(({ isExpected }) => isExpected), ...trips.filter(({ isExpected }) => !isExpected)];
  return inTurn.map((trip, index) => {
    const before = inTurn.slice(0, index).filter((other) => areBoundAlike(other.brought, trip.brought));
    return { ...trip, brought: carried.filter((each) => areBoundAlike(each, trip.brought))[before.length] ?? trip.brought };
  });
}

/** Two for each stretcher: those in Hell together, and those in the camp; last of all one of each, where both are left over. */
function pairsOf({ inHell, inCamp }: Hands): readonly Bearers<string>[] {
  const inTwos = (ids: readonly string[]) => Array.from({ length: Math.floor(ids.length / 2) }, (_, pair) => ({ front: ids[pair * 2] as string, rear: ids[pair * 2 + 1] as string }));
  const leftOver = (ids: readonly string[]) => ids.slice(ids.length - (ids.length % 2));
  return [...inTwos(inHell), ...inTwos(inCamp), ...inTwos([...leftOver(inHell), ...leftOver(inCamp)])];
}

/** Whether both are bound for a bed, or both for a grave. */
const areBoundAlike = (one: Brought, other: Brought): boolean => "grave" in one === "grave" in other;
const carriedOf = (brought: Brought): Carried => ({ id: brought.id, isDead: "grave" in brought });

/** Whether two have still to carry somebody, or stand by them, and whether somebody is one of those two. */
const isAtWork = ({ doing }: Homecomer): boolean => doing === "waits" || doing === "carried" || doing === "blessed";
const isBearer = ({ bearers }: Homecomer, id: string): boolean => bearers.front === id || bearers.rear === id;

/** All the room a stretcher goes through on its way. */
function sweptOn({ way }: Route): readonly Room[] {
  const looks = Array.from({ length: Math.ceil((way.long - APART) / SWEPT) + 1 }, (_, look) => Math.min(way.long, APART + look * SWEPT));
  return looks.map((along) => BY_STRETCHER.map((slice) => ({ ...slice, from: way.at(way.behind(along, APART)), to: way.at(along) })));
}

/** The room of a stretcher wherever it stands for a while, or is going to, with its bearers; none while it goes by. */
const roomsOfStands = ({ stands }: Carrying): readonly Room[] => stands.map((stand) => BY_STRETCHER.map((slice) => ({ ...slice, ...stand })));
