import { fractionOf } from "../../battle/fraction";
import type { Arrangement, Placement } from "../road/arrangeBand";
import type { Stop } from "../road/gathering";
import { SAME_PLACE } from "./goings";
import type { Goings } from "./goings";
import { apart } from "./wayRound";

/** How long somebody stays at one place before they go on to the next, in seconds: never twice as long, and nobody as long as another. */
const STAYS = { least: 14, most: 34 } as const;
/** So many are on their way from one place to another at once, at most: a camp where everybody walks about is an ants' nest. */
const ON_THEIR_WAY = 3;

/** Somebody with more than one place to see to. */
interface Rounder {
  /** Their places in turn: where they begin, and where they go from there. */
  readonly stops: readonly Stop[];
  /** How many places they have gone on to so far, and how long they stay at this one yet, in seconds. */
  readonly gone: number;
  readonly stays: number;
}

/**
 * Those in the camp who see to more than one thing: each stays a while at a place, doing what is done there, then walks to
 * the next, and after the last begins anew. Whoever is called elsewhere, such as to a funeral, goes on with it only once they are back.
 */
export class Rounds {
  private readonly goings: Pick<Goings, "moveOn" | "isInPlace" | "isCalledAway">;
  /** At which of their places each of them is, by their ids; remembered elsewhere, for a camp drawn anew. */
  private readonly at: Map<string, number>;
  /** What is left to chance, such as how long everybody stays: a number from 0 to 1. */
  private readonly chance: number;
  /** Whether somebody has something more pressing before them, such as a funeral: they stay at the first of their places until it is over. */
  private readonly isKept: (id: string) => boolean;
  private rounders: ReadonlyMap<string, Rounder> = new Map();

  constructor(goings: Rounds["goings"], at: Map<string, number>, chance: number, isKept: Rounds["isKept"] = () => false) {
    this.goings = goings;
    this.at = at;
    this.chance = chance;
    this.isKept = isKept;
  }

  /** Takes note of who goes round where from now on, and says where everybody is to be meanwhile: whoever is at one of their places already stays there. */
  settle({ fighters, villagers, beds }: Arrangement): Arrangement {
    const before = this.rounders;
    this.rounders = new Map([...fighters, ...villagers].flatMap(({ id, round = [], ...first }) => (round.length > 0 ? [[id, this.rounderOf(id, [first, ...round], before.get(id))]] : [])));
    for (const id of this.at.keys()) if (!this.rounders.has(id)) this.at.delete(id);
    const whereTheyAre = (people: readonly Placement[]) => people.map((person) => ({ ...person, ...this.stopOf(person.id) }));
    return { fighters: whereTheyAre(fighters), villagers: whereTheyAre(villagers), beds };
  }

  /** Lets so many seconds pass. Whoever is spoken to, by their id, stays where they are. */
  pass(seconds: number, spokenTo: string | null): void {
    const [kept, free] = [[...this.rounders].filter(([id]) => this.isKept(id)), [...this.rounders].filter(([id]) => !this.isKept(id))];
    for (const [id] of kept) if (this.at.get(id) !== 0) this.moveTo(id, 0);
    const about = free.filter(([id]) => !this.goings.isCalledAway(id));
    const there = about.filter(([id]) => this.goings.isInPlace(id));
    let walking = about.length - there.length;
    for (const [id, rounder] of there) {
      if (id === spokenTo) continue;
      const stays = rounder.stays - seconds;
      if (stays > 0 || walking >= ON_THEIR_WAY) {
        this.set(id, { ...rounder, stays });
        continue;
      }
      this.moveTo(id, ((this.at.get(id) ?? 0) + 1) % rounder.stops.length);
      walking += 1;
    }
  }

  private moveTo(id: string, stop: number): void {
    const rounder = this.rounders.get(id) as Rounder;
    const gone = rounder.gone + 1;
    this.at.set(id, stop);
    this.set(id, { ...rounder, gone, stays: this.stayOf(id, gone) });
    this.goings.moveOn(id, rounder.stops[stop] as Stop);
  }

  private rounderOf(id: string, stops: readonly Stop[], before: Rounder | undefined): Rounder {
    const at = this.at.get(id) ?? 0;
    const was = before?.stops[at];
    // Their places may be others now, such as when somebody else is hurt.
    const isSame = (stop: Stop | undefined) => stop !== undefined && stop.doing === was?.doing && apart(stop, was) < SAME_PLACE;
    const now = !was || isSame(stops[at]) ? at : stops.findIndex(isSame);
    this.at.set(id, stops[now] ? now : 0);
    return { stops, gone: before?.gone ?? 0, stays: before?.stays ?? this.stayOf(id, 0) * fractionOf(id) };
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
