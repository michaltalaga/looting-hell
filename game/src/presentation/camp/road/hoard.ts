import type { FindModel } from "../../../application/view/findModel";
import type { SettingStore } from "../../../domain/ports/settingStore";
import { fractionOf } from "../../battle/fraction";

/** What a stray has brought so far, by id, the last thing at the end, and how many of those still lie about. */
export interface Brought {
  readonly ids: readonly string[];
  readonly lying: number;
}

/** Where that is kept; null of a stray that has brought nothing yet, as far as is known. */
export interface HoardMemory {
  brought: Brought | null;
}

/** So many things at most lie about when the player comes in: the rest is eaten, buried or had back by whose it was. */
const LEFT_LYING = 3;
/** So many are remembered, so that others come before them. */
const REMEMBERED = 40;

/** Something that lies by the den, and which place it has there: that of how manieth it is. */
export interface LyingFind {
  readonly find: FindModel;
  readonly place: number;
}

/** What to choose from: all there is to be had, and how many places there are by his den. */
interface ToBeHad {
  readonly finds: readonly FindModel[];
  /** What he can steal each of them from now, by its id; null for what he can't get at. */
  readonly sourceOf: (find: FindModel) => string | null;
  readonly places: number;
  /** Whether he has what he went for in his mouth already. */
  readonly isBringing: boolean;
}

/**
 * What the camp's stray has dragged to his den, and what he goes for next. Something of it lies there each time the player
 * comes in, one thing more than when they left, and while they are there nothing of it comes or goes but what he brings.
 */
export class Hoard {
  private readonly memory: HoardMemory;
  /** What is left to chance: a number from 0 to 1. */
  private readonly chance: number;
  private finds: ReadonlyMap<string, FindModel> | null = null;
  /** All that he could get at some time since the player came in, by its id, and what each was to be had from then. */
  private readonly sources = new Map<string, string>();
  private goal: FindModel | null = null;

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
    return this.brought.lying;
  }

  /** What lies by his den now. */
  get lying(): readonly LyingFind[] {
    return this.lyingIds.flatMap((id, place) => {
      const find = this.finds?.get(id);
      return find ? [{ find, place }] : [];
    });
  }

  /** From now on this is to be had. He stays at what he is bound for, unless that is gone, or there is something elsewhere that he has never seen here before. */
  settle({ finds, sourceOf, places, isBringing }: ToBeHad): void {
    const isComingIn = this.finds === null;
    this.finds = new Map(finds.map((find) => [find.id, find]));
    const near = finds.filter((find) => sourceOf(find) !== null);
    const unseen = isComingIn ? [] : near.filter(({ id }) => !this.sources.has(id));
    for (const find of near) this.sources.set(find.id, sourceOf(find) as string);
    if (isComingIn) this.comeIn(near);
    const goal = this.goal && this.finds.get(this.goal.id);
    const isStill = goal && (isBringing || (near.includes(goal) && !unseen.some((find) => this.isFromElsewhere(find, goal))));
    if (this.brought.lying >= places) this.goal = null;
    else this.goal = isStill ? goal : this.choose(unseen.length > 0 ? unseen : near);
  }

  /** He has laid down what he went for. */
  lay(): void {
    if (!this.goal) return;
    this.add(this.goal);
    this.goal = null;
  }

  private get brought(): Brought {
    return this.memory.brought ?? { ids: [], lying: 0 };
  }

  private get lyingIds(): readonly string[] {
    const { ids, lying } = this.brought;
    return ids.slice(ids.length - lying);
  }

  /** The player comes in: some of what lay there is gone, and something is there that he brought meanwhile. */
  private comeIn(near: readonly FindModel[]): void {
    const { ids } = this.brought;
    const left = this.lyingIds.filter((id) => this.finds?.has(id)).slice(1 - LEFT_LYING);
    this.memory.brought = { ids: [...ids.filter((id) => !left.includes(id)), ...left], lying: left.length };
    const meanwhile = this.choose(near);
    if (meanwhile) this.add(meanwhile);
  }

  private add({ id }: FindModel): void {
    const { ids, lying } = this.brought;
    this.memory.brought = { ids: [...ids.filter((other) => other !== id), id].slice(-REMEMBERED), lying: lying + 1 };
  }

  /** One of these that he hasn't there: what he never brought before anything else, then what he brought longest ago, and from elsewhere than the last time if he can. */
  private choose(near: readonly FindModel[]): FindModel | null {
    const { ids } = this.brought;
    const lying = new Set(this.lyingIds);
    const free = near.filter(({ id }) => !lying.has(id));
    const last = this.finds?.get(ids.at(-1) ?? "");
    const elsewhere = free.filter((find) => !last || this.isFromElsewhere(find, last));
    const among = elsewhere.length > 0 ? elsewhere : free;
    const never = among.filter(({ id }) => !ids.includes(id));
    if (never.length === 0) return among.toSorted((one, other) => ids.indexOf(one.id) - ids.indexOf(other.id))[0] ?? null;
    return never[Math.floor(((this.chance + fractionOf(`find ${ids.length}`)) % 1) * never.length)] ?? null;
  }

  private isFromElsewhere(one: FindModel, other: FindModel): boolean {
    return this.sources.get(one.id) !== this.sources.get(other.id);
  }
}

/** Keeps what a stray has brought among settings, one for each game, so that a page loaded anew still knows it. */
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

/** Null for nothing written, and for what an older version of the game wrote otherwise. */
function readBrought(text: string | null): Brought | null {
  if (!text) return null;
  try {
    const { ids, lying } = (JSON.parse(text) as Partial<Brought> | null) ?? {};
    return Array.isArray(ids) && typeof lying === "number" ? { ids, lying } : null;
  } catch {
    return null;
  }
}
