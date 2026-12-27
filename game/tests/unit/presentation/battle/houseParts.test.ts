// @vitest-environment jsdom
import { Matrix, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BattleState } from "../../../../src/domain/battle/battleState";
import { covers } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import type { Level } from "../../../../src/domain/battle/storeys";
import { levelOf, STOREY } from "../../../../src/domain/battle/storeys";
import { HouseParts } from "../../../../src/presentation/battle/babylon/houseParts";
import type { OnPage } from "../../../../src/presentation/battle/babylon/housePicks";
import { SightKeeper } from "../../../../src/presentation/battle/boardSight";
import { housesOn } from "../../../../src/presentation/battle/standingHouses";
import { StoreysInView } from "../../../../src/presentation/battle/storeysInView";
import { battleOf, fighterOf } from "../../support/battleFixtures";
import { HEIGHT, stageLooks, WIDTH } from "../../support/boardLooks";
import { HOUSE_PROPS, housed, TALL_HOUSE, TALL_HOUSE_PROPS } from "../../support/houses";

const { board, middle, at, doors } = housed();
const INSIDE = at(0.5, 0);
/** Outside the east door, right before it, and just inside of it. */
const [BEFORE, BEHIND] = [at(3.5, 0), at(2.5, 0)];
const OUTSIDE = at(5.5, 0);
/** Longer than a door takes to swing, in seconds, and far less than that. */
const A_WHILE = 1;
const A_MOMENT = 0.05;

const seen = (spots: readonly Point[], openDoors: readonly string[] = [], more: { readonly looksInside?: boolean; readonly down?: boolean; readonly level?: Level } = {}) => ({
  state: { fighters: spots.map((spot, index) => fighterOf(`f${index}`, "south", { at: spot, activity: more.down ? "down" : "idle", woundsLeft: more.down ? 0 : 1 })), openDoors } as Pick<BattleState, "fighters" | "openDoors">,
  looksInside: more.looksInside ?? false,
  level: more.level ?? 0,
});

const partsOf = () => new HouseParts(housesOn(board, HOUSE_PROPS), HOUSE_PROPS);
const topIsOff = (parts: HouseParts) => parts.placesOf("house-top")[0]!.equals(Matrix.Scaling(0, 0, 0));
/** The leaf of the east door, and where its edge away from the hinges is. */
const eastLeaf = (parts: HouseParts) => parts.placesOf("house-door").toSorted((one, other) => other.getTranslation().x - one.getTranslation().x)[0]!;
const edgeOf = (parts: HouseParts) => Vector3.TransformCoordinates(new Vector3(0.45, 0, 0), eastLeaf(parts));

describe("the parts of a house", () => {
  it("are its top, over it, and a leaf in each doorway", () => {
    const parts = partsOf();
    expect(parts.propIds).toEqual(["house-top", "house-door"]);
    expect(parts.placesOf("house-top")[0]!.getTranslation().asArray()).toEqual([middle.x, 0, middle.z].map((value) => expect.closeTo(value)));
    expect(parts.placesOf("house-door").map((place) => place.getTranslation().x).toSorted((one, other) => one - other)).toEqual([at(-3, 0).x, at(3, 0).x].map((x) => expect.closeTo(x)));
  });

  it("show the inside while anybody seen stands in it, or the player asks to look inside", () => {
    const parts = partsOf();
    for (const [frame, isOff] of [
      [seen([BEFORE]), false],
      [seen([BEFORE, INSIDE]), true],
      [seen([BEFORE]), false],
      [seen([], [], { looksInside: true }), true],
      [seen([INSIDE], [], { down: true }), false],
    ] as const) {
      parts.follow(frame, A_MOMENT);
      expect(topIsOff(parts)).toBe(isOff);
    }
  });

  it("change nothing while nothing changes", () => {
    const parts = partsOf();
    expect(parts.follow(seen([OUTSIDE]), A_MOMENT)).toBe(true);
    expect(parts.follow(seen([OUTSIDE]), A_MOMENT)).toBe(false);
  });

  it("swing a door away from whoever opens it, in a while, and shut again", () => {
    for (const [opener, way] of [[BEFORE, -1], [BEHIND, 1]] as const) {
      const parts = partsOf();
      parts.follow(seen([opener, OUTSIDE]), A_MOMENT);
      const shut = eastLeaf(parts);
      parts.follow(seen([opener, OUTSIDE], [doors.east]), A_MOMENT);
      const ajar = (edgeOf(parts).x - at(3, 0).x) * way;
      parts.follow(seen([opener, OUTSIDE], [doors.east]), A_WHILE);
      expect(ajar).toBeGreaterThan(0);
      expect((edgeOf(parts).x - at(3, 0).x) * way).toBeGreaterThan(0.1);
      // It lies along the wall beside the doorway, clear of who walks through.
      expect(Math.abs(edgeOf(parts).z - middle.z)).toBeGreaterThan(1);
      parts.follow(seen([OUTSIDE]), A_WHILE);
      expect([...eastLeaf(parts).asArray()]).toEqual([...shut.asArray()].map((value) => expect.closeTo(value)));
    }
  });

  it("have a door that stood open before the battle was shown open at once", () => {
    const parts = partsOf();
    parts.follow(seen([OUTSIDE], [doors.east]), 0);
    expect(Math.abs(edgeOf(parts).z - middle.z)).toBeGreaterThan(1);
  });
});

