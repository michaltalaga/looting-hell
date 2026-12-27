import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lyingDownOf, ON_THEIR_FEET } from "../../../../src/presentation/battle/babylon/lyingDown";
import type { Rest } from "../../../../src/presentation/battle/babylon/lyingDown";
import { thickJointsOf } from "../../../../src/presentation/battle/babylon/sinking";
import { MadeBody } from "../../support/madeBody";

/** How high the joints of a body are as it stands, and what each hangs from. */
const JOINTS: readonly (readonly [name: string, height: number, parent: string | null, aside?: number])[] = [
  ["pelvis", 1, null],
  ["spine_01", 1.1, "pelvis"],
  ["spine_03", 1.3, "spine_01"],
  ["neck_01", 1.5, "spine_03"],
  ["head", 1.6, "neck_01"],
  ["thigh_l", 0.95, "pelvis", 0.1],
  ["calf_l", 0.5, "thigh_l", 0.1],
  ["foot_l", 0.08, "calf_l", 0.1],
];
/** How wide a slim back is, and hips as slim and stout ones, in metres. */
const SLIM = 0.2;
const STOUT = 0.4;
const HEAD = 0.18;
const LEG = 0.12;
/** What gives way under a body, and the points it is measured by, in metres. */
const NEARLY = 0.04;

let body: MadeBody;
let lie: () => Rest;

/** Somebody with hips so wide, on their back on the ground, held as straight as they stand. */
function laidDown(hips: number): void {
  for (const [name, height, parent, aside = 0] of JOINTS) body.joint(name, new Vector3(aside, height, 0), parent);
  body.flesh("pelvis", { from: 1.1, to: 0.9, top: hips });
  body.flesh("spine_03", { from: 1.55, to: 1.1, top: SLIM });
  body.flesh("head", { from: 1.8, to: 1.55, top: HEAD });
  body.flesh("thigh_l", { from: 0.85, to: 0.35, x: 0.1, top: LEG });
  body.flesh("calf_l", { from: 0.35, to: 0, x: 0.1, top: LEG });
  lie = lyingDownOf(thickJointsOf(body.skeleton, body.meshes), body.meshes);
  turn("pelvis", -Math.PI / 2);
  body.nodes.get("pelvis")!.position.y = hips / 2;
  body.place();
}

/** Turns a joint as a move does: back for less than nothing, forward for more. */
function turn(name: string, forward: number): void {
  body.nodes.get(name)!.rotationQuaternion = Quaternion.RotationYawPitchRoll(0, forward, 0);
  body.place();
}

const heightOf = (name: string) => body.placeOf(name).y;
const allPlaces = () => JOINTS.map(([name]) => body.placeOf(name));
const looksOf = () => body.nodes.get("head")!.getWorldMatrix().getRotationMatrix();

beforeEach(() => {
  body = new MadeBody();
});

afterEach(() => body.dispose());

describe("how somebody lies", () => {
  it("lets the back, the head and the legs of one with stout hips down to the ground, the face turned where it was", () => {
    laidDown(STOUT);
    expect(heightOf("neck_01")).toBeCloseTo(STOUT / 2);
    const looked = looksOf().clone();
    const { high, share } = lie();
    expect(share).toBe(1);
    expect(Math.abs(high)).toBeLessThan(NEARLY);
    for (const [name, thick] of [["neck_01", SLIM], ["head", HEAD], ["calf_l", LEG], ["foot_l", LEG]] as const) expect(Math.abs(heightOf(name) - thick / 2 - high), name).toBeLessThan(NEARLY);
    expect(looksOf().equalsWithEpsilon(looked as Matrix, 1e-4)).toBe(true);
  });

  it("leaves one whose hips are as thick as their back nearly as they are", () => {
    laidDown(SLIM);
    const before = allPlaces();
    lie();
    for (const [index, place] of allPlaces().entries()) expect(Vector3.Distance(place, before[index]!), JOINTS[index]![0]).toBeLessThan(LEG);
  });

  it("keeps up a head that is raised and a knee that is bent, but never a back", () => {
    laidDown(SLIM);
    turn("neck_01", 1.2);
    turn("thigh_l", -1);
    turn("spine_01", 0.3);
    const [knee, back] = [heightOf("calf_l"), heightOf("neck_01")];
    lie();
    expect(heightOf("calf_l")).toBeCloseTo(knee);
    expect(heightOf("neck_01")).toBeLessThan(back - NEARLY);
    expect(Math.abs(heightOf("neck_01") - SLIM / 2)).toBeLessThan(NEARLY);
  });

  it("moves nothing further when asked again before a move turned it", () => {
    laidDown(STOUT);
    lie();
    const once = allPlaces();
    lie();
    for (const [index, place] of allPlaces().entries()) expect(Vector3.Distance(place, once[index]!), JOINTS[index]![0]).toBeLessThan(1e-5);
  });

  it("leaves one alone who stands, or whose body has no such joints", () => {
    laidDown(STOUT);
    turn("pelvis", 0);
    body.nodes.get("pelvis")!.position.y = 1;
    body.place();
    const before = allPlaces();
    expect(lie()).toEqual(ON_THEIR_FEET);
    expect(allPlaces()).toEqual(before);
    expect(lyingDownOf([], [])()).toEqual(ON_THEIR_FEET);
  });
});
