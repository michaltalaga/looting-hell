import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CreateGround, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import type { Matrix, Mesh } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { campLooks } from "../../../../src/composition/campLooks";
import type { ClipRows } from "../../../../src/presentation/battle/babylon/bakedBody";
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
/** A band of which this many are seen at once whose moves flow into each other. */
let bandOf: (flowing: number) => CampBand;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  spot = CreateGround("spot", { width: SPOT, height: SPOT }, scene);
  const library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
  bandOf = (flowing) => new CampBand(scene, library, { fighters: { body: () => undefined, held: () => undefined }, footSpot: spot }, flowing);
  band = bandOf(0);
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

/** The rows of their bodies' animation that these fighters show, once they are ready and this many seconds have passed. */
async function rowsOf(poses: Readonly<Record<string, Pose>>, seconds = 0, flows = false): Promise<{ readonly rows: readonly number[]; readonly clips: ReadonlyMap<string, ClipRows> }> {
  band.show(Object.entries(poses).map(([id, pose]) => ({ id, figure: RIOTER, pose, turn: 0, flows, ...AT })));
  while (band.loading) {
    await settle();
    band.update(0);
  }
  band.update(seconds);
  return { rows: band.poses.map(({ row }) => row), clips: band.poses[0]!.body.clips };
}

describe("the band's fighters", () => {
  it("stand about each in their own time, doing more than breathing", async () => {
    const seen = new Set<string>();
    for (const seconds of [0, 1, 7, 30]) {
      const { rows, clips } = await rowsOf({ "mob-f1": POSES.stand, "mob-f2": POSES.stand, "mob-f3": POSES.stand }, seconds);
      expect(new Set(rows).size, `after ${seconds} s more`).toBe(3);
      for (const row of rows) seen.add([...clips].find(([, { start, end }]) => row >= start && row <= end)![0]);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("are held still at the very end of what they do as at its start", async () => {
    const { rows: [atStart, atEnd], clips } = await rowsOf({ a: { ...LYING, at: 0 }, b: { ...LYING, at: 1 } }, 5);
    const { start, end } = clips.get(LYING.clip)!;
    expect([atStart, atEnd]).toEqual([start, end]);
  });
});

describe("a band whose moves flow into each other", () => {
  const BAND = ["mob-f1", "mob-f2", "mob-f3"];
  const all = (pose: Pose) => Object.fromEntries(BAND.map((id) => [id, pose]));
  /** How far apart they hold their heads, all standing on one spot, in metres. */
  const apart = () => {
    const heads = BAND.map((id) => band.jointOf(id, "head")!);
    return Math.max(...heads.map((head) => Vector3.Distance(head, heads[0]!)));
  };

  it("begins to stand as every move of standing does, and only those there from the start are at a moment of their own", async () => {
    band = bandOf(BAND.length);
    await rowsOf(all(POSES.stand), 1, true);
    expect(apart()).toBeGreaterThan(0.02);
    await rowsOf(all(LYING), 1, true);
    await rowsOf(all(POSES.stand), 0, true);
    expect(apart()).toBeLessThan(0.001);
    band.update(0.5);
    expect(apart()).toBeLessThan(0.01);
  });
});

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

describe("the line through a fighter of the band", () => {
  const lineOf = async (pose: Pose, turn = 0) => {
    band.show([{ id: "a", figure: RIOTER, pose, turn, ...AT }]);
    while (band.loading) {
      await settle();
      band.update(0);
    }
    band.update(0);
    return band.lineOf("a")!;
  };

  it("goes from end to end of one who lies, low over the ground, whichever way they are turned", async () => {
    for (const turn of [0, 90]) {
      const [one, other] = await lineOf(LYING, turn);
      const along = other.subtract(one);
      expect(Math.hypot(along.x, along.z), `turned by ${turn}`).toBeGreaterThan(1);
      const middle = Vector3.Center(one, other);
      expect(middle.y - AT.height).toBeLessThan(0.5);
      expect(Math.hypot(middle.x - AT.x, middle.z - AT.z)).toBeLessThan(1);
    }
  });

  it("goes up through one who stands", async () => {
    const [one, other] = await lineOf(POSES.stand);
    expect(Math.abs(other.y - one.y)).toBeGreaterThan(1);
  });

  it("is none through somebody who isn't there", async () => {
    await lineOf(POSES.stand);
    expect(band.lineOf("nobody")).toBeNull();
  });
});
