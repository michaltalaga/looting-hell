import type { Room } from "../../../battle/room/room";
import type { Carrying, Stands } from "../carrying";
import type { Held } from "../carrying/course";
import type { Goings } from "../goings";
import { bedRoom } from "../inTheWay";
import type { Start } from "../routes";
import { BEHIND, BETWEEN_BEARERS, BY_STRETCHER } from "../routes";
import { APART } from "../stretcher";
import type { Takes, Track } from "../takingTurns";
import { firstMeeting, LOOKS, spreadOf, takesAlong, willMeetAny } from "../takingTurns";
import type { Comers, Homecomer } from "./comers";
import { isWithBearers } from "./comers";
import type { StretcherWays } from "./stretcherWays";

/** Those with a stretcher let by whoever is to come too near to them within so many looks from now: longer than they take to stop, or to get all of the stretcher across somebody's way from where they stand. */
const LOOKS_AHEAD = 4 * LOOKS;
/** They do so as they walk, at the first of these shares of their usual pace at which nobody comes too near, as behind whoever is slower than they are; only where none will do they stop. */
const PACES = [1, 0.85, 0.7, 0.55, 0.4] as const;
/** Once stopped, or slower, they go on, or quicker, only when the way will be free for this many looks more, or they would set off and stop again at every moment, their feet dragged along. */
const GOES_ON = LOOKS;
/** And only when it would be as free if somebody were so many looks early or late: nobody goes quite as was foreseen. */
const TO_SPARE = 0.4 * LOOKS;

/** How far those who wait are to go on, in looks, at which paces they try it, and what else holds them no longer then. */
interface GoingOn {
  readonly looks: number;
  readonly paces: readonly number[];
  readonly held?: Partial<Held>;
}

/** Who goes before whom where stretchers are on the road: when each may set off, whom it stops for, and who waits for it to go by. */
export class RightOfWay {
  private readonly comers: Comers;
  private readonly ways: StretcherWays;
  private readonly goings: Goings;
  /** Whether anybody has still to come home on their own feet. */
  private readonly isAnybodyToCome: () => boolean;
  /** How long ago those who carry last looked out for others, in seconds, and whether they do now: every frame would be a waste. */
  private sinceLook = 0;
  private isLookingOut = false;
  /** Those who are to go all of the rest of their way with nobody coming near try one pace at each look, as working all of that out for every pace at once would hold up the picture. */
  private tries = 0;
  /** Where everybody else will be who is on the move, for so many looks, worked out once for all who look out at a time. */
  private foreseen: { readonly looks: number; readonly others: readonly Takes[] } | null = null;

  /** Those to whom somebody would come too near at any pace, and who have had them go otherwise: once, until their way was free again. */
  private readonly hemmedIn = new Set<Carrying>();

  constructor(comers: Comers, ways: StretcherWays, goings: Goings, isAnybodyToCome: () => boolean) {
    this.comers = comers;
    this.ways = ways;
    this.goings = goings;
    this.isAnybodyToCome = isAnybodyToCome;
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    this.foreseen = null;
    this.sinceLook += seconds;
    this.isLookingOut = this.sinceLook >= 1 / LOOKS;
    if (!this.isLookingOut) return;
    this.sinceLook = 0;
    this.tries = (this.tries + 1) % PACES.length;
  }

  /** Whether somebody may be carried out of the gate of Hell now: it is their turn, and nobody is near who has just come out. */
  mayComeOut(comer: Homecomer, index: number): boolean {
    const start = this.ways.startFor(comer);
    return this.isNext(index, start) && this.isFree([start.front, start.rear].map((at) => Array.from({ length: LOOKS_AHEAD }, () => at)), index);
  }

  /** Those with a stretcher go on from where they wait once their place is ready for them and the way is free, and are slower or stop for whoever crosses it, unless something of theirs is in the air. */
  lookOut(comer: Homecomer, carrying: Carrying, index: number): void {
    if (!this.isLookingOut) return;
    if (carrying.isHeldUp && comer.place.isReady && this.paceToGoOn(comer, carrying, index, { looks: Infinity, paces: PACES.slice(this.tries, this.tries + 1), held: { waitsAt: null } }) !== null) {
      carrying.letThrough();
      this.clearTheWay(carrying);
    }
    const isKept = carrying.isYielding;
    if (isKept ? !this.mayStir(comer, carrying, index) : carrying.isAtIt || carrying.isInTheAir) return;
    const pace = isKept ? this.paceToGoOn(comer, carrying, index, { looks: LOOKS_AHEAD + GOES_ON, paces: PACES }) : this.paceFor(carrying, index) ?? this.paceAway(carrying, index);
    if (pace === (isKept ? null : carrying.pace)) return;
    if (pace === null) carrying.giveWay();
    else carrying.goAt(pace);
    this.clearTheWay(carrying);
  }

  /** Whoever sets off from now on waits for this stretcher to go by; one that stands for somebody is gone round instead, also by those already on their way. */
  clearTheWay(carrying: Carrying): void {
    for (const room of roomsBy(carrying)) this.goings.standsInTheWay(room);
    this.goings.giveWayTo(`stretcher of ${carrying.carried.id}`, carrying.isYielding ? [] : carrying.ahead(), BY_STRETCHER);
  }

