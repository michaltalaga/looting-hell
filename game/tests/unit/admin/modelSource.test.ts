import { describe, expect, it } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { isShown } from "../../../admin/editor/schema.ts";
import { fileName } from "../../../admin/editor/sourceFiles.ts";
import { BLANK_LOOK, lookFigure, partFits } from "../../../admin/lootingHell/looks/look.ts";
import { PARTS } from "../../../admin/lootingHell/looks/parts.ts";
import { BLANK_SOURCE, isShape, sourceFields, sourceOf } from "../../../admin/lootingHell/sources/modelSource.ts";
import { PROPS } from "../../../admin/lootingHell/terrain/props.ts";

const imported = (changes: JsonObject): JsonObject => ({ ...BLANK_SOURCE, source: "import", model: "parts/pike/pike-1a.glb", licence: "cc0", ...changes });

describe("where a model comes from", () => {
  it("is a placeholder shape, once one is chosen, also on a record from before sources were chosen", () => {
    expect(sourceOf({ ...BLANK_SOURCE, shape: "halberd" })).toEqual({ from: { shape: "halberd" } });
    expect(sourceOf({ shape: "halberd" })).toEqual({ from: { shape: "halberd" } });
    expect(sourceOf(BLANK_SOURCE)).toHaveProperty("cannot");
  });

  it("is an imported file, once its licence is said, and its author named where the licence must credit them", () => {
    expect(sourceOf(imported({}))).toEqual({ from: { model: "parts/pike/pike-1a.glb" } });
    expect(sourceOf(imported({ model: null }))).toHaveProperty("cannot");
    expect(sourceOf(imported({ licence: "" }))).toHaveProperty("cannot");
    expect(sourceOf(imported({ licence: "cc-by", author: " " }))).toHaveProperty("cannot");
    expect(sourceOf(imported({ licence: "cc-by", author: "Anna" }))).toEqual({ from: { model: "parts/pike/pike-1a.glb" } });
  });

  it("is a picture made by AI, once one is chosen", () => {
    expect(sourceOf({ ...BLANK_SOURCE, source: "ai", prompt: "a pike" })).toHaveProperty("cannot");
    expect(sourceOf({ ...BLANK_SOURCE, source: "ai", picture: "parts/pike/a-1.png" })).toEqual({ from: { picture: "parts/pike/a-1.png" } });
  });

  it("shows only the fields its source needs", () => {
    const shown = (record: JsonObject) => sourceFields([]).filter((field, _index, fields) => isShown(field, { holder: record, fields })).map((field) => field.key);
    expect(shown({ source: "shape" })).toEqual(["source", "shape"]);
    expect(shown({ source: "import" })).toEqual(["source", "model", "licence", "author", "origin"]);
    expect(shown({ source: "ai" })).toEqual(["source", "prompt", "picture"]);
  });

  it("tells a placeholder shape from a file", () => {
    expect(isShape({ shape: "halberd" })).toBe(true);
    expect(isShape({ model: "a" })).toBe(false);
    expect(isShape("halberd")).toBe(false);
    expect(fileName("parts/pike/pike-1a.glb")).toBe("pike-1a.glb");
  });
});

describe("a part or a prop made from a file", () => {
  it("is made as long as the part, or at the prop's size, and a shape as it always was", () => {
    expect(PARTS.made?.madeFrom({ ...imported({}), length: 2.5 })).toEqual({ from: { model: "parts/pike/pike-1a.glb", length: 2.5 } });
    expect(PARTS.made?.madeFrom(imported({}))).toEqual({ from: { model: "parts/pike/pike-1a.glb", length: 1 } });
    expect(PARTS.made?.madeFrom({ source: "shape", shape: "halberd", length: 2.5 })).toEqual({ from: { shape: "halberd" } });
    const size = { width: 1, depth: 2, height: 3 };
    expect(PROPS.made?.madeFrom({ ...imported({}), size })).toEqual({ from: { model: "parts/pike/pike-1a.glb", size } });
    expect(PROPS.made?.madeFrom({ source: "ai" })).toHaveProperty("cannot");
  });

  it("starts new as a placeholder still to choose, in no other fit than its own", () => {
    const blank = PARTS.schema.blank([], "Pike");
    expect(blank).toMatchObject({ source: "shape", shape: "", fit: { turn: { x: 0, y: 0, z: 0 }, offset: { x: 0, y: 0, z: 0 } } });
    expect(PROPS.schema.blank([], "Gallows")).toMatchObject({ source: "shape", shape: "" });
  });
});

describe("a part's fit at its socket", () => {
  const content = new Map<string, JsonObject[]>([
    ["parts", [
      { id: "pike", fit: { turn: { x: 0, y: 90, z: -10 }, offset: { x: 0.1, y: 0, z: "junk" } } },
      { id: "knife" },
      { id: "odd", fit: { turn: null } },
    ]],
  ]);
  const fits = partFits(content);

  it("is read from the part, each axis a number, and none for a part without one", () => {
    expect(fits("pike")).toEqual({ turn: { x: 0, y: 90, z: -10 }, offset: { x: 0.1, y: 0, z: 0 } });
    expect(fits("odd")).toEqual({ turn: { x: 0, y: 0, z: 0 }, offset: { x: 0, y: 0, z: 0 } });
    expect(fits("knife")).toBeNull();
    expect(fits("none")).toBeNull();
    expect(partFits(new Map())("pike")).toBeNull();
  });

  it("turns and moves the part where the figure holds it", () => {
    const figure = lookFigure({ ...BLANK_LOOK, body: "man", rightHand: "pike", leftHand: "knife" }, "Pikeman", (collection, id) => `/${collection}/${id}.glb`, fits);
    if ("missing" in figure) throw new Error(figure.missing);
    expect(figure.attached?.[0]).toMatchObject({ model: "/parts/pike.glb", turn: [0, 90, -10], offset: [0.1, 0, 0] });
    expect(figure.attached?.[1]).not.toHaveProperty("turn");
  });
});
