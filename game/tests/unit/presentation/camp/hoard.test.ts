import { describe, expect, it } from "vitest";
import type { FindModel } from "../../../../src/application/view/findModel";
import type { SettingStore } from "../../../../src/domain/ports/settingStore";
import { Hoard, KeptHoard } from "../../../../src/presentation/camp/road/hoard";

const PLACES = 3;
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

/** A stray in a camp that the player comes into after a battle. */
function stray({ store = settings(), chance = 0, battle = "b1", places = PLACES } = {}) {
  const hoard = new Hoard(new KeptHoard(store, "game"), chance);
  const settle = (finds: readonly FindModel[], { near = finds, isBringing = false }: { readonly near?: readonly FindModel[]; readonly isBringing?: boolean } = {}) => {
    hoard.settle({ finds, sourceOf: (one) => (near.includes(one) ? sourceOf(one) : null), places, battle, isBringing });
    return hoard;
  };
  const lying = () => hoard.lying.map(({ find: { id } }) => id);
  /** Has him watched until he goes for nothing more, and says what he fetched meanwhile. */
  const watch = (finds: readonly FindModel[]) => {
    const fetched: string[] = [];
    for (settle(finds); hoard.next; settle(finds)) {
      fetched.push(hoard.next.id);
      hoard.lay();
    }
    return fetched;
  };
  return { hoard, settle, lying, watch };
}

/** One whose player has come in after each of so many battles, and watched him. */
function watchedAfter(battles: number, finds: readonly FindModel[], store = settings()) {
  const visits = Array.from({ length: battles }, (_, index) => {
    const visit = stray({ store, battle: `b${index}` });
    return { ...visit, fetched: visit.watch(finds) };
  });
  return visits.at(-1)!;
}

