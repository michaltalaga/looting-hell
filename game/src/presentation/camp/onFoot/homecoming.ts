import type { Room } from "../../battle/room/room";
import type { Marker } from "../road/cemetery";
import { graveOf } from "../road/cemetery";
import type { GraveWork } from "../road/graveWork";
import { isCovered, UNTOUCHED } from "../road/graveWork";
import type { Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import type { Pose } from "../road/poses";
import type { RoadPlan } from "../road/roadPlan";
import type { Bearers, Litter, Steps } from "./carrying";
import { Carrying, liesIn, movesOf } from "./carrying";
import type { Goings } from "./goings";
import { Gravedigging } from "./gravedigging";
import type { MarkerPaths } from "./gravestones";
import { CarerAside } from "./home/carerAside";
import type { Homecomer } from "./home/comers";
import { Comers, isAtWork } from "./home/comers";
import { RightOfWay, roomsOfStands } from "./home/rightOfWay";
import { carriedOf, StretcherWays } from "./home/stretcherWays";
import type { Brought, Hands } from "./home/trips";
import { BEARERS, tripsOf } from "./home/trips";
import { bedRoom } from "./inTheWay";
import type { Left, Stance } from "./performer";
import { isSamePlace } from "./samePlace";
import type { Obstacle } from "./wayRound";

/** Whoever sees to the dead, and whoever looks after the wounded, by their ids; null where there is nobody. */
export interface Helpers {
  readonly priest: string | null;
  readonly gravedigger: string | null;
  readonly carer: string | null;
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
  /** Whether anybody has still to come home on their own feet, whom nobody sees yet: the stretchers let them all by first. */
  isAnybodyToCome(): boolean;
  /** Whoever helps with those brought home here. */
  helpers(): Helpers;
  readonly markers: MarkerPaths;
}

/** Where the priest stands beside a grave to bless it, and how long that takes, in seconds. */
const BLESSING = { at: { x: 1.0, out: -0.1, turn: -90 }, takes: 6.6 } as const;

/**
 * Those who fell, brought home from the gate of Hell on stretchers: the wounded to their beds, the dead to the
 * cemetery, where a grave is dug for each while they are on their way, the priest blesses them and the grave is filled in and marked.
 * All of that goes on by itself: nobody waits for it. Who is brought by whom (`tripsOf`), which way (`StretcherWays`), who
 * goes before whom (`RightOfWay`) and what is done at the graves (`Gravedigging`) are pieces of their own.
 */
export class Homecoming {
  private readonly paths: HomecomingPaths;
  private readonly digging: Gravedigging;
  private readonly comers: Comers;
  private readonly ways: StretcherWays;
  private readonly rightOfWay: RightOfWay;
  private readonly carer: CarerAside;

  constructor(paths: HomecomingPaths) {
    this.paths = paths;
    this.digging = new Gravedigging(paths.goings, () => paths.helpers().gravedigger, paths.markers);
    this.comers = new Comers(this.digging);
    this.ways = new StretcherWays(paths.plan, this.comers, (id) => paths.inTheWayOf(id));
    this.rightOfWay = new RightOfWay(this.comers, this.ways, paths.goings, this.digging, () => paths.isAnybodyToCome());
    this.carer = new CarerAside(this.comers, this.ways, paths.goings, () => paths.helpers().carer);
  }

  /**
   * Has these brought home, those bound for a bed first, each by two of these `hands`, and says who is, in the order
   * they set off. Whoever is to be fetched lies at the gate of Hell from now on, and those whose bearers stand ready there
   * go before those who have yet to come out of it. Nobody goes back for another one, as that would take too long: where
   * there are more than can be carried at once, the first of them are where they belong already.
   */
  bring(brought: readonly Brought[], hands: Hands): readonly string[] {
    const free = this.ways.nextToLie;
    const trips = tripsOf(brought, hands);
    const fetched = trips.filter(({ isFetched }) => isFetched);
    const comers = trips.map((trip): Homecomer => ({ brought: trip.brought, bearers: trip.bearers, lies: trip.isFetched ? free + fetched.indexOf(trip) : null, isSentFor: trip.isExpected, carrying: null, doing: "waits", since: 0 }));
    this.comers.add(...comers);
    for (const comer of comers) this.expect(comer);
    this.carer.thinkAgain();
    this.seeToGraves();
    return comers.map(({ brought: { id } }) => id);
  }

  /** Has whoever is to be fetched lie at the gate of Hell, and their bearers stand there if they are ready; those who come out of it aren't seen before they do. */
  private expect(comer: Homecomer): void {
    const { brought, bearers, lies, isSentFor } = comer;
    const { goings } = this.paths;
    const start = this.ways.startFor(comer);
    this.lend(brought.id);
    for (const bearer of BEARERS) {
      if (lies === null) this.lend(bearers[bearer]);
      else if (isSentFor) goings.waitAt(bearers[bearer], { ...start[bearer], doing: "stand" });
    }
    for (const room of this.roomsOf(comer)) goings.standsInTheWay(room);
  }

  /** Goes on only with those who are still to be brought to the same place, by two who still can. The rest are where they belong from now on, with nothing more to be seen of how they get there. */
  keepOnly(isStillBrought: (brought: Brought) => boolean, canCarry: (id: string) => boolean): void {
    const goesOn = ({ brought, bearers, doing }: Homecomer) => doing === "over" || (isStillBrought(brought) && (doing === "buried" || BEARERS.every((bearer) => canCarry(bearers[bearer]))));
    const { all } = this.comers;
    if (all.every(goesOn)) return;
    // Called off first: they go on from where they carried somebody, which nobody knows any more once these are off the list.
    for (const comer of all) if (!goesOn(comer)) this.callOff(comer);
    this.comers.keepOnly(goesOn);
    const { priest, carer } = this.paths.helpers();
    for (const helper of [priest, carer]) this.dismiss(helper);
    this.carer.thinkAgain();
    this.seeToGraves();
  }

  /** Has it all be over at once: everybody is where they belong. */
  end(): void {
    for (const { brought, bearers } of this.comers.all) for (const id of [brought.id, bearers.front, bearers.rear]) this.paths.goings.putInPlace(id);
    const { priest, gravedigger, carer } = this.paths.helpers();
    const isGoingOn = this.comers.all.length > 0 || this.digging.isGoingOn;
    for (const helper of isGoingOn ? [priest, gravedigger, carer] : []) if (helper !== null) this.paths.goings.putInPlace(helper);
    this.comers.keepOnly(() => false);
    this.digging.end();
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    this.rightOfWay.pass(seconds);
    for (const [index, comer] of this.comers.all.entries()) this.comers.replace(index, this.goneOn(comer, index, seconds));
    this.comers.keepOnly((comer) => comer.doing !== "over" || this.isLainOn(comer));
    this.seeToGraves();
    this.digging.pass(seconds);
    this.carer.call();
  }

  /** How somebody is who is carried or carries, or lies at the gate of Hell until they are fetched; null for anybody else, for whoever hasn't come out of the gate yet, for whoever lies in a bed they were brought to, and for the dead once earth covers them. */
  stanceOf(id: string): Stance | null {
    const waits = this.comers.all.find(({ brought }) => brought.id === id);
    const lies = waits && this.ways.waitingOf(waits)?.lies;
    if (lies) return lies;
    const isAtIt = (comer: Homecomer) => comer.doing === "carried" || comer.doing === "blessed" || (comer.brought.id === id && this.isLowered(comer));
    return this.comers.all.filter(isAtIt).map(({ carrying }) => carrying?.stanceOf(id) ?? null).find((stance) => stance !== null) ?? null;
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
    return this.comers.all.some(({ brought, doing }) => "grave" in brought && brought.grave === grave && doing !== "over");
  }
  /** The kind of marker of which none stands ready now, as it is on its way to a grave; null while one of each does. */
  get markerOut(): Marker | null {
    return this.digging.markerOut;
  }

  /** The stretchers seen in the camp. One that somebody was laid down on stays there as their bed, and one let down into a grave is buried with them. */
  get litters(): readonly Litter[] {
    return this.comers.all.flatMap((comer) => this.ways.waitingOf(comer)?.litter ?? (comer.carrying && ("bed" in comer.brought || comer.doing === "carried" || this.isLowered(comer)) ? [comer.carrying.litter] : []));
  }

  /** The room of the stretchers that stand somewhere for a while, or are going to, with their bearers, and of a spade left standing. */
  get rooms(): readonly Room[] {
    return [...this.comers.all.flatMap((comer) => this.roomsOf(comer)), ...this.digging.rooms];
  }

  private roomsOf(comer: Homecomer): readonly Room[] {
    const { carrying, doing } = comer;
    const waits = this.ways.waitingOf(comer);
    if (waits) return [bedRoom(waits.litter.at)];
    return carrying && (doing === "carried" || doing === "blessed") ? roomsOfStands(carrying) : [];
  }

  /** Whether a stretcher stands there in place of a bed, or is on its way there. */
  isBed(bed: Standing): boolean {
    return this.comers.all.some(({ brought }) => "bed" in brought && isSamePlace(brought.bed, bed));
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
    return this.digging.isGoingOn || this.comers.all.some(({ doing }) => doing !== "over");
  }

  /** Whether any of the dead isn't in their grave yet, or it has yet to be filled in and marked. */
  get isBurying(): boolean {
    return this.comers.all.some(({ brought, doing }) => "grave" in brought && doing !== "over");
  }

  /** Whether any of the dead isn't under the earth of their grave yet, whether or not that is marked. */
  get isLayingToRest(): boolean {
    return this.comers.all.some((comer) => "grave" in comer.brought && !this.comers.isHome(comer));
  }

  /** Whether somebody is on their way home, or about to be, or isn't buried yet. */
  isCarried(id: string): boolean {
    return this.comers.all.some((comer) => comer.brought.id === id && !this.comers.isHome(comer));
  }

  /** Whether somebody carries now, or is about to. */
  isBusy(id: string): boolean {
    return this.comers.isBusy(id);
  }

  /** Whether the bed somebody was brought on is still out: a sleeper who gets up leaves it. */
  private isLainOn({ brought }: Homecomer): boolean {
    return "bed" in brought && this.paths.goings.bedsOut.some((bed) => isSamePlace(bed, brought.bed));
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
    const start = this.ways.startFor(comer);
    // All are asked for at once, so that nobody waits for one after another.
    const isReady = [this.paths.hasReady(brought.id, liesIn("grave" in brought)), ...BEARERS.map((bearer) => this.paths.hasReady(bearers[bearer], movesOf(bearer).all))].every(Boolean);
    if (lies !== null && !isSentFor) {
      for (const bearer of BEARERS) goings.send(bearers[bearer], { ...start[bearer], doing: "stand" });
      return { ...comer, isSentFor: true };
    }
    const areThere = lies === null ? this.rightOfWay.mayComeOut(comer, index) : BEARERS.every((bearer) => goings.isInPlace(bearers[bearer]));
    if (!isReady || !areThere) return comer;
    const steps = { front: this.paths.stepsOf(bearers.front, "front"), rear: this.paths.stepsOf(bearers.rear, "rear") };
    if (!steps.front || !steps.rear) {
      this.callOff(comer);
      return { ...comer, doing: "over" };
    }
    for (const bearer of BEARERS) this.lend(bearers[bearer]);
    const carrying = new Carrying(carriedOf(brought), bearers, this.ways.routeOf(comer, index), { front: steps.front, rear: steps.rear });
    this.rightOfWay.clearTheWay(carrying);
    return { ...comer, carrying, doing: "carried" };
  }

  private carried(comer: Homecomer, index: number, seconds: number): Homecomer {
    const { brought, bearers, carrying } = comer;
    const { goings } = this.paths;
    if (!carrying) return comer;
    this.rightOfWay.lookOut(comer, carrying, index);
    const [was, wasDown] = [carrying.isThere, carrying.isDown];
    carrying.pass(seconds);
    const hasCome = carrying.isThere && !was;
    // They stand there for a while now: whoever was to come by later, as if they were gone by then, goes round them.
    if (hasCome) this.rightOfWay.clearTheWay(carrying);
    if (hasCome && "grave" in brought) this.callPriest(brought.grave);
    if ("bed" in brought && carrying.isDown && !wasDown) goings.giveBack(brought.id, true);
    if (!carrying.isOver) return comer;
    if ("grave" in brought) return { ...comer, doing: "blessed", since: 0 };
    this.letGo(bearers);
    return { ...comer, doing: "over" };
  }

  /** Tells whoever digs whose graves there is work at. */
  private seeToGraves(): void {
    this.digging.see(this.comers.all.flatMap(({ brought, doing, carrying }) => ("grave" in brought && doing !== "over" ? [{ grave: brought.grave, marker: brought.marker, isLetIn: carrying !== null && !carrying.isHeldUp, isLaid: doing === "buried" }] : [])));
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

  /** Whoever helped goes back to where they belong, unless they carry somebody themselves: then they go where that takes them. */
  private dismiss(id: string | null): void {
    if (id !== null && !this.isBusy(id)) this.paths.goings.send(id, null);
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
