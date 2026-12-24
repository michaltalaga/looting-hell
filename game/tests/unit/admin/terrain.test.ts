import { describe, expect, it } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { isPutAway } from "../../../admin/editor/schema.ts";
import { PROPS } from "../../../admin/lootingHell/terrain/props.ts";
import { TERRAINS, TERRAINS_CHECK } from "../../../admin/lootingHell/terrain/terrains.ts";

const rules = TERRAINS.schema.fields.find((field) => field.key === "props");
if (rules?.kind !== "list") throw new Error("Terrain types lost their prop rules");

const terrain = (props: JsonObject[]): Map<string, JsonObject[]> =>
  new Map([
    ["props", [{ id: "barrel" }, { id: "house" }]],
    ["terrains", [{ ...TERRAINS.schema.blank([], "Street"), props }]],
  ]);

describe("a prop", () => {
  it("is made from its shape at its size, and can't be made before it has a shape", () => {
    const blank = PROPS.schema.blank([], "Well");
    expect(PROPS.made?.madeFrom(blank)).toHaveProperty("cannot");
    expect(PROPS.made?.madeFrom({ ...blank, shape: "barrel" })).toEqual({ from: { shape: "barrel", size: blank["size"] } });
  });
});

describe("a prop made again in full quality", () => {
  const [barrel, grimBarrel, gallows] = [{ id: "barrel" }, { id: "grim-barrel" }, { id: "gallows" }];
  const props = [barrel, grimBarrel, gallows];

  it("is one entry with its grim twin, whose page says how that model is made", () => {
    expect(props.filter((prop) => !isPutAway(PROPS, prop))).toEqual([barrel, gallows]);
    expect(PROPS.madeElsewhere?.(barrel, props)).toMatchObject({ on: "grim-barrel" });
    expect(PROPS.madeElsewhere?.(gallows, props)).toBeNull();
    expect(PROPS.madeElsewhere?.(grimBarrel, props)).toBeNull();
  });
});

describe("a terrain type's prop rules", () => {
  it("are added for the prop picked, and need no other choice", () => {
    const rule = rules.item.blank([], "barrel");
    expect(TERRAINS_CHECK.problems(terrain([rule]))).toEqual([]);
  });

  it("must name a prop there is, and ask for no more at least than at most", () => {
    const fine = rules.item.blank([], "house");
    expect(TERRAINS_CHECK.problems(terrain([fine, rules.item.blank([], "castle")]))).toHaveLength(1);
    expect(TERRAINS_CHECK.problems(terrain([{ ...fine, count: { min: 3, max: 2 } }]))).toHaveLength(1);
    expect(TERRAINS_CHECK.problems(terrain([{ prop: "house" }]))).toEqual([]);
  });
});