/** Things from Hell, more of them than there are places. */
const MANY = Array.from({ length: 12 }, (_, index) => find(`f${index}`));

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

  it("grows by one thing after each battle, however long he is watched and however often the player comes back meanwhile, until there is no place left", () => {
    const store = settings();
    const counts = ["b1", "b2", "b3", "b4"].map((battle) => {
      const fetched = [0, 1, 2].map(() => stray({ store, battle }).watch(MANY).length);
      expect(fetched, battle).toEqual([1, 0, 0]);
      return stray({ store, battle }).settle(MANY).lying.length;
    });
    expect(counts, "one lay there already").toEqual([2, 3, 3, 3]);
    expect(new Set(stray({ store, battle: "b4" }).settle(MANY).lying.map(({ place }) => place))).toEqual(new Set(Array(PLACES).keys()));
  });

  it("never has the same thing twice, but brings it again once it is gone", () => {
    const store = settings();
    const all = MANY.slice(0, PLACES + 1);
    watchedAfter(PLACES, all, store);
    const fetched = Array.from({ length: all.length * 2 }, (_, index) => {
      const { watch, lying } = stray({ store, battle: `later ${index}` });
      const [one] = watch(all);
      expect(new Set(lying()).size).toBe(PLACES);
      return one;
    });
    for (const { id } of all) expect(fetched.filter((one) => one === id)).toHaveLength(2);
  });

  it("is all still there when the player comes back, each thing in its place, whether or not he is after more of it", () => {
    const store = settings();
    const first = stray({ store });
    first.watch([HORN, HAND, BOOT, GOOSE]);
    const there = first.hoard.lying;
    for (const [index, isWanted] of [true, false, true].entries()) {
      const again = stray({ store, battle: `later ${index}` });
      again.settle([HORN, HAND, BOOT, GOOSE].map((one) => ({ ...one, isWanted })), { near: isWanted ? undefined : [] });
      expect(again.hoard.lying.map(({ find: { id }, place }) => [id, place])).toEqual(there.map(({ find: { id }, place }) => [id, place]));
      expect(again.hoard.next !== null).toBe(isWanted);
    }
  });

  it("loses only the oldest thing, and only as he goes for something new that has no other place, which then lies there", () => {
    const store = settings();
    const { hoard: { lying: before } } = watchedAfter(PLACES, MANY, store);
    expect(before).toHaveLength(PLACES);
    const lyingFor = (battle: string, near: readonly FindModel[]) => stray({ store, battle }).settle(MANY, { near }).lying;
    expect(lyingFor("next", []), "he is after nothing").toEqual(before);
    expect(lyingFor("next", before.map((one) => one.find)), "all that he is after lies there already").toEqual(before);
    expect(lyingFor(`b${PLACES - 1}`, MANY), "he has fetched something since that battle").toEqual(before);
    const { watch, hoard } = stray({ store, battle: "next" });
    const [fetched] = watch(MANY);
    expect(hoard.lying.slice(0, -1)).toEqual(before.slice(1));
    expect(hoard.lying.at(-1)).toMatchObject({ find: { id: fetched }, place: before[0]?.place });
    expect(before.map((one) => one.find.id)).not.toContain(fetched);
  });

  it("is gone with its place, where a den has fewer of them than before", () => {
    const store = settings();
    const { hoard: { lying: before } } = watchedAfter(PLACES, MANY, store);
    const { hoard } = stray({ store, places: PLACES - 1 });
    hoard.settle({ finds: MANY, sourceOf: () => null, places: PLACES - 1, battle: null, isBringing: false });
    expect(hoard.lying).toEqual(before.filter(({ place }) => place < PLACES - 1));
  });

  it("is gone with whose it was, as somebody who isn't dead after all", () => {
    const store = settings();
    stray({ store }).watch([HORN, BOOT]);
    const { hoard, settle } = stray({ store });
    settle([HORN, BOOT], { near: [] });
    const [, second] = hoard.lying;
    settle([second!.find], { near: [] });
    expect(hoard.lying).toEqual([second]);
  });

  it("belongs to one game", () => {
    const store = settings();
    stray({ store }).settle([HORN]);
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

  it("is nothing before the next battle, once it has fetched something, even where more has come within its reach", () => {
    const store = settings();
    const { settle, watch } = stray({ store });
    watch([HORN, HAND]);
    expect(settle([HORN, HAND, BOOT, GOOSE]).next).toBeNull();
    expect(stray({ store, battle: "b2" }).settle([HORN, HAND, BOOT, GOOSE]).next).not.toBeNull();
  });

  it("is what an admin has just switched on, rather than what it was about to fetch", () => {
    const { hoard, settle } = stray();
    settle([HORN, HAND]);
    expect(hoard.next).not.toBeNull();
    expect(settle([HORN, HAND, GOOSE]).next?.id).toBe("goose");
  });

  it("is that even where it has fetched something since the last battle and all places are taken, as the oldest thing makes room for it alone", () => {
    const { hoard, settle, watch } = watchedAfter(PLACES, MANY);
    expect(hoard.next).toBeNull();
    const [oldest, ...others] = hoard.lying;
    settle([...MANY, { ...GOOSE, isWanted: false }], { near: MANY });
    expect(hoard.lying).toHaveLength(PLACES);
    settle([...MANY, GOOSE]);
    expect(hoard.next?.id).toBe("goose");
    expect(hoard.nextPlace).toBe(oldest?.place);
    expect(hoard.lying).toEqual(others);
    expect(watch([...MANY, GOOSE]), "and nothing more after it").toEqual(["goose"]);
  });

  it("is that the second time an admin switches it on too", () => {
    const { settle, watch } = stray();
    const off = [HORN, { ...BOOT, isWanted: false }, { ...GOOSE, isWanted: false }];
    settle([HORN]);
    for (const wanted of [BOOT, GOOSE, BOOT]) {
      settle(off, { near: [HORN] });
      const on = off.map((one) => (one.id === wanted.id ? wanted : one));
      expect(settle(on, { near: [HORN, wanted] }).next?.id).toBe(wanted.id);
    }
    expect(watch([HORN, BOOT, GOOSE])).toHaveLength(1);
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
    const from = watchedAfter(PLACES - 1, [HORN, HAND, BOOT, GOOSE]).hoard.lying.map((one) => sourceOf(one.find));
    expect(from).toHaveLength(PLACES);
    for (const [index, source] of from.slice(1).entries()) expect(source).not.toBe(from[index]);
  });

  it("comes of chance", () => {
    const goals = [0, 0.2, 0.4, 0.6, 0.8].map((chance) => stray({ chance }).settle(MANY).next?.id);
    expect(new Set(goals).size).toBeGreaterThan(2);
  });
});
