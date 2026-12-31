import { fractionOf } from "../../battle/fraction";
import type { Arrangement, Placement } from "../road/arrangeBand";
import type { Doing, Stop } from "../road/gathering";
import type { Errand } from "./going/goer";
import type { Goings } from "./goings";
import { isSamePlace } from "./samePlace";

/** How long somebody stays at one place before they go on to the next, in seconds: never twice as long, and nobody as long as another. */
const STAYS = { least: 14, most: 34 } as const;
/** So many are on their way from one place to another at once, at most: a camp where everybody walks about is an ants' nest. */
const ON_THEIR_WAY = 3;
/** Asked to show everything they do, they do each thing for so long before they go on, in seconds. */
const SHOWN_FOR = 10;

/** Somebody with more than one place to see to. */
interface Rounder {
  /** Their places in turn: where they begin, and where they go from there; last those where they only go when asked to. */
  readonly stops: readonly Stop[];
  /** So many of those they go round by themselves. */
  readonly round: number;
  /** How many places they have gone on to so far, and how long they stay at this one yet, in seconds. */
  readonly gone: number;
  readonly stays: number;
  /** Which of their places they have been asked to go on to at once, one after another. */
  readonly asked: readonly number[];
}

/**
 * Those in the camp who see to more than one thing: each stays a while at a place, doing what is done there, then walks to
 * the next, and after the last begins anew. Whoever is called elsewhere, such as to a funeral, goes on with it only once they are back,
 * and nobody sets off for their next place while others wait who have something to do. A place that somebody has been sent to stand
 * by, or where a stretcher stands or is to wait, is passed over, and whoever has no other stays where they are.
 */
export class Rounds {
  private readonly goings: Pick<Goings, "moveOn" | "isInPlace" | "isCalledAway" | "isAnybodyCalled" | "isRoomToCome">;
  /** At which of their places each of them is, by their ids; remembered elsewhere, for a camp drawn anew. */
  private readonly at: Map<string, number>;
  /** What is left to chance, such as how long everybody stays: a number from 0 to 1. */
  private readonly chance: number;
  /** Whether somebody has something more pressing before them, such as a funeral: they stay at the first of their places until it is over. */
  private readonly isKept: (id: string) => boolean;
  /** Whether the band is about to come home: looking for anybody else's way, or making their moves ready, would keep it waiting. */
  private readonly isBandExpected: () => boolean;
  private rounders: ReadonlyMap<string, Rounder> = new Map();

  constructor(goings: Rounds["goings"], at: Map<string, number>, chance: number, isKept: Rounds["isKept"] = () => false, isBandExpected: Rounds["isBandExpected"] = () => false) {
    this.goings = goings;
    this.at = at;
    this.chance = chance;
    this.isKept = isKept;
    this.isBandExpected = isBandExpected;
  }

  /** Takes note of who goes round where from now on, and says where everybody is to be meanwhile: whoever is at one of their places already stays there. */
  settle({ fighters, villagers, beds }: Arrangement): Arrangement {
    const before = this.rounders;
    this.rounders = new Map([...fighters, ...villagers].flatMap(({ id, round = [], whenAsked = [], ...first }) => (round.length + whenAsked.length > 0 ? [[id, this.rounderOf(id, [first, ...round], whenAsked, before.get(id))]] : [])));
    for (const id of this.at.keys()) if (!this.rounders.has(id)) this.at.delete(id);
    const whereTheyAre = (people: readonly Placement[]) => people.map((person) => ({ ...person, ...this.stopOf(person.id) }));
    return { fighters: whereTheyAre(fighters), villagers: whereTheyAre(villagers), beds };
  }

  /** What somebody does at their places, each thing once. */
  thingsToDo(id: string): readonly Doing[] {
    return [...new Set(this.rounders.get(id)?.stops.map(({ doing }) => doing))];
  }

