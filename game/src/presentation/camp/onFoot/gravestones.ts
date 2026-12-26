import type { Room } from "../../battle/room/room";
import type { Marker } from "../road/cemetery";
import { graveOf, headOf } from "../road/cemetery";
import type { Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Setting } from "./bearing";
import { BEARINGS, BEHIND_IT, EMPTY_HANDED } from "./bearing";
import type { Errand, Goings } from "./goings";
import type { Left, Stance } from "./performer";
import type { Gait } from "./rooms";

/** A grave that has yet to be marked, by its number, with what, and whether it is filled in by now. */
export interface Unmarked {
  readonly grave: number;
  readonly marker: Marker;
  readonly isFilled: boolean;
}

/** What marking the graves needs of the camp. */
export interface MarkerPaths {
  /** Where one of each kind of marker stands ready. */
  readonly stock: Readonly<Record<Marker, Standing>>;
  /** Whether somebody has all of these moves at hand, and what they are to bear; what they lack is made ready. */
  hasReady(id: string, moves: readonly string[], bears: Marker): boolean;
  /** The room that takes which somebody left somewhere of what they held. */
  roomLeft(id: string, left: Left): Room;
}

/** The move the spade is driven into the earth with, and taken up with played backwards: how long it takes, and from when on it stands there, in seconds. */
const LEAVES_SPADE = { clip: "leave-spade", takes: 1.6, stands: 1 } as const;
/** Something is taken up so many times as fast as it is set up: nothing has to be pushed into the earth. */
const TAKES_UP = 1.3;

/** Something done on the spot. */
interface Deed {
  /** In seconds. */
  readonly takes: number;
  /** How whoever does it is so many seconds into it, and once it is done. */
  readonly at: (seconds: number) => Omit<Stance, keyof Standing>;
  readonly ends: Pose;
  /** What is otherwise from so many seconds into it on. */
  readonly turns: { readonly after: number; readonly so: () => void };
}

/** What is to be done next: where, or null for right there, and what. */
interface Step {
  readonly by: Errand | null;
  readonly deed: Deed;
}

/** Whoever does a deed, where they stand, for how long they have been at it, and whether it has turned things yet. */
interface Doing {
  readonly id: string;
  readonly stands: Standing;
  readonly deed: Deed;
  readonly since: number;
  readonly hasTurned: boolean;
}

const smooth = (share: number): number => share * share * (3 - 2 * share);
const within = (value: number): number => Math.min(1, Math.max(0, value));
const goingTo = (at: Standing, goes: Gait): Errand => ({ ...at, doing: "stand", goes });
/** Where whoever takes something up, or sets it up, stands for that. */
const behind = (at: Standing): Standing => besideOf(at, { x: 0, out: -BEHIND_IT, turn: 0 });

/**
 * How the graves come by what marks them once all of them are filled in: whoever digs leaves the spade standing there,
 * fetches a marker from where they stand ready, carries it over and sets it up, one after another; then they go back for
 * the spade. Where there is nobody who digs, the graves are marked all the same.
 */
export class Gravestones {
  private readonly goings: Goings;
  private readonly gravedigger: () => string | null;
  private readonly paths: MarkerPaths;
  private unmarked: readonly Unmarked[] = [];
  /** What stands already, of what was to be set up when last told. */
  private readonly marked = new Set<number>();
  /** Where the spade was left, and the room it takes there; null while it is in hand. */
  private spade: { readonly left: Left; readonly room: Room } | null = null;
  /** What is out of the stock: borne, or being taken up or set up. */
  private borne: Unmarked | null = null;
  private step: Step | null = null;
  private doing: Doing | null = null;
  /** Whether whoever digs is at it: they have no hands for anything else until the spade is back in them. */
  private isAtIt = false;

  constructor(goings: Goings, gravedigger: () => string | null, paths: MarkerPaths) {
    this.goings = goings;
    this.gravedigger = gravedigger;
    this.paths = paths;
  }

  get isGoingOn(): boolean {
    return this.isAtIt;
  }

  /** Whether what marks a grave stands there by now, of those that were to be marked. */
  isMarked(grave: number): boolean {
    return this.marked.has(grave);
  }

  /** The kind of which none stands ready now, as it is on its way to a grave; null while one of each does. */
  get isOut(): Marker | null {
    return this.borne?.marker ?? null;
  }

  /** The room that the spade takes where it was left. */
  get rooms(): readonly Room[] {
    return this.spade ? [this.spade.room] : [];
  }

  /** Where somebody left what they hold; null for whoever has it in hand. */
  leftBy(id: string): Left | null {
    return this.spade && id === this.gravedigger() ? this.spade.left : null;
  }

  /** Has only these graves be marked from now on, in this order. */
  see(unmarked: readonly Unmarked[]): void {
    this.unmarked = unmarked;
    for (const grave of [...this.marked]) if (!unmarked.some((each) => each.grave === grave)) this.marked.delete(grave);
    const { borne } = this;
    if (borne && !unmarked.some(({ grave, marker }) => grave === borne.grave && marker === borne.marker)) this.drop();
  }

