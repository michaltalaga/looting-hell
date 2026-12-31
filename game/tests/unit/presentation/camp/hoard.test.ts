import { describe, expect, it } from "vitest";
import type { FindModel } from "../../../../src/application/view/findModel";
import type { SettingStore } from "../../../../src/domain/ports/settingStore";
import { Hoard, KeptHoard } from "../../../../src/presentation/camp/road/hoard";

const PLACES = 5;
const find = (id: string): FindModel => ({ id, kind: id, name: id, story: "", opens: "", whose: null, isWanted: true });
const [HORN, HAND, BOOT, GOOSE] = ["horn", "hand", "boot", "goose"].map(find) as [FindModel, FindModel, FindModel, FindModel];
/** What each is stolen from; anything else is from Hell, as the horn is. */
const SOURCES: Readonly<Record<string, string>> = { boot: "grave", goose: "table" };
const sourceOf = ({ id }: FindModel) => SOURCES[id] ?? "hell";

/** Settings as a browser keeps them. */
function settings(): SettingStore {
  const kept = new Map<string, string>();
  return { read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) };
}

/** A stray in a camp that the player comes into. */
function stray(store = settings(), chance = 0) {
  const hoard = new Hoard(new KeptHoard(store, "game"), chance);
  const settle = (finds: readonly FindModel[], { near = finds, isBringing = false }: { readonly near?: readonly FindModel[]; readonly isBringing?: boolean } = {}) => {
    hoard.settle({ finds, sourceOf: (one) => (near.includes(one) ? sourceOf(one) : null), places: PLACES, isBringing });
    return hoard;
  };
  return { hoard, settle, lying: () => hoard.lying.map(({ find: { id } }) => id) };
}

/** A stray whose player comes in and watches until he goes for nothing more. */
function comesIn(store: SettingStore, finds: readonly FindModel[]) {
  const { hoard, settle, lying } = stray(store);
  for (settle(finds); hoard.next; settle(finds)) hoard.lay();
  return { hoard, settle, lying };
}

describe("what a stray has dragged to its den", () => {
  it("is something already as the player comes in, and it goes for something else", () => {
    const { settle, lying } = stray();
    const { next } = settle([HORN, BOOT, GOOSE]);
    expect(lying()).toHaveLength(1);
    expect(next).not.toBeNull();
    expect(lying()).not.toContain(next!.id);
  });

  it("is nothing where there is nothing to be had, nor does it go for anything", () => {
    const { settle, lying } = stray();
    expect(settle([]).next).toBeNull();
    expect(lying()).toEqual([]);
  });

  it("grows by what it lays down, each thing in a place of its own, until there is no place left", () => {
    const all = Array.from({ length: PLACES + 2 }, (_, index) => find(`f${index}`));
    const { hoard, settle } = stray();
    for (settle(all); hoard.next; settle(all)) hoard.lay();
    expect(hoard.lying.map(({ place }) => place)).toEqual([...Array(PLACES).keys()]);
    expect(new Set(hoard.lying.map(({ find: { id } }) => id)).size).toBe(PLACES);
  });

  it("never has the same thing twice, but brings it again once it is gone", () => {
    const store = settings();
    const all = Array.from({ length: PLACES + 1 }, (_, index) => find(`f${index}`));
    const seen: string[] = [];
    for (let visit = 0; visit < all.length * 2; visit += 1) {
      const { lying } = comesIn(store, all);
      expect(new Set(lying()).size).toBe(PLACES);
      seen.push(lying().at(-1)!);
    }
    for (const { id } of all) expect(seen.filter((one) => one === id)).toHaveLength(2);
  });

  it("is all still there when the player comes back, each thing in its place, whether or not he is after more of it", () => {
    const store = settings();
    const first = stray(store);
    first.settle([HORN, HAND, BOOT, GOOSE]);
    first.hoard.lay();
    const there = first.hoard.lying;
    for (const isWanted of [true, false, true]) {
      const again = stray(store);
      again.settle([HORN, HAND, BOOT, GOOSE].map((one) => ({ ...one, isWanted })), { near: isWanted ? undefined : [] });
      expect(again.hoard.lying.map(({ find: { id }, place }) => [id, place])).toEqual(there.map(({ find: { id }, place }) => [id, place]));
      expect(again.hoard.next !== null).toBe(isWanted);
    }
  });

  it("loses only the oldest thing, and only where he has no other place for something new, which then lies there", () => {
    const store = settings();
    const all = Array.from({ length: 12 }, (_, index) => find(`f${index}`));
    const before = comesIn(store, all).hoard.lying;
    expect(before).toHaveLength(PLACES);
    const idle = stray(store);
    idle.settle(all, { near: [] });
    expect(idle.hoard.lying, "he is after nothing").toEqual(before);
    const sated = stray(store);
    sated.settle(all, { near: before.map((one) => one.find) });
    expect(sated.hoard.lying, "all that he is after lies there already").toEqual(before);
    const after = comesIn(store, all).hoard.lying;
    expect(after.slice(0, -1)).toEqual(before.slice(1));
    expect(after.at(-1)?.place).toBe(before[0]?.place);
    expect(before.map((one) => one.find)).not.toContain(after.at(-1)?.find);
  });

  it("is gone with whose it was, as somebody who isn't dead after all", () => {
    const store = settings();
    comesIn(store, [HORN, BOOT]);
    const { hoard, settle } = stray(store);
    settle([HORN, BOOT], { near: [] });
    const [, second] = hoard.lying;
    settle([second!.find], { near: [] });
    expect(hoard.lying).toEqual([second]);
  });

  it("belongs to one game", () => {
    const store = settings();
    stray(store).settle([HORN]);
    expect(new KeptHoard(store, "another").brought).toBeNull();
  });

  it("is forgotten where what was kept makes no sense", () => {
    const store = settings();
    for (const kept of ["", "nonsense", "null", "{}", `{"ids":3,"lying":[]}`, `{"ids":["horn"],"lying":1}`]) {
      store.write("stray.game", kept);
      expect(new KeptHoard(store, "game").brought, kept).toBeNull();
    }
  });
});

