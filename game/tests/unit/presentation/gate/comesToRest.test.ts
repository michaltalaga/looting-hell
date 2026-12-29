import { describe, expect, it } from "vitest";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import { Whereabouts } from "../../../../src/presentation/camp/road/whereabouts";
import { RoadCamera } from "../../../../src/presentation/camp/view/roadCamera";
import { FieldCamera } from "../../../../src/presentation/gate/fieldCamera";
import type { Eye } from "../../../../src/presentation/space/eye";
import { Vector3 } from "../../../../src/presentation/space/vector3";

const ASPECT = 1.5;
/** How long a picture takes on a quick machine, on a slow one, and on one that is busy. */
const PACES = [1 / 60, 0.13, 0.37];
/** Long enough to get anywhere, in seconds. */
const A_WHILE = 12;

const eyes = (sees: (pace: number) => Eye) => PACES.map(sees);
const pass = (camera: { update(seconds: number, aspect: number, atOnce: boolean): boolean }, pace: number) => {
  for (let gone = 0; gone < A_WHILE; gone += pace) camera.update(pace, ASPECT, false);
};

describe("a viewer who comes to rest stands on the very same spot, however quickly the pictures on the way were drawn", () => {
  it("before the gate of Hell", () => {
    const [one, ...others] = eyes((pace) => {
      const viewer = new FieldCamera();
      viewer.look(() => new Vector3(4, 0, 9), () => ({ away: 5, raised: 0.4, over: 0 }));
      viewer.update(0, ASPECT, true);
      viewer.look(() => new Vector3(0, 0, 20), () => ({ away: 14, raised: 0.2, over: 0.1 }));
      pass(viewer, pace);
      expect(viewer.update(pace, ASPECT, false)).toBe(false);
      return viewer.eye;
    });
    for (const other of others) expect(other).toEqual(one);
  });

  it("in the camp", () => {
    const [one, ...others] = eyes((pace) => {
      const viewer = new RoadCamera(layRoad([{ id: "smithy", heals: false }]), new Whereabouts());
      pass(viewer, pace);
      viewer.move(2, 5);
      pass(viewer, pace);
      expect(viewer.update(pace, ASPECT)).toBe(false);
      return viewer.eye;
    });
    for (const other of others) expect(other).toEqual(one);
  });
});