describe("the parts of a house with storeys", () => {
  const tall = housed({}, TALL_HOUSE);
  const on = (level: Level, across = 0.5) => tall.at(across, 0, level);
  const tallParts = () => new HouseParts(housesOn(tall.board, TALL_HOUSE_PROPS), TALL_HOUSE_PROPS);
  const isThere = (parts: HouseParts, propId: string) => !parts.placesOf(propId)[0]!.equals(Matrix.Scaling(0, 0, 0));
  /** What there is of it besides the walls of its ground floor. */
  const thereOf = (parts: HouseParts) => ["house-top", "house-upper", "house-cellar"].filter((propId) => isThere(parts, propId));

  it("are its other storeys too, a cellar on its own floor", () => {
    const parts = tallParts();
    expect(parts.propIds).toEqual(["house-top", "house-upper", "house-cellar", "house-door"]);
    expect(parts.cellarIds).toEqual(["house-cellar"]);
    parts.follow(seen([on(0)]), A_MOMENT);
    expect(parts.placesOf("house-cellar")[0]!.getTranslation().y).toBeCloseTo(-STOREY);
    parts.follow(seen([on(1)], [], { level: 1 }), A_MOMENT);
    expect(parts.placesOf("house-upper")[0]!.getTranslation().y).toBeCloseTo(0);
  });

  it("are taken off down to the storey shown, and all there while nobody is in it", () => {
    const parts = tallParts();
    for (const [frame, there] of [
      [seen([OUTSIDE]), ["house-top", "house-upper"]],
      [seen([on(0)]), ["house-cellar"]],
      [seen([on(1)]), ["house-cellar"]],
      [seen([on(1)], [], { level: 1 }), ["house-upper"]],
      [seen([on(-1)], [], { level: -1 }), ["house-cellar"]],
      // The player may look at any storey with nobody in it, but the ground is shown by a house left whole.
      [seen([OUTSIDE], [], { level: 1 }), ["house-upper"]],
      [seen([OUTSIDE], [], { level: -1 }), ["house-cellar"]],
      [seen([OUTSIDE]), ["house-top", "house-upper"]],
    ] as const) {
      parts.follow(frame, A_MOMENT);
      expect(thereOf(parts)).toEqual(there);
    }
  });
});

describe("the door at a spot of the picture", () => {
  /** Seen from the east, from above: north is on the right, and what is nearer is lower. */
  const fromTheEast: OnPage = ({ x, y, z }) => ({ x: z * 100, y: x * 50 - y * 80 });
  const spotOf = (across: number, up = 1) => fromTheEast(new Vector3(at(across, 0).x, up, middle.z))!;
  const doorIn = (parts: HouseParts, spot: { readonly x: number; readonly y: number }, onPage = fromTheEast) => {
    const picked = parts.pick(spot, onPage);
    return picked && "doorId" in picked ? picked.doorId : null;
  };

  it("is one there or right beside, on the side seen", () => {
    const parts = partsOf();
    parts.follow(seen([OUTSIDE]), A_MOMENT);
    const { x, y } = spotOf(3);
    expect(doorIn(parts, { x, y })).toBe(doors.east);
    expect(doorIn(parts, { x: x + 49, y })).toBe(doors.east);
    expect(doorIn(parts, { x: x + 60, y })).toBeNull();
    expect(doorIn(parts, { x, y }, () => null)).toBeNull();
  });

  it("is none that the house hides: one on its far side, or open inside it", () => {
    const parts = partsOf();
    parts.follow(seen([OUTSIDE]), A_MOMENT);
    expect(doorIn(parts, spotOf(-3))).toBeNull();
    parts.follow(seen([INSIDE]), A_MOMENT);
    expect(doorIn(parts, spotOf(-3))).toBe(doors.west);
    parts.follow(seen([BEFORE], [doors.east]), A_WHILE);
    const { x, y, z } = Vector3.TransformCoordinates(new Vector3(0, 1, 0), eastLeaf(parts));
    const leaf = fromTheEast(new Vector3(x, y, z))!;
    expect(doorIn(parts, leaf)).toBeNull();
    parts.follow(seen([BEFORE], [doors.east], { looksInside: true }), A_MOMENT);
    expect(doorIn(parts, leaf)).toBe(doors.east);
  });
});

