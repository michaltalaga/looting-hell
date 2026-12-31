import type { FindModel } from "../../../application/view/findModel";
import type { SettingStore } from "../../../domain/ports/settingStore";
import { fractionOf } from "../../battle/fraction";

/** Something that lies about, by its id, and in which place. */
interface Lying {
  readonly id: string;
  readonly place: number;
}

/** What a stray has brought so far, by id, the last thing at the end, and what of it still lies about, in the same order. */
export interface Brought {
  readonly ids: readonly string[];
  readonly lying: readonly Lying[];
  /** After which battle he fetched something last, by its id; null for before the first one, and nothing where he never has. */
  readonly after?: string | null;
}

/** Where that is kept; null of a stray that has brought nothing yet, as far as is known. */
export interface HoardMemory {
  brought: Brought | null;
}

/** So many are remembered, so that others come before them. */
const REMEMBERED = 40;

/** Something that lies by the den, and which place it has there. */
export interface LyingFind {
  readonly find: FindModel;
  readonly place: number;
}

/** What to choose from: all that he may have brought at some time, and how many places there are by his den. */
interface ToBeHad {
  readonly finds: readonly FindModel[];
  /** What he can steal each of them from now, by its id; null for what he isn't after or can't get at. */
  readonly sourceOf: (find: FindModel) => string | null;
  readonly places: number;
  /** The battle fought last, by its id; null before the first one. */
  readonly battle: string | null;
  /** Whether he has what he went for in his mouth already. */
  readonly isBringing: boolean;
}

/**
 * What the camp's stray has dragged to his den, and what he goes for next: one thing from one battle to the next, however
 * long he is watched, and another once an admin has him go for it. It lies where he put it, after he has stopped going for
 * such things too: only the oldest of it goes, and only when he is after something new that has no other place. As he begins
 * something lies there already, or nobody would see more than he can fetch while they watch.
 */
export class Hoard {
  private readonly memory: HoardMemory;
  /** What is left to chance: a number from 0 to 1. */
  private readonly chance: number;
  private finds: ReadonlyMap<string, FindModel> | null = null;
  /** All that he could get at some time since the player came in, by its id, and what each was to be had from then. */
  private readonly sources = new Map<string, string>();
  private goal: FindModel | null = null;
  private battle: string | null = null;
  /** Whether an admin has switched on something that he hasn't fetched since. */
  private isSent = false;

  constructor(memory: HoardMemory, chance: number) {
    this.memory = memory;
    this.chance = chance;
  }

  /** What he goes for next, or has in his mouth; null for nothing. */
  get next(): FindModel | null {
    return this.goal;
  }

  /** Which place by his den that is for. */
  get nextPlace(): number {
    const taken = new Set(this.brought.lying.map(({ place }) => place));
    let place = 0;
    while (taken.has(place)) place += 1;
    return place;
  }

  /** What lies by his den now, the oldest first. */
  get lying(): readonly LyingFind[] {
    return this.brought.lying.flatMap(({ id, place }) => {
      const find = this.finds?.get(id);
      return find ? [{ find, place }] : [];
    });
  }

  /** From now on this is to be had. He stays at what he is bound for, unless that is gone, or there is something elsewhere that he has never seen here before, or was only now sent for. */
  settle({ finds, sourceOf, places, battle, isBringing }: ToBeHad): void {
    const before = this.finds;
    const isComingIn = before === null;
    this.finds = new Map(finds.map((find) => [find.id, find]));
    this.battle = battle;
    this.forget(({ id, place }) => !this.finds?.has(id) || place >= places);
    const near = finds.filter((find) => sourceOf(find) !== null);
    const sentFor = this.notThere(near).filter(({ id }) => before?.get(id)?.isWanted === false);
    const fresh = isComingIn ? [] : this.notThere(near).filter((find) => sentFor.includes(find) || !this.sources.has(find.id));
    for (const find of near) this.sources.set(find.id, sourceOf(find) as string);
    this.isSent ||= sentFor.length > 0;
    const goesOut = this.isSent || this.brought.after !== battle;
    // While the player looks on nothing vanishes, but for an admin who has just switched on what he is to fetch.
    if (goesOut && this.notThere(isComingIn ? near : sentFor).length > 0) this.makeRoom(places);
    if (isComingIn && this.brought.lying.length === 0) this.add(this.choose(near));
    const goal = this.goal && this.finds.get(this.goal.id);
    const isStill = goal && (isBringing || (near.includes(goal) && !fresh.some((find) => this.isFromElsewhere(find, goal))));
    if (!goesOut || this.brought.lying.length >= places) this.goal = null;
    else this.goal = isStill ? goal : this.choose(fresh.length > 0 ? fresh : near);
  }

