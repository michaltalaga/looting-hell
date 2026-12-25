import { Bone, CreateCylinder, Matrix, NullEngine, Quaternion, Scene, Skeleton, TransformNode, Vector3 } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { elbowRoomOf } from "../../../../../src/presentation/battle/babylon/arms/elbowRoom";

/** How high a body stands, how thick its arms are, and how far out they hang, in metres. */
const TALL = 1.7;
const ARM = { thick: 0.08, out: 0.24 };
/** Where the joints of an arm are along it, from the shoulder down. */
const HEIGHTS = { upperarm: 1.45, lowerarm: 1.2, hand: 0.95, socket_hand: 0.87 };
/** How wide a slim body is all the way down, and a stout one at its foot. */
const SLIM = 0.24;
const STOUT = 0.8;
/** How near a hand must come to lying on the body: it is measured by points some way apart. */
const NEARLY = 0.03;

let engine: NullEngine;
let scene: Scene;
let skeleton: Skeleton;
let meshes: AbstractMesh[];
let nodes: Map<string, TransformNode>;

function joint(name: string, at: Vector3, parent: string | null): void {
  const above = parent === null ? null : skeleton.bones.find((bone) => bone.name === parent)!;
  const from = above ? Matrix.Invert(above.getAbsoluteInverseBindMatrix()).getTranslation() : Vector3.Zero();
  const bone = new Bone(name, skeleton, above, Matrix.Translation(at.x - from.x, at.y - from.y, at.z - from.z));
  const node = new TransformNode(name, scene);
  node.parent = parent === null ? null : nodes.get(parent)!;
  node.position = at.subtract(from);
  node.rotationQuaternion = Quaternion.Identity();
  bone.linkTransformNode(node);
  nodes.set(name, node);
  node.computeWorldMatrix(true);
}

/** Adds something round, from one height to another, that one bone moves. */
function flesh(bone: string, { from, to, x = 0, top, bottom = top }: { readonly from: number; readonly to: number; readonly x?: number; readonly top: number; readonly bottom?: number }): void {
  const mesh = CreateCylinder(bone, { height: from - to, diameterTop: top, diameterBottom: bottom, tessellation: 32, subdivisions: 24 }, scene);
  mesh.position.set(x, (from + to) / 2, 0);
  mesh.bakeCurrentTransformIntoVertices();
  const corners = mesh.getTotalVertices();
  const index = skeleton.bones.findIndex(({ name }) => name === bone);
  mesh.setVerticesData("matricesIndices", Array.from({ length: corners }, () => [index, 0, 0, 0]).flat());
  mesh.setVerticesData("matricesWeights", Array.from({ length: corners }, () => [1, 0, 0, 0]).flat());
  mesh.skeleton = skeleton;
  meshes.push(mesh);
}

/** A body this wide at its foot, with both its arms hanging, which its moves are made for when it is slim. */
function build(bottom: number): void {
  joint("pelvis", new Vector3(0, 1, 0), null);
  flesh("pelvis", { from: TALL, to: 0.3, top: SLIM, bottom });
  for (const [side, x] of [["r", ARM.out], ["l", -ARM.out]] as const) {
    const names = Object.keys(HEIGHTS) as (keyof typeof HEIGHTS)[];
    for (const [place, name] of names.entries()) {
      joint(`${name}_${side}`, new Vector3(x, HEIGHTS[name], 0), place === 0 ? "pelvis" : `${names[place - 1]}_${side}`);
      if (name === "socket_hand") continue;
      flesh(`${name}_${side}`, { from: HEIGHTS[name], to: HEIGHTS[names[place + 1]!], x, top: ARM.thick });
    }
  }
}

const placeOf = (name: string) => nodes.get(name)!.getAbsolutePosition().clone();
/** Turns an arm at its shoulder, as a move does: forward, and in across the body. */
function turn(side: "r" | "l", forward: number, across = 0): void {
  nodes.get(`upperarm_${side}`)!.rotationQuaternion = Quaternion.RotationYawPitchRoll(0, -forward, side === "r" ? -across : across);
  for (const name of ["lowerarm", "hand"]) nodes.get(`${name}_${side}`)!.rotationQuaternion = Quaternion.Identity();
  for (const node of nodes.values()) node.computeWorldMatrix(true);
}
/** How far from the middle of a stout body its side is at this height. */
const sideAt = (height: number) => (SLIM + ((STOUT - SLIM) * (TALL - height)) / (TALL - 0.3)) / 2;
const outOf = ({ x, z }: Vector3) => Math.hypot(x, z);

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  skeleton = new Skeleton("body", "body", scene);
  meshes = [];
  nodes = new Map();
});

