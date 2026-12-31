import { describe, expect, it } from "vitest";
import type { SeenThing } from "../../../../src/presentation/battle/thingUnder";
import { thingUnder } from "../../../../src/presentation/battle/thingUnder";
import type { SeenAt } from "../../../../src/presentation/battle/uprightUnder";

/** Pixels to a metre. */
const METRE = 100;
/** The board seen from the south, half from above: what lies further north is higher up in the picture, and so is what stands higher. */
const SLANT = Math.SQRT1_2;
const seenAt: SeenAt = ({ x, z }, height) => ({ x: x * METRE, y: 1000 - (z + height) * METRE * SLANT, perMetre: METRE });
const spot = (x: number, z: number, height = 0) => seenAt({ x, z }, height)!;

const painting: SeenThing = { at: { x: 5, z: 5 }, size: { width: 0.62, depth: 0.34, height: 0.8 } };
const cup: SeenThing = { at: { x: 6.2, z: 5 }, size: { width: 0.22, depth: 0.22, height: 0.33 } };
const under = (at: { x: number; y: number }) => thingUnder(at, [painting, cup], seenAt);

describe("the thing under a spot of the picture", () => {
  it("is found from its foot to its top, over the ground behind it too, and beside neither", () => {
    for (const height of [0, 0.3, 0.6, 0.79]) expect(under(spot(5, 5, height)), `${height} m up`).toEqual(painting.at);
    expect(under(spot(5, 5, 1.1))).toBeNull();
    expect(under(spot(5.5, 5, 0.3))).toBeNull();
  });

  it("is found where it is seen, on a bed for one, and taken up from beside that", () => {
    const inBed: SeenThing = { ...painting, seen: { x: 6.5, z: 5, y: 0.9 } };
    expect(thingUnder(spot(6.5, 5, 1.2), [inBed], (at, height) => seenAt(at, (at.y ?? 0) + height))).toEqual(painting.at);
    expect(thingUnder(spot(5, 5, 0.3), [inBed], (at, height) => seenAt(at, (at.y ?? 0) + height))).toBeNull();
  });

  it("is a small one from a little beside it too, as nobody aims to the pixel", () => {
    expect(under(spot(6.33, 5, 0.1))).toEqual(cup.at);
    expect(under(spot(6.4, 5, 0.1))).toBeNull();
  });

  it("is the nearest where two are seen in one place, and none behind the viewer", () => {
    const beside: SeenThing = { ...painting, at: { x: 5.3, z: 5 } };
    expect(thingUnder(spot(5.25, 5, 0.2), [painting, beside], seenAt)).toEqual(beside.at);
    expect(thingUnder(spot(5, 5), [painting], () => null)).toBeNull();
  });
});