describe("what a stray goes for", () => {
  it("stays the same however often the camp is drawn anew", () => {
    const { settle } = stray();
    const goal = settle([HORN, BOOT, GOOSE]).next;
    expect(settle([HORN, BOOT, GOOSE]).next).toEqual(goal);
  });

  it("is only what it can get at now", () => {
    const { settle } = stray();
    expect(settle([HORN, BOOT, GOOSE], { near: [GOOSE] }).next).toBeNull();
    expect(settle([HORN, BOOT, GOOSE], { near: [GOOSE, HORN] }).next?.id).toBe("horn");
  });

  it("is dropped once it can't get at it any more, unless it has it in its mouth", () => {
    for (const isBringing of [false, true]) {
      const { settle } = stray();
      const goal = settle([HORN, BOOT, GOOSE]).next!;
      const others = [HORN, BOOT, GOOSE].filter(({ id }) => id !== goal.id);
      expect(settle([HORN, BOOT, GOOSE], { near: others, isBringing }).next?.id === goal.id).toBe(isBringing);
    }
  });

  it("is what an admin has just switched on, rather than what it was about to fetch", () => {
    const { hoard, settle } = stray();
    settle([HORN, HAND]);
    expect(hoard.next).not.toBeNull();
    expect(settle([HORN, HAND, GOOSE]).next?.id).toBe("goose");
  });

  it("is that even where all places are taken, as the oldest thing makes room for it alone", () => {
    const all = Array.from({ length: PLACES }, (_, index) => find(`f${index}`));
    const { hoard, settle } = comesIn(settings(), all);
    expect(hoard.next).toBeNull();
    const [oldest, ...others] = hoard.lying;
    settle([...all, GOOSE], { near: [...all, GOOSE] });
    expect(hoard.lying, "nothing vanishes for what has only come within his reach").toHaveLength(PLACES);
    settle([...all, { ...GOOSE, isWanted: false }], { near: all });
    settle([...all, GOOSE]);
    expect(hoard.next?.id).toBe("goose");
    expect(hoard.nextPlace).toBe(oldest?.place);
    expect(hoard.lying).toEqual(others);
  });

  it("is what has only just come within its reach, such as at a building that now stands, but for the first time alone", () => {
    const { settle } = stray();
    settle([HORN, HAND, BOOT, GOOSE], { near: [HORN, HAND] });
    expect(settle([HORN, HAND, BOOT, GOOSE], { near: [HORN, HAND, GOOSE] }).next?.id).toBe("goose");
    expect(settle([HORN, HAND, BOOT, GOOSE], { near: [HORN, HAND, BOOT, GOOSE] }).next?.id).toBe("boot");
    settle([HORN, HAND, BOOT, GOOSE], { near: [HORN, HAND, BOOT] });
    expect(settle([HORN, HAND, BOOT, GOOSE], { near: [HORN, HAND, BOOT, GOOSE] }).next?.id).toBe("boot");
  });

  it("is from elsewhere than the last thing, where it can be", () => {
    const { hoard, settle } = stray();
    settle([HORN, HAND, BOOT, GOOSE]);
    const from = hoard.lying.map((one) => sourceOf(one.find));
    while (hoard.next && from.length < 3) {
      from.push(sourceOf(hoard.next));
      hoard.lay();
      settle([HORN, HAND, BOOT, GOOSE]);
    }
    for (const [index, source] of from.slice(1).entries()) expect(source).not.toBe(from[index]);
  });

  it("comes of chance", () => {
    const all = Array.from({ length: 8 }, (_, index) => find(`f${index}`));
    const goals = [0, 0.2, 0.4, 0.6, 0.8].map((chance) => stray(settings(), chance).settle(all).next?.id);
    expect(new Set(goals).size).toBeGreaterThan(2);
  });
});
