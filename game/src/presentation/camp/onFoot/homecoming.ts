import { graveOf } from "../road/cemetery";
import type { GroundPoint, Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import type { Bearers, Litter, Steps } from "./carrying";
import { APART, Carrying, liesIn, movesOf } from "./carrying";
import type { Goings } from "./goings";
import type { Stance } from "./performer";
import { startOf, wayToBed, wayToGrave } from "./routes";
import type { Track } from "./takingTurns";
import { LOOKS } from "./takingTurns";
import type { Obstacle } from "./wayRound";
import { apart } from "./wayRound";

/** Somebody who fell in battle and is brought home: to their grave, by its number, or to where their bed would be. */
export type Brought =
  | { readonly id: string; readonly grave: number }
  | { readonly id: string; readonly bed: Standing };

/** Whoever sees to the dead, by their ids; null where there is nobody. */
export interface Mourners {
  readonly priest: string | null;
  readonly gravedigger: string | null;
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
  /** Whoever sees to the dead here. */
  mourners(): Mourners;
}

/** Those who are carried come out of the gate of Hell this far behind each other, and wait as far behind each other before the cemetery, in metres. */
const BEHIND = APART + 3.4;
/** Where the priest stands to bless a grave, and where whoever fills it in does, and waits before that out of the way of those who carry, beside its middle. */
const AT_GRAVE = {
  waiting: { x: -0.95, out: 1.55, turn: 135 },
  blessing: { x: 1.0, out: -0.1, turn: -90 },
  filling: { x: 0.05, out: 1.33, turn: 180 },
} as const;
const DONE_THERE = { waiting: "stand", blessing: "bless", filling: "shovel" } as const;
/** How long a blessing takes, and how long it takes to fill a grave, in seconds. */
export const TAKES = { blessing: 6.6, filling: 13 } as const;
/** Those with a stretcher stop for whoever is to come this near to them within so many looks from now, in metres; that is longer than they take to stop. */
const YIELDS = { near: 0.6, looks: 2.4 * LOOKS } as const;
/** A bed nearer to a stretcher than this is that stretcher, in metres. */
const SAME_PLACE = 0.2;
const BEARERS = ["front", "rear"] as const;

/** How near the line along the middle of a stretcher one may walk, in metres. */
const CLEAR_OF_LITTER = 0.65;

/** What goes on round somebody who is brought home, one after another. */
type Doing = "waits" | "carried" | "blessed" | "buried" | "over";

interface Homecomer {
  readonly brought: Brought;
  readonly bearers: Bearers<string>;
  /** Whether whoever is to carry them is on the way up to the gate of Hell; null if they come out of it with them. */
  readonly sentFor: boolean | null;
  readonly carrying: Carrying | null;
  readonly doing: Doing;
  /** How much of the blessing is behind them, or how much of their grave is filled, from 0 to 1. */
  readonly share: number;
}

/**
 * Those who fell, brought home from the gate of Hell on stretchers: the wounded to their beds, the dead to the
 * cemetery, where the priest blesses them and their grave is filled in. All of that goes on by itself: nobody waits for it.
 */
export class Homecoming {
  private readonly paths: HomecomingPaths;
  private comers: readonly Homecomer[] = [];
  /** How long ago those who carry last looked out for others, in seconds, and whether they do now: every frame would be a waste. */
  private sinceLook = 0;
  private isLookingOut = false;
  /** The grave that whoever fills them in was last called to, by its number. */
  private digsAt: number | null = null;

  constructor(paths: HomecomingPaths) {
    this.paths = paths;
  }

  /**
   * Has these brought home, each by two of these `hands`, as many as there are hands for; says who that is. The bearers
   * come out of the gate of Hell with them, or, if they are about the camp before the player's eyes, walk up there first.
   */
  bring(brought: readonly Brought[], hands: readonly string[], areInCamp: boolean): readonly string[] {
    const comers = brought.slice(0, Math.floor(hands.length / 2)).map((each, index): Homecomer => ({
      brought: each,
      bearers: { front: hands[index * 2] as string, rear: hands[index * 2 + 1] as string },
      sentFor: areInCamp ? false : null,
      carrying: null,
      doing: "waits",
      share: 0,
    }));
    this.comers = [...this.comers, ...comers];
    for (const { brought: { id }, bearers } of comers) for (const each of areInCamp ? [id] : [id, bearers.front, bearers.rear]) this.lend(each);
    return comers.map(({ brought: { id } }) => id);
  }

  /** Goes on only with those who are still to be brought to the same place, by two who still can. The rest are where they belong from now on, with nothing more to be seen of how they get there. */
  keepOnly(isStillBrought: (brought: Brought) => boolean, canCarry: (id: string) => boolean): void {
    const goesOn = ({ brought, bearers, doing }: Homecomer) => doing === "over" || (isStillBrought(brought) && (doing === "buried" || BEARERS.every((bearer) => canCarry(bearers[bearer]))));
    const dropped = this.comers.filter((comer) => !goesOn(comer));
    if (dropped.length === 0) return;
    this.comers = this.comers.filter(goesOn);
    for (const comer of dropped) this.callOff(comer);
    for (const mourner of Object.values(this.paths.mourners())) this.dismiss(mourner);
    this.digsAt = null;
  }

  /** Has it all be over at once: everybody is where they belong. */
  end(): void {
    for (const { brought, bearers } of this.comers) for (const id of [brought.id, bearers.front, bearers.rear]) this.paths.goings.putInPlace(id);
    this.comers = [];
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    this.sinceLook += seconds;
    this.isLookingOut = this.sinceLook >= 1 / LOOKS;
    if (this.isLookingOut) this.sinceLook = 0;
    for (const [index, comer] of this.comers.entries()) this.replace(index, this.goneOn(comer, index, seconds));
    this.comers = this.comers.filter((comer) => comer.doing !== "over" || this.isLainOn(comer));
    this.callGravedigger();
  }

  /** How somebody is who is carried or carries; null for anybody else, for whoever hasn't come out of the gate yet, and for whoever lies where they were brought. */
  stanceOf(id: string): Stance | null {
    const isAtIt = ({ brought, doing }: Homecomer) => doing === "carried" || (doing === "blessed" && brought.id !== id);
    return this.comers.filter(isAtIt).map(({ carrying }) => carrying?.stanceOf(id) ?? null).find((stance) => stance !== null) ?? null;
  }

  /** The stretchers seen in the camp. One that somebody was laid down on stays there as their bed. */
  get litters(): readonly Litter[] {
    return this.comers.flatMap(({ brought, carrying, doing }) => (carrying && ("bed" in brought || doing === "carried") ? [carrying.litter] : []));
  }

  /** What to go round of the stretchers that stand somewhere for a while, or are going to. */
  get inTheWay(): readonly Obstacle[] {
    return this.comers.flatMap(({ carrying, doing }) => {
      const stand = doing === "carried" || doing === "blessed" ? carrying?.stand : null;
      return stand ? [{ ...stand, clear: CLEAR_OF_LITTER }] : [];
    });
  }

  /** Whether a stretcher stands there in place of a bed, or is on its way there. */
  isBed(bed: Standing): boolean {
    return this.comers.some(({ brought }) => "bed" in brought && apart(brought.bed, bed) < SAME_PLACE);
  }

  /** The graves not filled in yet, by their numbers, and how much of the earth is back in them, from 0 to 1. */
  get openGraves(): ReadonlyMap<number, number> {
    return new Map(this.comers.flatMap(({ brought, doing, share }) => ("grave" in brought && doing !== "over" ? [[brought.grave, doing === "buried" ? share : 0] as const] : [])));
  }

  /** Whether anything is still going on. */
  get isGoingOn(): boolean {
    return this.comers.some(({ doing }) => doing !== "over");
  }

  /** Whether somebody is on their way home, or about to be. */
  isCarried(id: string): boolean {
    return this.comers.some(({ brought, doing }) => brought.id === id && doing !== "over");
  }

  /** Whether somebody carries now, or is about to. */
  isBusy(id: string): boolean {
    return this.comers.some(({ bearers, doing }) => (doing === "waits" || doing === "carried" || doing === "blessed") && (bearers.front === id || bearers.rear === id));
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
    return comer.doing === "buried" ? this.buried(comer, seconds) : comer;
  }

  /** They come out of the gate once their bearers are there, with their moves at hand, and those before them are far enough ahead. Nobody is seen to be brought by bearers whose moves can't be had. */
  private setOff(comer: Homecomer, index: number): Homecomer {
    const { brought, bearers, sentFor } = comer;
    // All are asked for at once, so that nobody waits for one after another.
    const isReady = [this.paths.hasReady(brought.id, liesIn("grave" in brought)), ...BEARERS.map((bearer) => this.paths.hasReady(bearers[bearer], movesOf(bearer).all))].every(Boolean);
    const before = this.comers[index - 1];
    if (before && before.doing !== "over" && (before.carrying?.gone ?? 0) < BEHIND) return comer;
    if (sentFor === false) {
      const start = startOf(this.paths.plan);
      for (const bearer of BEARERS) this.paths.goings.send(bearers[bearer], { ...start[bearer], doing: "stand" });
      return { ...comer, sentFor: true };
    }
    if (!isReady || (sentFor && !BEARERS.every((bearer) => this.paths.goings.isInPlace(bearers[bearer])))) return comer;
    const steps = { front: this.paths.stepsOf(bearers.front, "front"), rear: this.paths.stepsOf(bearers.rear, "rear") };
    if (!steps.front || !steps.rear) {
      this.callOff(comer);
      return { ...comer, doing: "over", share: 1 };
    }
    const { plan } = this.paths;
    const around = this.paths.inTheWayOf(brought.id);
    const inLine = this.boundLike(comer, index).filter(({ doing }) => doing !== "over").length;
    const behind = Math.max(0, inLine - 1) * BEHIND;
    const route = "grave" in brought ? wayToGrave(plan, graveOf(brought.grave), around, behind) : wayToBed(plan, brought.bed, around, inLine > 0 ? behind : null);
    for (const bearer of BEARERS) this.lend(bearers[bearer]);
    const carrying = new Carrying({ id: brought.id, isDead: "grave" in brought }, bearers, route, { front: steps.front, rear: steps.rear });
    this.clearTheWay(carrying);
    return { ...comer, carrying, doing: "carried" };
  }

  private carried(comer: Homecomer, index: number, seconds: number): Homecomer {
    const { brought, bearers, carrying } = comer;
    const { goings } = this.paths;
    if (!carrying) return comer;
    if (this.isLookingOut) this.lookOut(comer, carrying, index);
    const [was, wasDown] = [carrying.isThere, carrying.isDown];
    carrying.pass(seconds);
    if ("grave" in brought && carrying.isThere && !was) this.call(this.paths.mourners().priest, brought.grave, "blessing");
    if ("bed" in brought && carrying.isDown && !wasDown) goings.giveBack(brought.id, true);
    if (!carrying.isOver) return comer;
    if ("grave" in brought) return { ...comer, doing: "blessed" };
    this.letGo(bearers);
    return { ...comer, doing: "over" };
  }

  /** They go on from where they wait once it is their turn and the way is free, and stop for whoever crosses it. */
  private lookOut(comer: Homecomer, carrying: Carrying, index: number): void {
    if (carrying.isHeldUp && this.isLetIn(comer, index) && this.isFree(carrying.ahead(Infinity, true), index)) {
      carrying.letThrough();
      this.clearTheWay(carrying);
    }
    const isToYield = !carrying.isThere && !this.isFree(carrying.ahead(YIELDS.looks), index);
    if (isToYield === carrying.isYielding) return;
    carrying.giveWay(isToYield);
    this.clearTheWay(carrying);
  }

  /** Whoever sets off from now on waits for this stretcher to go by; one that stands for somebody is gone round instead. */
  private clearTheWay(carrying: Carrying): void {
    this.paths.goings.giveWayTo(`stretcher of ${carrying.carried.id}`, carrying.isYielding ? [] : carrying.ahead());
  }

  /** Those brought before somebody to the same kind of place: a bed or a grave. */
  private boundLike({ brought }: Homecomer, index: number): readonly Homecomer[] {
    return this.comers.slice(0, index).filter((other) => "grave" in other.brought === "grave" in brought);
  }

  /** Whether it is somebody's turn: whoever is brought to a bed before them lies in it, or the grave beside theirs is filled in, with nobody at work there, and their bearers are on their way back. */
  private isLetIn(comer: Homecomer, index: number): boolean {
    return this.boundLike(comer, index).every(({ bearers, doing }) => doing === "over" && !BEARERS.some((bearer) => this.paths.goings.isToBeSent(bearers[bearer])));
  }

  /** Whether nobody on the move, nor any stretcher that set off before this one, comes too near to one that goes these ways from now on. */
  private isFree(tracks: readonly Track[], index: number): boolean {
    const looks = Math.max(...tracks.map(({ length }) => length));
    const stretchers = this.comers.slice(0, index).flatMap(({ carrying, doing }) => (carrying && (doing === "carried" || doing === "blessed") ? carrying.ahead(looks) : []));
    const others = [...this.paths.goings.tracksAhead(looks), ...stretchers];
    return !others.some((other) => tracks.some((track) => track.some((at, look) => apart(at, (other[look] ?? other.at(-1)) as GroundPoint) < YIELDS.near)));
  }

  /** Whoever fills the graves in waits by the next one that somebody is brought to: where they are else, others may have to be carried by. */
  private callGravedigger(): void {
    const next = this.comers.find(({ brought, doing }) => "grave" in brought && doing !== "over");
    if (next?.doing !== "carried" || !("grave" in next.brought) || next.brought.grave === this.digsAt) return;
    this.digsAt = next.brought.grave;
    this.call(this.paths.mourners().gravedigger, this.digsAt, "waiting");
  }

  /** The bearers stand by until the priest has come and is done. */
  private blessed(comer: Homecomer, seconds: number): Homecomer {
    const { priest, gravedigger } = this.paths.mourners();
    const { brought, bearers } = comer;
    if (priest !== null && !this.paths.goings.isInPlace(priest)) return comer;
    const share = priest === null ? 1 : comer.share + seconds / TAKES.blessing;
    if (share < 1 || !("grave" in brought)) return { ...comer, share };
    this.dismiss(priest);
    this.letGo(bearers);
    this.call(gravedigger, brought.grave, "filling");
    return { ...comer, doing: "buried", share: 0 };
  }

  private buried(comer: Homecomer, seconds: number): Homecomer {
    const { gravedigger } = this.paths.mourners();
    if (gravedigger !== null && !this.paths.goings.isInPlace(gravedigger)) return comer;
    const share = comer.share + seconds / TAKES.filling;
    if (share < 1) return { ...comer, share };
    this.dismiss(gravedigger);
    return { ...comer, doing: "over", share: 1 };
  }

  private call(id: string | null, grave: number, to: keyof typeof AT_GRAVE): void {
    if (id !== null) this.paths.goings.send(id, { ...besideOf(graveOf(grave), AT_GRAVE[to]), doing: DONE_THERE[to] });
  }

  private dismiss(id: string | null): void {
    if (id !== null) this.paths.goings.send(id, null);
  }

  private lend(id: string): void {
    this.paths.goings.lend(id, () => this.stanceOf(id));
  }

  /** Has somebody be where they were to be brought. */
  private callOff({ brought, bearers }: Homecomer): void {
    this.letGo(bearers);
    this.paths.goings.putInPlace(brought.id);
  }

  /** The bearers go back to where they belong. */
  private letGo(bearers: Bearers<string>): void {
    for (const bearer of BEARERS) {
      this.paths.goings.giveBack(bearers[bearer]);
      this.paths.goings.send(bearers[bearer], null);
    }
  }
}