  /** He has laid down what he went for. */
  lay(): void {
    this.add(this.goal);
    this.memory.brought = { ...this.brought, after: this.battle };
    this.goal = null;
    this.isSent = false;
  }

  private get brought(): Brought {
    return this.memory.brought ?? { ids: [], lying: [] };
  }

  /** What of all that lies there is gone from now on. */
  private forget(isGone: (thing: Lying) => boolean): void {
    const { lying } = this.brought;
    if (lying.some(isGone)) this.memory.brought = { ...this.brought, lying: lying.filter((thing) => !isGone(thing)) };
  }

  /** Has a place free for the next thing: where there is none, the oldest is eaten, buried or had back by whose it was. */
  private makeRoom(places: number): void {
    const { lying } = this.brought;
    const oldest = lying.slice(0, Math.max(0, lying.length + 1 - places));
    this.forget((thing) => oldest.includes(thing));
  }

  private add(find: FindModel | null): void {
    if (!find) return;
    const { ids, lying } = this.brought;
    this.memory.brought = { ...this.brought, ids: [...ids.filter((id) => id !== find.id), find.id].slice(-REMEMBERED), lying: [...lying, { id: find.id, place: this.nextPlace }] };
  }

  /** One of these that he hasn't there: what he never brought before anything else, then what he brought longest ago, and from elsewhere than the last time if he can. */
  private choose(near: readonly FindModel[]): FindModel | null {
    const { ids } = this.brought;
    const free = this.notThere(near);
    const last = this.finds?.get(ids.at(-1) ?? "");
    const elsewhere = free.filter((find) => !last || this.isFromElsewhere(find, last));
    const among = elsewhere.length > 0 ? elsewhere : free;
    const never = among.filter(({ id }) => !ids.includes(id));
    if (never.length === 0) return among.toSorted((one, other) => ids.indexOf(one.id) - ids.indexOf(other.id))[0] ?? null;
    return never[Math.floor(((this.chance + fractionOf(`find ${ids.length}`)) % 1) * never.length)] ?? null;
  }

  /** Those of these that don't lie by his den already. */
  private notThere(finds: readonly FindModel[]): readonly FindModel[] {
    const lying = new Set(this.brought.lying.map(({ id }) => id));
    return finds.filter(({ id }) => !lying.has(id));
  }

  private isFromElsewhere(one: FindModel, other: FindModel): boolean {
    return this.sources.get(one.id) !== this.sources.get(other.id);
  }
}

/** Keeps what a stray has brought among settings, one for each game, so that it still lies there whenever the player comes back. */
export class KeptHoard implements HoardMemory {
  private readonly settings: SettingStore;
  private readonly key: string;
  /** Also here, for a browser that refuses to keep anything. */
  private now: Brought | null;

  constructor(settings: SettingStore, gameId: string) {
    this.settings = settings;
    this.key = `stray.${gameId}`;
    this.now = readBrought(settings.read(this.key));
  }

  get brought(): Brought | null {
    return this.now;
  }

  set brought(brought: Brought | null) {
    this.now = brought;
    this.settings.write(this.key, brought ? JSON.stringify(brought) : "");
  }
}

/** Null for nothing written, and for what makes no sense. */
function readBrought(text: string | null): Brought | null {
  if (!text) return null;
  try {
    const { ids, lying, after } = (JSON.parse(text) as Partial<Brought> | null) ?? {};
    return Array.isArray(ids) && Array.isArray(lying) ? { ids, lying, ...(after !== undefined && { after }) } : null;
  } catch {
    return null;
  }
}