afterEach(() => {
  scene.dispose();
  engine.dispose();
});

describe("room for a body's arms", () => {
  it("leaves the arms of a slim body where its move has them", () => {
    build(SLIM);
    const before = [...nodes.keys()].map(placeOf);
    elbowRoomOf(skeleton, meshes)();
    expect([...nodes.keys()].map(placeOf)).toEqual(before);
  });

  it("moves the arms of a stout one out of its flesh, each as long as it was, the hands turned as they were", () => {
    build(STOUT);
    const long = (from: string, to: string) => Vector3.Distance(placeOf(from), placeOf(to));
    const lengths = () => ["r", "l"].flatMap((side) => [long(`upperarm_${side}`, `lowerarm_${side}`), long(`lowerarm_${side}`, `hand_${side}`)]);
    const [before, shoulder] = [lengths(), placeOf("upperarm_r")];
    turn("r", 0.4);
    const held = Quaternion.FromRotationMatrix(nodes.get("hand_r")!.getWorldMatrix().getRotationMatrix());
    expect(outOf(placeOf("hand_l"))).toBeLessThan(sideAt(placeOf("hand_l").y));
    elbowRoomOf(skeleton, meshes)();
    for (const name of ["hand_l", "socket_hand_l", "hand_r", "socket_hand_r"]) {
      const place = placeOf(name);
      expect(outOf(place)).toBeGreaterThan(sideAt(place.y) + ARM.thick / 2 - NEARLY);
    }
    for (const [index, length] of lengths().entries()) expect(length).toBeCloseTo(before[index]!, 4);
    expect(placeOf("upperarm_r").equalsWithEpsilon(shoulder, 1e-6)).toBe(true);
    const now = Quaternion.FromRotationMatrix(nodes.get("hand_r")!.getWorldMatrix().getRotationMatrix());
    expect(Math.abs(Quaternion.Dot(now, held))).toBeCloseTo(1, 4);
  });

  it("moves an arm no further when asked again before its move turned it", () => {
    build(STOUT);
    const makeRoom = elbowRoomOf(skeleton, meshes);
    makeRoom();
    const once = placeOf("hand_r");
    makeRoom();
    expect(placeOf("hand_r").equalsWithEpsilon(once, 1e-6)).toBe(true);
    turn("r", 1.5);
    const reaching = placeOf("hand_r");
    makeRoom();
    expect(placeOf("hand_r").equalsWithEpsilon(reaching, NEARLY)).toBe(true);
  });

  it("moves both hands alike where they hold one thing", () => {
    build(STOUT);
    turn("r", 0.5, 0.3);
    turn("l", 0.5, 0.3);
    // What the right hand holds runs through the left one.
    const socket = nodes.get("socket_hand_r")!;
    const world = Quaternion.FromUnitVectorsToRef(Vector3.Up(), placeOf("socket_hand_l").subtract(placeOf("socket_hand_r")).normalize(), new Quaternion());
    socket.rotationQuaternion = Quaternion.Inverse(nodes.get("hand_r")!.absoluteRotationQuaternion).multiply(world);
    socket.computeWorldMatrix(true);
    const between = () => placeOf("socket_hand_l").subtract(placeOf("socket_hand_r"));
    const [apart, where] = [between(), placeOf("hand_r")];
    elbowRoomOf(skeleton, meshes)();
    expect(Vector3.Distance(placeOf("hand_r"), where)).toBeGreaterThan(NEARLY);
    expect(between().equalsWithEpsilon(apart, 0.01)).toBe(true);
  });

  it("goes evenly as an arm swings past the body, and lets one alone that is past the body's end", () => {
    build(STOUT);
    const makeRoom = elbowRoomOf(skeleton, meshes);
    const steps = Array.from({ length: 120 }, (_, step) => step * 0.025);
    const places = steps.map((forward) => {
      turn("r", forward, 0.1);
      const own = placeOf("hand_r");
      makeRoom();
      return { own, made: placeOf("hand_r") };
    });
    for (const [index, { made }] of places.entries()) if (index > 0) expect(Vector3.Distance(made, places[index - 1]!.made)).toBeLessThan(0.03);
    const { own, made } = places.at(-1)!;
    expect(own.y).toBeGreaterThan(TALL);
    expect(made.equalsWithEpsilon(own, NEARLY)).toBe(true);
  });

  it("does nothing for a body without arms, or arms without a body", () => {
    joint("tail", Vector3.Zero(), null);
    expect(() => elbowRoomOf(skeleton, [])()).not.toThrow();
    build(STOUT);
    const before = placeOf("hand_r");
    elbowRoomOf(skeleton, [])();
    expect(placeOf("hand_r")).toEqual(before);
  });
});
