import { beforeEach, describe, expect, it } from "vitest";
import { theFence } from "../../../../../src/presentation/camp/onFoot/inTheWay";
import type { Marker } from "../../../../../src/presentation/camp/road/cemetery";
import { layCemetery, MARKERS } from "../../../../../src/presentation/camp/road/cemetery";
import type { GraveWork } from "../../../../../src/presentation/camp/road/graveWork";
import { FILLED, OPEN } from "../../../../../src/presentation/camp/road/graveWork";
import { layRoad } from "../../../../../src/presentation/camp/road/roadPlan";
import type { Things } from "../../../../../src/presentation/camp/road/thing";
import { Cemetery } from "../../../../../src/presentation/camp/stage/cemetery";
import { fighter, LOOK } from "../campFixtures";

const DEAD = ["x", "y", "z"].map((id) => fighter(id));

/** What stands in the camp, by its names, without any models: how many there are of each, and which can be seen. */
class PutDown {
  readonly many = new Map<string, number>();
  readonly hidden = new Set<string>();
  place = (name: string) => void this.many.set(name, 1);
  placeAll = (name: string, { at }: Things) => void this.many.set(name, at.length);
  show = (name: string, isSeen: boolean) => {
    if (isSeen) this.hidden.delete(name);
    else this.hidden.add(name);
  };
  isShown = (name: string) => this.many.has(name) && !this.hidden.has(name);
  keepOnly = (kept: (name: string) => boolean) => [...this.many.keys()].filter((name) => !kept(name)).forEach((name) => this.many.delete(name));
  outlineOf = () => [];
}

let models: PutDown;
/** The graves dug before the player's eyes, by their numbers, and how far the work at them is. */
let dug: Set<number>;
let graves: Map<number, GraveWork>;
let markerOut: Marker | null;
let cemetery: Cemetery;

beforeEach(() => {
  [models, dug, graves, markerOut] = [new PutDown(), new Set(), new Map(), null];
  const openGraves = {
    show: (number: number) => void dug.add(number),
    has: (number: number) => dug.has(number),
    keepOnly: (kept: (number: number) => boolean) => [...dug].filter((number) => !kept(number)).forEach((number) => dug.delete(number)),
    mounds: [],
    outlineOf: () => [],
  };
  cemetery = new Cemetery(models, layRoad([]), LOOK, openGraves, {
    graves,
    isUnmarked: (grave) => graves.has(grave),
    get isBurying() {
      return graves.size > 0;
    },
    get markerOut() {
      return markerOut;
    },
  });
  cemetery.putMarkersReady(LOOK.cemeteryLife);
});

const lyingReady = () => MARKERS.reduce((sum, marker) => sum + (models.many.get(`cemetery ${marker}`) ?? 0), 0);

describe("the cemetery", () => {
  it("has a grave for each of the dead, in the order they died, each where it stays as others follow", () => {
    cemetery.settle(DEAD.slice(0, 2));
    const first = cemetery.bury();
    cemetery.settle(DEAD);
    const all = cemetery.bury();
    expect(all.map(({ id }) => id)).toEqual(["x", "y", "z"]);
    expect(all.slice(0, 2)).toEqual(first);
    expect(lyingReady()).toBe(3);
  });

  it("digs the grave of whoever is still brought home, unmarked until it is filled in, and keeps the others as they were", () => {
    graves.set(2, OPEN);
    cemetery.settle(DEAD);
    cemetery.bury();
    expect([...dug]).toEqual([2]);
    expect(lyingReady()).toBe(2);
    expect(models.isShown("marker of grave 2")).toBe(false);
    graves.delete(2);
    cemetery.dig();
    expect(models.isShown("marker of grave 2")).toBe(true);
  });

  it("is short of the kind of marker that somebody carries to a grave now", () => {
    markerOut = "stone";
    cemetery.bury();
    expect(cemetery.names).not.toContain("ready stone");
    markerOut = null;
    cemetery.dig();
    expect(cemetery.names).toContain("ready stone");
  });

  it("is in the way with its fence and every grave, from when that is dug, and with the earth beside it while it is open", () => {
    const fence = theFence(layCemetery(DEAD.length).walls).length;
    cemetery.settle(DEAD);
    expect(cemetery.inTheWay).toHaveLength(fence + DEAD.length);
    graves.set(2, OPEN);
    expect(cemetery.inTheWay).toHaveLength(fence + DEAD.length + 1);
    graves.set(2, { ...FILLED, dug: 0 });
    expect(cemetery.inTheWay).toHaveLength(fence + DEAD.length - 1);
  });

  it("is left alone but while somebody is buried, or is still to be: whoever the player hasn't seen dead yet", () => {
    const all = new Set(DEAD.map(({ id }) => id));
    cemetery.settle(DEAD);
    expect(cemetery.isLeftAlone("x", all)).toBe(true);
    expect(cemetery.isLeftAlone("x", null), "to a player who has just come into the game").toBe(true);
    expect(cemetery.isLeftAlone("nobody", all)).toBe(false);
    expect(cemetery.isLeftAlone("x", new Set(["x", "y"]))).toBe(false);
    graves.set(2, OPEN);
    expect(cemetery.isLeftAlone("x", all)).toBe(false);
  });
});
