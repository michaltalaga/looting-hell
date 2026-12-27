import { Bone, CreateSphere, Matrix, NullEngine, Scene, Skeleton, TransformNode, Vector3 } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sinkingOf, thickJointsOf } from "../../../../src/presentation/battle/babylon/sinking";

/** A trunk this thick, in metres, with a joint in its middle this high. */
const TRUNK = { thick: 0.4, joint: 1.5 };
/** A finger out to its side, too thin to bear anything. */
const FINGER = { thick: 0.04, x: 0.6 };

let engine: NullEngine;
let scene: Scene;
let skeleton: Skeleton;
let meshes: AbstractMesh[];
let nodes: Map<string, TransformNode>;

/** Adds a joint at this place of the body as it is modelled. */
function joint(name: string, at: Vector3): void {
  const bone = new Bone(name, skeleton, null, Matrix.Translation(at.x, at.y, at.z));
  const node = new TransformNode(name, scene);
  node.position.copyFrom(at);
  bone.linkTransformNode(node);
  nodes.set(name, node);
}

/** Holds a joint this high. */
function hold(name: string, height: number): void {
  const node = nodes.get(name)!;
  node.position.y = height;
  node.computeWorldMatrix(true);
}

/** Adds flesh or cloth this thick round the middle of the trunk, or this far to its side. */
function flesh(name: string, thick: number, x = 0): void {
  const mesh = CreateSphere(name, { diameter: thick, segments: 24 }, scene);
  mesh.position.set(x, TRUNK.joint, 0);
  meshes.push(mesh.bakeCurrentTransformIntoVertices());
}

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  skeleton = new Skeleton("body", "body", scene);
  meshes = [];
  nodes = new Map();
  flesh("trunk", TRUNK.thick);
  flesh("finger", FINGER.thick, FINGER.x);
  joint("root", Vector3.Zero());
  joint("chest", new Vector3(0, TRUNK.joint, 0));
  joint("finger", new Vector3(FINGER.x, TRUNK.joint, 0));
  joint("socket_back", new Vector3(0, TRUNK.joint, 0));
});

afterEach(() => {
  scene.dispose();
  engine.dispose();
});

const measured = (of: readonly AbstractMesh[]) => sinkingOf(thickJointsOf(skeleton, of));

describe("how deep a body is in the ground", () => {
  it("is not at all as it stands, whatever lies on the ground of it", () => {
    expect(measured(meshes)()).toBe(0);
  });

  it("is by as much as it is thicker than its joint is high", () => {
    const sinking = measured(meshes);
    hold("chest", 0.05);
    expect(sinking()).toBeCloseTo(TRUNK.thick / 2 - 0.05);
    hold("chest", TRUNK.thick / 2 + 0.01);
    expect(sinking()).toBe(0);
  });

  it("is more for one who wears more", () => {
    flesh("coat", TRUNK.thick + 0.1);
    // The coat hides the skin under it, as a dressed figure's does.
    const dressed = measured(meshes.filter(({ name }) => name !== "trunk"));
    const bare = measured(meshes.filter(({ name }) => name !== "coat"));
    hold("chest", 0);
    expect(dressed()).toBeCloseTo(bare() + 0.05);
  });

  it("counts neither fingers nor the places things are held", () => {
    const sinking = measured(meshes);
    hold("finger", -0.3);
    hold("socket_back", -0.3);
    expect(sinking()).toBe(0);
  });

  it("is nothing for a skeleton with no body", () => {
    expect(measured([])()).toBe(0);
  });
});
