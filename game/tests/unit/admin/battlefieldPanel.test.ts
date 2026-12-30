// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { battlefieldPanel } from "../../../admin/lootingHell/terrain/battlefieldPanel.ts";
import { TERRAINS } from "../../../admin/lootingHell/terrain/terrains.ts";
import type { Version, Versions } from "../../../admin/stage/versions.ts";
import type { TacticalHighlights } from "../../../src/application/battle/tactics/tacticalHighlights.ts";
import type { BoardPicture } from "../../../src/application/view/battle/boardPicture";
import { composeBattlefield } from "../../../src/composition/composeBattlefield.ts";
import type { GridSpace } from "../../../src/domain/battle/ports/gridSpace.ts";
import type { FieldSize } from "../../../src/domain/model/battlefield.ts";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom.ts";
import type { BoardLook } from "../../../src/presentation/battle/boardLook.ts";
import type { GridStage, StageFrame } from "../../../src/presentation/battle/boardStage.ts";
import { propOf } from "../support/battleFixtures.ts";
import { stillCanvas } from "../support/stillCanvas.ts";
import { FakeView } from "./fakePanelView.ts";
import { FULL, pressVersion, twoVersions } from "./stage/fakeVersions.ts";

/** Seconds to a frame. */
const FRAME_SECONDS = 1 / 60;
/** Longer than the panel waits after an edit before it makes the battlefield anew. */
const AFTER_EDITS = 1000;
const HUTS: JsonObject = { prop: "hut", count: { min: 2, max: 2 }, place: "scatter" };
const LARGE: FieldSize = { id: "large", name: "Large", across: 30, along: 40 };
const crates = (count: number): JsonObject => ({ prop: "crate", count: { min: count, max: count }, place: "scatter" });

/** A look that draws nothing, but keeps the boards it was given and whether it was taken down. */
class FakeLook implements BoardLook {
  readonly id: string;
  readonly name: string;
  readonly picture = "";
  readonly boards: BoardPicture[] = [];
  standing = 0;
  isReady = true;
  /** The cells of the battlefield drawn last, and those lit on it. */
  ground: { readonly space: GridSpace; readonly lit: TacticalHighlights } | null = null;

  constructor(id: string) {
    this.id = id;
    this.name = id;
  }

  readonly figureOf = () => null;

  readonly stage = (): GridStage => {
    this.standing += 1;
    const isReady = () => this.isReady;
    return {
      get isReady() {
        return isReady();
      },
      draw: ({ field }: StageFrame) => {
        if (this.boards.at(-1) !== field.board) this.boards.push(field.board);
      },
      dispose: () => {
        this.standing -= 1;
      },
      drawCells: (space: GridSpace, lit: TacticalHighlights) => (this.ground = { space, lit }),
      render: () => {},
      pan: () => {},
      turn: () => {},
      zoom: () => {},
    } as unknown as GridStage;
  };
}

let looks: { readonly full: FakeLook; readonly pixel: FakeLook };
let versions: Versions;
let pixel: Version;
let view: FakeView;
let host: HTMLElement;
let stop: () => void;
/** Draws one frame, as the engine does many times a second. */
let frame: () => void = () => {};

function field(...props: JsonObject[]): void {
  view.records.set("terrains", [{ ...TERRAINS.schema.blank([], "Field"), id: "field", props }]);
}

