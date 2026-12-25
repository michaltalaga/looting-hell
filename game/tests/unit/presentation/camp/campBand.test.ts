import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CreateGround, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import type { Matrix, Mesh } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { campLooks } from "../../../../src/composition/campLooks";
import { ModelLibrary } from "../../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../../src/presentation/camp/babylon/campBand";
import { POSES } from "../../../../src/presentation/camp/road/poses";
import type { Pose } from "../../../../src/presentation/camp/road/poses";
import { settle } from "./campFixtures";

const PUBLIC = join(import.meta.dirname, "../../../../public");
const RIOTER = campLooks().lookFor("mad-megs-mob").figureOf({ recruitId: "rioter" })!;
/** The soft shadow under somebody standing, in metres. */
const SPOT = 1;
/** As the fallen lie before they get up. */
const LYING: Pose = { clip: "get-up", holds: true, raised: 0, at: 0 };
const AT = { x: 3, z: 5, height: 2 };

let engine: NullEngine;
let scene: Scene;
let spot: Mesh;
let band: CampBand;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  spot = CreateGround("spot", { width: SPOT, height: SPOT }, scene);
  const library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
  band = new CampBand(scene, library, { fighters: { body: () => undefined, held: () => undefined }, footSpot: spot });
});

afterEach(() => {
  scene.dispose();
  engine.dispose();
});

/** The shadows under a fighter in this pose. */
async function shadowsUnder(pose: Pose): Promise<Matrix[]> {
  band.show([{ id: "a", figure: RIOTER, pose, turn: 0, ...AT }]);
  while (band.loading) {
    await settle();
    band.update(0);
  }
  band.update(0);
  return spot.thinInstanceCount > 0 ? spot.thinInstanceGetWorldMatrices() : [];
}

/** How far a shadow reaches either way over the ground, in metres. */
const reaches = (shadow: Matrix) => [new Vector3(SPOT, 0, 0), new Vector3(0, 0, SPOT)].map((way) => Vector3.TransformNormal(way, shadow).length());

describe("the shadow under a fighter of the band", () => {
  it("lies on the ground round the feet of one who stands", async () => {
    const [shadow] = await shadowsUnder(POSES.stand);
    const at = shadow!.getTranslation();
    expect(at.y).toBeGreaterThan(AT.height);
    expect(at.y).toBeLessThan(AT.height + 0.1);
    expect(Math.hypot(at.x - AT.x, at.z - AT.z)).toBeLessThan(0.3);
    expect(Math.max(...reaches(shadow!))).toBeLessThan(1.8);
  });

  it("is drawn out along one who lies", async () => {
    const [shadow] = await shadowsUnder(LYING);
    const [across, along] = reaches(shadow!);
    expect(along).toBeGreaterThan(2);
    expect(along).toBeGreaterThan(1.3 * across!);
  });

  it("is left out under one in a bed, which has its own", async () => {
    expect(await shadowsUnder(POSES.lie)).toHaveLength(0);
  });
});