  /** Has somebody go and do one of those things at once, at the next place for it, or all of them one after another, even while they are spoken to. Says whether they are free to. */
  ask(id: string, what: Doing | "everything"): boolean {
    const rounder = this.rounders.get(id);
    if (!rounder || this.isKept(id) || this.goings.isCalledAway(id)) return false;
    const { stops } = rounder;
    const fromHere = stops.map((_, index) => ((this.at.get(id) ?? 0) + 1 + index) % stops.length);
    const [first, ...asked] = what === "everything" ? fromHere : fromHere.filter((stop) => stops[stop]?.doing === what).slice(0, 1);
    if (first === undefined) return false;
    this.set(id, { ...rounder, asked });
    this.moveTo(id, first);
    return true;
  }

  /** Lets so many seconds pass. Whoever is spoken to, by their id, stays where they are unless they were asked to go on. */
  pass(seconds: number, spokenTo: string | null): void {
    const [kept, free] = [[...this.rounders].filter(([id]) => this.isKept(id)), [...this.rounders].filter(([id]) => !this.isKept(id))];
    for (const [id, rounder] of kept) {
      if (rounder.asked.length > 0) this.set(id, { ...rounder, asked: [] });
      if (this.at.get(id) !== 0) this.moveTo(id, 0);
    }
    const about = free.filter(([id]) => !this.goings.isCalledAway(id));
    const there = about.filter(([id]) => this.goings.isInPlace(id));
    const areOthersFirst = this.goings.isAnybodyCalled || this.isBandExpected();
    let walking = about.length - there.length;
    for (const [id, rounder] of there) {
      const [next, ...asked] = rounder.asked;
      if (id === spokenTo && next === undefined) continue;
      const stays = rounder.stays - seconds;
      if (stays > 0 || ((areOthersFirst || walking >= ON_THEIR_WAY) && next === undefined)) {
        this.set(id, { ...rounder, stays });
        continue;
      }
      if (next !== undefined) this.set(id, { ...rounder, asked });
      const to = next ?? this.nextOf(id, rounder);
      if (to === undefined) continue;
      this.moveTo(id, to, next === undefined ? { atLeisure: true } : {});
      walking += 1;
    }
  }

  /** The next of their places that they can come to without brushing against anybody or anything; undefined where there is none but the one they are at. */
  private nextOf(id: string, { stops, round }: Rounder): number | undefined {
    const at = this.at.get(id) ?? 0;
    const next = at + 1 < round ? at + 1 : 0;
    const inTurn = Array.from({ length: round }, (_, index) => (next + index) % round);
    return inTurn.find((stop) => stop !== at && this.goings.isRoomToCome(id, stops[stop] as Stop));
  }

  private moveTo(id: string, stop: number, how: Pick<Errand, "atLeisure"> = {}): void {
    const rounder = this.rounders.get(id) as Rounder;
    const gone = rounder.gone + 1;
    this.at.set(id, stop);
    this.set(id, { ...rounder, gone, stays: rounder.asked.length > 0 ? SHOWN_FOR : this.stayOf(id, gone) });
    this.goings.moveOn(id, { ...(rounder.stops[stop] as Stop), ...how });
  }

  private rounderOf(id: string, goesRound: readonly Stop[], whenAsked: readonly Stop[], before: Rounder | undefined): Rounder {
    const stops = [...goesRound, ...whenAsked];
    const at = this.at.get(id) ?? 0;
    const was = before?.stops[at];
    // Their places may be others now, such as when somebody else is hurt.
    const isSame = (stop: Stop | undefined) => stop !== undefined && stop.doing === was?.doing && isSamePlace(stop, was);
    const now = !was || isSame(stops[at]) ? at : stops.findIndex(isSame);
    this.at.set(id, stops[now] ? now : 0);
    return { stops, round: goesRound.length, gone: before?.gone ?? 0, stays: before?.stays ?? this.stayOf(id, 0) * fractionOf(id), asked: before?.asked.filter((stop) => stop < stops.length) ?? [] };
  }

  private stopOf(id: string): Stop | undefined {
    return this.rounders.get(id)?.stops[this.at.get(id) ?? 0];
  }

  private stayOf(id: string, gone: number): number {
    const share = (this.chance + fractionOf(`${id} ${gone}`)) % 1;
    return STAYS.least + (STAYS.most - STAYS.least) * share;
  }

  private set(id: string, rounder: Rounder): void {
    this.rounders = new Map([...this.rounders, [id, rounder]]);
  }
}
