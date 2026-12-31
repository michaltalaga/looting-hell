import { describe, expect, it } from "vitest";
import { isPutAway } from "../../../admin/editor/schema.ts";
import { PROPS } from "../../../admin/lootingHell/terrain/props.ts";

describe("a prop", () => {
  it("is made from its shape at its size, and can't be made before it has a shape", () => {
    const blank = PROPS.schema.blank([], "Well");
    expect(PROPS.made?.madeFrom(blank)).toHaveProperty("cannot");
    expect(PROPS.made?.madeFrom({ ...blank, shape: "barrel" })).toEqual({ from: { shape: "barrel", size: blank["size"] } });
  });
});

describe("a prop made again in full quality", () => {
  const [barrel, grimBarrel, gallows] = [{ id: "barrel", grimInPixels: true }, { id: "grim-barrel" }, { id: "gallows" }];
  const [grimGallows, props] = [{ id: "grim-gallows" }, [barrel, grimBarrel, gallows]];

  it("is one entry with its grim twin, whose page says how that model is made", () => {
    expect(props.filter((prop) => !isPutAway(PROPS, prop))).toEqual([barrel, gallows]);
    expect(PROPS.madeElsewhere?.(barrel, props)).toMatchObject({ on: "grim-barrel" });
    expect(PROPS.madeElsewhere?.(gallows, props)).toBeNull();
    expect(PROPS.madeElsewhere?.(grimBarrel, props)).toBeNull();
  });

  it("says nothing of a twin that no look the game has draws", () => {
    expect(PROPS.madeElsewhere?.(gallows, [...props, grimGallows])).toBeNull();
  });
});