  /** Has all of it be over at once. */
  end(): void {
    this.isAtIt = false;
    this.spade =
      this.borne =
      this.step =
      this.doing =
        null;
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    const id = this.gravedigger();
    if (id === null) {
      this.end();
      for (const { grave, isFilled } of this.unmarked) if (isFilled) this.marked.add(grave);
      return;
    }
    // Made ready from the first on: nobody is to stop halfway and wait for it.
    const isReady = this.hasReady(id);
    if (this.doing) this.goOn(this.doing, seconds);
    if (this.doing) return;
    this.step ??= this.nextFor(id);
    if (this.step && isReady && this.goings.isInPlace(id)) this.begin(id, this.step.deed);
  }

  /** What is to be done next, whoever does it being sent there, or back to where they belong once there is nothing. */
  private nextFor(id: string): Step | null {
    const step = this.next();
    if (step?.by) this.goings.send(id, step.by);
    if (!step && this.isAtIt) this.goings.send(id, null);
    this.isAtIt = step !== null;
    return step;
  }

  /** Whoever bears something sets it up. Nothing more is fetched while anybody is still to be buried: that takes the spade. */
  private next(): Step | null {
    const { borne, spade } = this;
    if (borne) return { by: goingTo(behind(headOf(graveOf(borne.grave))), BEARINGS[borne.marker].gait), deed: this.settingUp(borne) };
    const due = this.unmarked.every(({ isFilled }) => isFilled) ? this.unmarked.find(({ grave }) => !this.marked.has(grave)) : undefined;
    if (due) return spade ? { by: goingTo(behind(this.paths.stock[due.marker]), EMPTY_HANDED), deed: this.takingUp(due) } : { by: null, deed: this.leavingSpade() };
    return spade && { by: goingTo(standingOf(spade.left), EMPTY_HANDED), deed: this.takingSpade() };
  }

  private hasReady(id: string): boolean {
    return this.unmarked.map(({ marker }) => {
      const { gait, sets } = BEARINGS[marker];
      return this.paths.hasReady(id, [LEAVES_SPADE.clip, gait.stands.clip, gait.walk, sets.clip], marker);
    }).every(Boolean);
  }

  private begin(id: string, deed: Deed): void {
    const stance = this.goings.stanceOf(id);
    if (!stance) return;
    const stands = standingOf(stance);
    this.step = null;
    this.doing = { id, stands, deed, since: 0, hasTurned: false };
    this.goings.lend(id, () => ({ ...stands, ...(this.doing ? deed.at(Math.min(this.doing.since, deed.takes)) : { pose: deed.ends }) }));
    this.goOn(this.doing, 0);
  }

  private goOn(doing: Doing, seconds: number): void {
    const { id, deed } = doing;
    const since = doing.since + seconds;
    const hasTurned = since >= deed.turns.after;
    if (hasTurned && !doing.hasTurned) deed.turns.so();
    this.doing = since < deed.takes ? { ...doing, since, hasTurned } : null;
    if (!this.doing) this.goings.giveBack(id, true);
  }

  /** What is borne is gone, and whoever bore it goes on with whatever is next. */
  private drop(): void {
    const { doing } = this;
    this.borne = this.step = this.doing = null;
    if (doing) this.goings.giveBack(doing.id, true);
  }

  private leavingSpade(): Deed {
    const { clip, takes, stands } = LEAVES_SPADE;
    const so = () => {
      if (!this.doing) return;
      const left = { ...this.doing.stands, clip, at: stands / takes };
      this.spade = { left, room: this.paths.roomLeft(this.doing.id, left) };
    };
    return { takes, at: (seconds) => ({ pose: { ...POSES.stand, clip, at: seconds / takes } }), ends: EMPTY_HANDED.stands, turns: { after: stands, so } };
  }

  private takingSpade(): Deed {
    const { clip, takes, stands } = LEAVES_SPADE;
    const so = () => {
      this.spade = null;
    };
    return { takes, at: (seconds) => ({ pose: { ...POSES.stand, clip, at: 1 - seconds / takes } }), ends: POSES.stand, turns: { after: takes - stands, so } };
  }

  private takingUp(due: Unmarked): Deed {
    const { gait, sets } = BEARINGS[due.marker];
    const [takes, stands] = [sets.takes / TAKES_UP, this.paths.stock[due.marker]];
    const so = () => {
      this.borne = due;
    };
    return { takes, at: (seconds) => settingUpAt(sets, due.marker, stands, sets.takes - seconds * TAKES_UP), ends: gait.stands, turns: { after: 0, so } };
  }

  private settingUp({ grave, marker }: Unmarked): Deed {
    const { sets } = BEARINGS[marker];
    const stands = headOf(graveOf(grave));
    const so = () => {
      this.borne = null;
      this.marked.add(grave);
    };
    return { takes: sets.takes, at: (seconds) => settingUpAt(sets, marker, stands, seconds), ends: EMPTY_HANDED.stands, turns: { after: sets.takes, so } };
  }
}

const standingOf = ({ x, z, turn }: Standing): Standing => ({ x, z, turn });

/** How somebody is so many seconds into setting something up there: it goes from their hands to its place. */
function settingUpAt({ clip, takes, rests: [from, to] }: Setting, marker: Marker, there: Standing, seconds: number): Omit<Stance, keyof Standing> {
  return { pose: { ...EMPTY_HANDED.stands, clip, bears: marker, at: seconds / takes }, setUp: { ...there, share: smooth(within((seconds - from) / (to - from))) } };
}
