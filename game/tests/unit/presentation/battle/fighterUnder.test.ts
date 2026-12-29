import { describe, expect, it } from "vitest";
import type { Point } from "../../../../src/domain/battle/point";
import { fighterUnder } from "../../../../src/presentation/battle/fighterUnder";
import type { SeenAt } from "../../../../src/presentation/battle/uprightUnder";
import { shownFighter } from "../../support/battleShown";

/** Pixels to a metre. */
const METRE = 40;
/** The board seen from the south, half from above: what lies further north is higher up in the picture, and so is what stands higher. */
const SLANT = Math.SQRT1_2;
const seenAt: SeenAt = ({ x, z }, height) => ({ x: x * METRE, y: 1000 - (z + height) * METRE * SLANT, perMetre: METRE });
const at = (x: number, z: number, height = 0) => seenAt({ x, z }, height)!;

const anna = shownFighter("anna", "south", { at: { x: 5, z: 5 } });
/** Right behind Anna, who hides their legs. */
const hans = shownFighter("hans", "north", { at: { x: 5, z: 6.2 } });
const under = (spot: { x: number; y: number }, ground: Point | null = null, fighters = [anna, hans]) => fighterUnder(spot, ground, fighters, seenAt);

describe("the fighter under a spot of the picture", () => {
  it("is found from the soles to the top of the head, and beside neither", () => {
    for (const height of [0, 0.3, 0.9, 1.4, 1.8]) expect(under(at(5, 5, height), null, [anna])).toBe("anna");
    expect(under(at(5, 5, 2.6), null, [anna])).toBeNull();
    expect(under(at(5.7, 5, 0.9), null, [anna])).toBeNull();
  });

  it("is the one in front where two are seen in one place, and the one behind where only they are", () => {
    expect(under(at(5, 5, 1.5))).toBe("anna");
    for (const height of [1, 1.3, 1.6]) expect(under(at(5, 6.2, height))).toBe("hans");
  });

  it("is whoever stands on the ground there, up to half a hex from their feet, and nobody further off", () => {
    expect(under(at(5.55, 5), { x: 5.55, z: 5 })).toBe("anna");
    expect(under(at(5.8, 5), { x: 5.8, z: 5 })).toBeNull();
  });

  it("is nobody on the floor above or below the one pointed at", () => {
    const upstairs = { ...anna, at: { ...anna.at, y: 3 } };
    const spot = at(5.55, 5);
    expect(under(spot, { x: 5.55, z: 5, y: 3 }, [upstairs])).toBe("anna");
    expect(under({ ...spot, x: 0 }, { x: 5.55, z: 5 }, [upstairs])).toBeNull();
  });

  it("is found from far off too, where they are only a few pixels wide, but never behind the viewer or once fallen", () => {
    const far: SeenAt = (place, height) => {
      const { x, y, perMetre } = seenAt(place, height)!;
      return { x: x / 8, y: y / 8, perMetre: perMetre / 8 };
    };
    const { x, y } = far(anna.at, 1)!;
    expect(fighterUnder({ x: x + 10, y }, null, [anna], far)).toBe("anna");
    expect(fighterUnder({ x, y }, null, [anna], () => null)).toBeNull();
    expect(under(at(5, 5, 1), anna.at, [{ ...anna, activity: "down", woundsLeft: 0 }])).toBeNull();
  });
});