  /** Whether it is somebody's turn to go down the road: everybody who walks home is out of the gate of Hell and past where they start, and those who go before them are far enough ahead of there, with nothing yet to go wrong for which they would come back. */
  private isNext(index: number, { front }: Start): boolean {
    if (this.isAnybodyToCome() || this.goings.walkers.some(({ z }) => z > front.z)) return false;
    return this.comers.before(index).every(({ bearers, carrying, doing }) => {
      if (!carrying || doing !== "carried") return doing !== "waits";
      const last = carrying.stanceOf(bearers.rear);
      return carrying.gone > 0 && last !== null && last.z < front.z - (BEHIND - APART) && !carrying.isToGoWrong;
    });
  }

  /** Whether those who have stopped stand still by now, and may go on once their way is free. */
  private mayStir(comer: Homecomer, carrying: Carrying, index: number): boolean {
    return carrying.isStopped && (carrying.gone > 0 || this.isNext(index, this.ways.startFor(comer)));
  }

  /** At which of these paces those who wait may go on so far now, held no longer; null where they may not. Before they do, they look for a way round what has come to stand on theirs meanwhile: only then, as that takes a while. Where they may not after all, they may have to wait elsewhere on the new way, and all others have to know. */
  private paceToGoOn(comer: Homecomer, carrying: Carrying, index: number, { looks, paces, held }: GoingOn): number | null {
    const free = () => paces.find((pace) => this.isFree(carrying.ahead(looks, { yields: false, ...held, pace }), index, TO_SPARE)) ?? null;
    if (free() === null) return null;
    const { soFar } = carrying;
    const goesAnotherWay = soFar !== null && carrying.turnTo(this.ways.routeOf(comer, index, soFar));
    const pace = free();
    if (goesAnotherWay && pace === null) this.clearTheWay(carrying);
    return pace;
  }

  /** At which pace those who walk go on with nobody coming too near: a quicker one again once there is time to spare for that, or else theirs while it will do, or a slower one; null where none will do. */
  private paceFor(carrying: Carrying, index: number): number | null {
    const isFree = (pace: number, looks: number, late?: number) => this.isFree(carrying.ahead(looks, { pace }), index, late);
    const now = PACES.findIndex((pace) => pace === carrying.pace);
    const quicker = PACES[now - 1];
    if (quicker !== undefined && isFree(quicker, LOOKS_AHEAD + GOES_ON, TO_SPARE)) return quicker;
    const free = PACES.slice(now).find((pace) => isFree(pace, LOOKS_AHEAD)) ?? null;
    if (free !== null) this.hemmedIn.delete(carrying);
    return free;
  }

  /** At which pace those go on to whom somebody comes too near at any: null for stopping, unless that has them met sooner still, as by one who walks close behind. Then it is the pace that keeps them apart the longest, and whoever walks into them has to go otherwise. */
  private paceAway(carrying: Carrying, index: number): number | null {
    const others = [...this.othersAhead(LOOKS_AHEAD), ...this.stretchersAhead(index, LOOKS_AHEAD)];
    const apart = (held: Partial<Held>): number => {
      const ours = carrying.ahead(LOOKS_AHEAD, held).map(takesOfStretcher);
      return Math.min(...others.map((other) => firstMeeting(ours, other, LOOKS_AHEAD)));
    };
    const stopped = apart({ yields: true });
    if (stopped === Infinity) return null;
    const [pace, longest] = PACES.map((each) => [each, apart({ pace: each })] as const).reduce((best, next) => (next[1] > best[1] ? next : best));
    if (longest < stopped + GOES_ON) return null;
    if (!this.hemmedIn.has(carrying)) this.goings.cannotGiveWay(carrying.ahead(LOOKS_AHEAD, { pace }), BY_STRETCHER);
    this.hemmedIn.add(carrying);
    return pace;
  }

  /** Whether nobody on the move, nor any stretcher that set off before this one, comes too near to one that goes these ways from now on. */
  private isFree(tracks: readonly Track[], index: number, late = 0): boolean {
    const looks = Math.max(...tracks.map(({ length }) => length));
    const ours = tracks.map(takesOfStretcher);
    const spread = spreadOf(tracks);
    return ![...this.othersAhead(looks), ...this.stretchersAhead(index, looks)].some((other) => willMeetAny(ours, spread, other, late));
  }

  /** Where the stretchers that set off before this one will be for so many looks from now on. */
  private stretchersAhead(index: number, looks: number): readonly Takes[] {
    return this.comers.before(index).flatMap((comer) => (comer.carrying && isWithBearers(comer) ? comer.carrying.ahead(looks) : [])).map(takesOfStretcher);
  }

  /** Where everybody on the move on their own feet will be for so many looks from now on, or more. */
  private othersAhead(looks: number): readonly Takes[] {
    if (!this.foreseen || this.foreseen.looks < looks) this.foreseen = { looks, others: this.goings.takesAhead(looks) };
    return this.foreseen.others;
  }
}

const takesOfStretcher = (track: Track): Takes => takesAlong(track, BY_STRETCHER);

/** The room of a stretcher wherever it stands for a while, or is going to, with its bearers, and of whoever is lost on the way, as if they lay in a bed there; none of a stretcher that goes by. */
export const roomsBy = ({ stands, loses }: Carrying): readonly Room[] => [...stands.map(roomStanding), ...(loses ? [bedRoom(loses)] : [])];

/** A bearer at either end, and what lies between them. */
function roomStanding({ from, to }: Stands): Room {
  const bearers = [from, to].flatMap((at) => BY_STRETCHER.map((slice) => ({ ...slice, from: at, to: at })));
  return [...bearers, ...BETWEEN_BEARERS.map((slice) => ({ ...slice, from, to }))];
}
