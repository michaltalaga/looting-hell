import type { Room } from "../../../battle/room/room";
import type { Carrying } from "../carrying";
import { APART } from "../carrying";
import type { Goings } from "../goings";
import type { Gravedigging } from "../gravedigging";
import type { Start } from "../routes";
import { BEHIND, BY_STRETCHER } from "../routes";
import type { Takes, Track } from "../takingTurns";
import { LOOKS, takesAlong, willMeet } from "../takingTurns";
import type { Comers, Homecomer } from "./comers";
import type { StretcherWays } from "./stretcherWays";
import { BEARERS } from "./trips";

/** Those with a stretcher stop for whoever is to come too near to them within so many looks from now: longer than they take to stop, or to get all of the stretcher across somebody's way from where they stand. */
const LOOKS_AHEAD = 4 * LOOKS;
/** Once stopped, they go on only when the way will be free for this many looks more, or they would set off and stop again at every moment, their feet dragged along. */
const GOES_ON = LOOKS;
/** And only when it would be as free if somebody were so many looks early or late: nobody goes quite as was foreseen. */
const TO_SPARE = 0.4 * LOOKS;

/** Who goes before whom where stretchers are on the road: when each may set off, whom it stops for, and who waits for it to go by. */
export class RightOfWay {
  private readonly comers: Comers;
  private readonly ways: StretcherWays;
  private readonly goings: Goings;
  private readonly digging: Gravedigging;
  /** Whether anybody has still to come home on their own feet. */
  private readonly isAnybodyToCome: () => boolean;
  /** How long ago those who carry last looked out for others, in seconds, and whether they do now: every frame would be a waste. */
  private sinceLook = 0;
  private isLookingOut = false;

  constructor(comers: Comers, ways: StretcherWays, goings: Goings, digging: Gravedigging, isAnybodyToCome: () => boolean) {
    this.comers = comers;
    this.ways = ways;
    this.goings = goings;
    this.digging = digging;
    this.isAnybodyToCome = isAnybodyToCome;
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    this.sinceLook += seconds;
    this.isLookingOut = this.sinceLook >= 1 / LOOKS;
    if (this.isLookingOut) this.sinceLook = 0;
  }

  /** Whether somebody may be carried out of the gate of Hell now: it is their turn, and nobody is near who has just come out. */
  mayComeOut(comer: Homecomer, index: number): boolean {
    const start = this.ways.startFor(comer);
    return this.isNext(index, start) && this.isFree([start.front, start.rear].map((at) => Array.from({ length: LOOKS_AHEAD }, () => at)), index);
  }

  /** Those with a stretcher go on from where they wait once it is their turn and the way is free, and stop for whoever crosses it. */
  lookOut(comer: Homecomer, carrying: Carrying, index: number): void {
    if (!this.isLookingOut) return;
    if (carrying.isHeldUp && this.isLetIn(comer, index) && this.mayGoOn(comer, carrying, index, Infinity, "letThrough")) {
      carrying.letThrough();
      this.clearTheWay(carrying);
    }
    if (carrying.isYielding) {
      const isTheirTurn = carrying.gone > 0 || this.isNext(index, this.ways.startFor(comer));
      if (!carrying.isStopped || !isTheirTurn || !this.mayGoOn(comer, carrying, index, LOOKS_AHEAD + GOES_ON, "goOn")) return;
    } else if (carrying.isThere || this.isFree(carrying.ahead(LOOKS_AHEAD, "goOn"), index)) return;
    carrying.giveWay(!carrying.isYielding);
    this.clearTheWay(carrying);
  }

  /** Whoever sets off from now on waits for this stretcher to go by; one that stands for somebody is gone round instead, also by those already on their way. */
  clearTheWay(carrying: Carrying): void {
    for (const room of roomsOfStands(carrying)) this.goings.standsInTheWay(room);
    this.goings.giveWayTo(`stretcher of ${carrying.carried.id}`, carrying.isYielding ? [] : carrying.ahead(), BY_STRETCHER);
  }

  /** Whether it is somebody's turn to go down the road: everybody who walks home is out of the gate of Hell and past where they start, and those who go before them are far enough ahead of there. */
  private isNext(index: number, { front }: Start): boolean {
    if (this.isAnybodyToCome() || this.goings.walkers.some(({ z }) => z > front.z)) return false;
    return this.comers.before(index).every(({ bearers, carrying, doing }) => {
      if (!carrying || doing !== "carried") return doing !== "waits";
      const last = carrying.stanceOf(bearers.rear);
      return carrying.gone > 0 && last !== null && last.z < front.z - (BEHIND - APART);
    });
  }

  /** Whether those who wait may go on so far now. Before they do, they look for a way round what has come to stand on theirs meanwhile: only then, as that takes a while. */
  private mayGoOn(comer: Homecomer, carrying: Carrying, index: number, ...ahead: Parameters<Carrying["ahead"]>): boolean {
    const isFree = () => this.isFree(carrying.ahead(...ahead), index, TO_SPARE);
    if (!isFree()) return false;
    const { soFar } = carrying;
    if (soFar) carrying.turnTo(this.ways.routeOf(comer, index, soFar));
    return isFree();
  }

  /** Whether it is somebody's turn: whoever is brought to a bed before them lies in it, or the grave before theirs is filled in and theirs is dug, with nobody at its foot, and their bearers are on their way back. */
  private isLetIn(comer: Homecomer, index: number): boolean {
    const isReady = !("grave" in comer.brought) || this.digging.isReady(comer.brought.grave);
    return isReady && this.comers.boundLike(comer, index).every((other) => this.comers.isHome(other) && !BEARERS.some((bearer) => this.goings.isToBeSent(other.bearers[bearer])));
  }

  /** Whether nobody on the move, nor any stretcher that set off before this one, comes too near to one that goes these ways from now on. */
  private isFree(tracks: readonly Track[], index: number, late = 0): boolean {
    const looks = Math.max(...tracks.map(({ length }) => length));
    const stretchers = this.comers.before(index).flatMap(({ carrying, doing }) => (carrying && (doing === "carried" || doing === "blessed") ? carrying.ahead(looks) : []));
    const take = (track: Track): Takes => takesAlong(track, BY_STRETCHER);
    const ours = tracks.map(take);
    return ![...this.goings.takesAhead(looks), ...stretchers.map(take)].some((other) => ours.some((track) => willMeet(track, other, late)));
  }
}

/** The room of a stretcher wherever it stands for a while, or is going to, with its bearers; none while it goes by. */
export const roomsOfStands = ({ stands }: Carrying): readonly Room[] => stands.map((stand) => BY_STRETCHER.map((slice) => ({ ...slice, ...stand })));