describe("the roof at a spot of the picture", () => {
  /** Seen from the south, from above. */
  const fromTheSouth: OnPage = ({ x, y, z }) => ({ x: x * 100, y: -z * 50 - y * 80 });
  const { floor } = housesOn(board, HOUSE_PROPS)[0]!;
  const under = (parts: HouseParts, x: number, up: number, z: number) => {
    const picked = parts.pick(fromTheSouth(new Vector3(x, up, z))!, fromTheSouth);
    return picked && "ground" in picked ? picked.ground : null;
  };

  it("means the ground inside right below, all over the roof", () => {
    const parts = partsOf();
    parts.follow(seen([OUTSIDE]), A_MOMENT);
    for (const [across, along, up] of [[0, 0, 5], [2, -1, 4.5], [-3, -2, 4.2], [3, 1, 4.6]] as const) {
      const spot = under(parts, middle.x + across, up, middle.z + along);
      expect(spot).not.toBeNull();
      expect(covers(floor, spot!)).toBe(true);
      expect(Math.abs(spot!.x - middle.x - across)).toBeLessThan(1);
    }
  });

  it("means nothing beside it, nor once it is off", () => {
    const parts = partsOf();
    parts.follow(seen([OUTSIDE]), A_MOMENT);
    expect(under(parts, middle.x, 0, middle.z - 6)).toBeNull();
    expect(under(parts, middle.x + 8, 4, middle.z)).toBeNull();
    parts.follow(seen([INSIDE]), A_MOMENT);
    expect(under(parts, middle.x, 5, middle.z)).toBeNull();
  });
});

describe("a house on a battle's board", () => {
  const looks = Object.entries(stageLooks({ beforeEach, afterEach }));

  it.each(looks)("has the floor shown clicked on in every look, whatever lies under it: %s", async (_, look) => {
    const tall = housed({}, TALL_HOUSE);
    const stage = look(new SightKeeper());
    for (const level of [1, 0, -1]) {
      const spot = tall.at(1.5, 0, level);
      const battle = battleOf([fighterOf("in", "south", { at: tall.at(-1.5, 0, level) })], { board: tall.board });
      // Its model is looked for first.
      for (let frame = 0; frame < 3; frame += 1) {
        stage.draw({ state: battle, chosen: new Set(), atRest: new Set(), bound: [], storeys: new StoreysInView(tall.board, level), props: TALL_HOUSE_PROPS, sideIndex: () => 0, figureOf: () => null });
        stage.lookFrom({ aim: spot, yaw: 0, pitch: 0.9, metresHigh: 12 });
        stage.render();
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      const [seenAt] = stage.screenSpots([fighterOf("there", "south", { at: spot })], WIDTH, HEIGHT, "chest");
      const pick = stage.pick(seenAt!.x, seenAt!.y, WIDTH, HEIGHT, battle.fighters);
      expect(pick && "ground" in pick && levelOf(pick.ground)).toBe(level);
      const point = stage.groundPoint(seenAt!.x, seenAt!.y, WIDTH, HEIGHT)!;
      expect(levelOf(point)).toBe(level);
      // The chest is seen a little further up the picture than the feet.
      expect(Math.hypot(point.x - spot.x, point.z - spot.z)).toBeLessThan(1.5);
    }
    stage.dispose();
  });

  it.each(looks)("has its doors picked by a click in every look, those that are seen: %s", async (_, look) => {
    const stage = look(new SightKeeper());
    const picked = async (spots: readonly Point[]) => {
      const { state, looksInside } = seen(spots);
      const battle = battleOf(state.fighters, { board });
      // Their models are looked for first.
      for (let frame = 0; frame < 3; frame += 1) {
        stage.draw({ state: battle, looksInside, chosen: new Set(), atRest: new Set(), bound: [], props: HOUSE_PROPS, sideIndex: () => 0, figureOf: () => null });
        stage.lookFrom({ aim: middle, yaw: Math.PI / 2, pitch: 0.6, metresHigh: 12 });
        stage.render();
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      const found = new Set<string>();
      for (let x = 0; x < WIDTH; x += 20)
        for (let y = 0; y < HEIGHT; y += 20) {
          const pick = stage.pick(x, y, WIDTH, HEIGHT, battle.fighters);
          if (pick && "doorId" in pick) found.add(pick.doorId);
        }
      return found;
    };
    expect((await picked([OUTSIDE])).size).toBe(1);
    expect(await picked([INSIDE])).toEqual(new Set([doors.east, doors.west]));
    stage.dispose();
  });
});