/** An edit, once the panel has waited for more of them. */
function edited(...props: JsonObject[]): void {
  field(...props);
  view.changed();
  vi.advanceTimersByTime(AFTER_EDITS);
  frame();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  looks = { full: new FakeLook("full"), pixel: new FakeLook("pixel") };
  ({ versions, pixel } = twoVersions());
  view = new FakeView("terrains", "field");
  view.records.set("props", [propOf("hut", { width: 4, depth: 4 }), propOf("crate")] as unknown as JsonObject[]);
  field(HUTS, crates(3));
  host = document.createElement("div");
  const panel = battlefieldPanel({
    drawOn: () => ({ ...stillCanvas(), onFrame: (draw) => (frame = () => draw?.(FRAME_SECONDS)) }),
    sizes: [LARGE],
    make: (terrain, props, number, size) => composeBattlefield(terrain, props, new SeededRandom(number), size),
    looks: () => (version) => (version.shows === "pixel" ? looks.pixel : looks.full),
    versions,
  });
  stop = panel.mount(host, view);
  frame();
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

const stage = () => host.querySelector(".stage")!;
const number = () => host.querySelector('[data-testid="battlefield-number"]')!.textContent;
const press = (name: string) => {
  [...host.querySelectorAll("button")].find((one) => (one.getAttribute("aria-label") ?? one.textContent).startsWith(name))!.click();
  frame();
};
const back = () => host.querySelector<HTMLButtonElement>('[aria-label="Previous battlefield"]')!;
const shownIn = (version: keyof typeof looks) => looks[version].boards.at(-1)!;
const propsOn = (board: BoardPicture, propId: string) => board.pieces.filter((piece) => piece.propId === propId);

describe("a battlefield's preview", () => {
  it("shows a battlefield of the kind, then another for each press of Next, and the same ones again on the way back", () => {
    const first = shownIn("full");
    expect(first.pieces).toHaveLength(5);
    expect(back().disabled).toBe(true);
    press("Next");
    const second = shownIn("full");
    expect(second.pieces).not.toEqual(first.pieces);
    const secondNumber = number();
    press("Next");
    press("Previous");
    expect(shownIn("full")).toEqual(second);
    expect(number()).toBe(secondNumber);
    press("Previous");
    expect(shownIn("full")).toEqual(first);
    expect(back().disabled).toBe(true);
  });

  it("changes the battlefield shown as its kind is edited, once the typing stops, and stays at its number", () => {
    press("Next");
    const [before, numberBefore] = [shownIn("full"), number()];
    field(HUTS, crates(3), crates(4));
    view.changed();
    frame();
    expect(shownIn("full")).toBe(before);
    vi.advanceTimersByTime(AFTER_EDITS);
    frame();
    expect(propsOn(shownIn("full"), "crate")).toHaveLength(7);
    expect(propsOn(shownIn("full"), "hut")).toEqual(propsOn(before, "hut"));
    expect(number()).toBe(numberBefore);
  });

  it("isn't made again by an edit that changes nothing it shows, but is once a model it may draw is made", () => {
    const before = looks.full.boards.length;
    view.records.set("warbands", [{ id: "mob" }]);
    view.changed();
    vi.advanceTimersByTime(AFTER_EDITS);
    frame();
    expect(looks.full.boards).toHaveLength(before);
    view.made.add("props/crate");
    view.changed();
    vi.advanceTimersByTime(AFTER_EDITS);
    frame();
    expect(looks.full.boards).toHaveLength(before + 1);
  });

  it("changes with a thing that stands on it every time", () => {
    const fixed = { waysLead: 30, landmarks: [{ prop: "gate", at: { x: 18, z: 33 }, turn: 180 }], patches: [], watches: [[]] };
    const giveGate = (width: number) => {
      view.records.set("props", [propOf("gate", { width })] as unknown as JsonObject[]);
      view.records.set("terrains", [{ ...TERRAINS.schema.blank([], "Field"), id: "field", fixed }]);
      view.changed();
      vi.advanceTimersByTime(AFTER_EDITS);
      frame();
      return shownIn("full");
    };
    const before = giveGate(2);
    expect(propsOn(before, "gate").map(({ at }) => at)).toEqual([{ x: 18, z: 33 }]);
    const after = giveGate(6);
    expect(after).not.toBe(before);
    expect(after.obstacles[0]!.footprint.width).toBe(6);
  });

  it("changes with what a line on it begins with, and with that thing itself", () => {
    const giveProps = (lineStart: string | null, width: number) => {
      view.records.set("props", [{ ...propOf("wall", { width: 2 }), lineStart }, propOf("gate", { width })] as unknown as JsonObject[]);
      edited({ prop: "wall", count: { min: 3, max: 3 }, place: "across" });
      return propsOn(shownIn("full"), "gate").map(({ at }) => at.x);
    };
    expect(giveProps(null, 2)).toEqual([]);
    expect(giveProps("gate", 2)).toEqual([1]);
    expect(giveProps("gate", 3)).toEqual([1.5]);
  });

  it("goes on showing the last battlefield there could be while its kind has something wrong", () => {
    const before = shownIn("full");
    edited(HUTS, { prop: "castle", count: { min: 1, max: 1 }, place: "scatter" });
    expect(shownIn("full")).toBe(before);
    edited(HUTS);
    expect(shownIn("full").pieces).toHaveLength(2);
  });

  it("draws the same battlefield as pixel art when that is chosen, and in full quality again", () => {
    pressVersion(host, pixel.label);
    frame();
    expect(shownIn("pixel")).toBe(shownIn("full"));
    expect([looks.full.standing, looks.pixel.standing]).toEqual([0, 1]);
    pressVersion(host, FULL.label);
    expect([looks.full.standing, looks.pixel.standing]).toEqual([1, 0]);
  });

  it("shows where on it one can walk and what is closed, once asked to, on every battlefield and in every look until told not to", () => {
    const lit = (version: keyof typeof looks) => looks[version].ground!.lit;
    expect([lit("full").open, lit("full").closed]).toEqual([[], []]);
    press("Walkable ground");
    press("Next");
    const { space } = looks.full.ground!;
    expect(space.closed.length).toBeGreaterThan(0);
    expect([lit("full").open, lit("full").closed]).toEqual([space.cells, space.closed]);
    pressVersion(host, pixel.label);
    frame();
    expect(lit("pixel").closed).toEqual(space.closed);
    press("Walkable ground");
    expect([lit("pixel").open, lit("pixel").closed]).toEqual([[], []]);
  });

  it("shows the kind in another size when that is picked, more of its props on it, and in its own again", () => {
    press("Next");
    const [own, numberBefore] = [shownIn("full"), number()];
    press(LARGE.name);
    const large = shownIn("full");
    expect(large.depth).toBeGreaterThan(own.depth);
    expect(large.pieces.length).toBeGreaterThan(own.pieces.length);
    expect(number()).toBe(numberBefore);
    press("Small");
    expect(shownIn("full")).toEqual(own);
  });

  it("says it is loading until everything on it is drawn", () => {
    looks.full.isReady = false;
    press("Next");
    expect(stage().getAttribute("data-state")).toBe("loading");
    looks.full.isReady = true;
    frame();
    expect(stage().getAttribute("data-state")).toBe("shown");
  });

  it("takes everything down when its page is left", () => {
    stop();
    expect([looks.full.standing, view.listening, host.childElementCount]).toEqual([0, 0, 0]);
    stop = () => {};
  });
});
