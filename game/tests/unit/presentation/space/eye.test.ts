import { NullEngine, Scene, TargetCamera, Vector3 as EngineVector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Eye } from "../../../../src/presentation/space/eye";
import { before, lookOf, seenBy } from "../../../../src/presentation/space/eye";
import { spotIn } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";

const PICTURE = { wide: 1600, high: 900 } as const;
const EYE: Eye = { at: new Vector3(3, 4, -8), turn: 0.4, down: 0.25, opening: 0.7, aspect: PICTURE.wide / PICTURE.high, near: 0.5, far: 420 };
/** Spots all over what it has before it, and one behind it. */
const SPOTS = [new Vector3(7, 1, 2), new Vector3(9, 0, 12), new Vector3(30, 3, 60), new Vector3(2, 4, -20)];

let engine: NullEngine;
beforeAll(() => {
  engine = new NullEngine({ renderWidth: PICTURE.wide, renderHeight: PICTURE.high, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 1 });
});
afterAll(() => engine.dispose());

describe("the eye a scene is seen through", () => {
  it("sees everything where an engine's camera that stands there draws it", () => {
    const camera = new TargetCamera("viewer", new EngineVector3(EYE.at.x, EYE.at.y, EYE.at.z), new Scene(engine));
    camera.rotation.set(EYE.down, EYE.turn, 0);
    [camera.fov, camera.minZ, camera.maxZ] = [EYE.opening, EYE.near, EYE.far];
    const drawn = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true));
    const seen = seenBy(lookOf(EYE), PICTURE.wide, PICTURE.high);
    for (const spot of SPOTS.slice(0, 3)) {
      const { x, y } = EngineVector3.TransformCoordinates(new EngineVector3(spot.x, spot.y, spot.z), drawn);
      expect(seen(spot)?.x).toBeCloseTo(((x + 1) / 2) * PICTURE.wide, 2);
      expect(seen(spot)?.y).toBeCloseTo(((1 - y) / 2) * PICTURE.high, 2);
    }
  });

  it("sees the nearer of two things less deep, and nothing of what is behind it, too near or too far", () => {
    const seen = seenBy(lookOf(EYE), PICTURE.wide, PICTURE.high);
    expect(seen(SPOTS[0]!)!.z).toBeLessThan(seen(SPOTS[2]!)!.z);
    expect(seen(SPOTS[3]!)).toBeNull();
    const ahead = (metres: number) => new Vector3(Math.sin(EYE.turn) * Math.cos(EYE.down), -Math.sin(EYE.down), Math.cos(EYE.turn) * Math.cos(EYE.down)).scale(metres).add(EYE.at);
    expect(seen(ahead(EYE.near / 2))).toBeNull();
    expect(seen(ahead(EYE.far + 1))).toBeNull();
    const middle = seen(ahead(20));
    expect(middle?.x).toBeCloseTo(PICTURE.wide / 2, 3);
    expect(middle?.y).toBeCloseTo(PICTURE.high / 2, 3);
    expect(spotIn(ahead(20), before(EYE)).z).toBeCloseTo(20, 4);
  });
});
