import { Matrix, PhysicsBody, PhysicsMotionType, Quaternion, TransformNode, Vector3 } from "@babylonjs/core";
import type { PhysicsShape, Scene } from "@babylonjs/core";
import { COLLIDES_WITH, COLLISION } from "./collisionGroups.ts";
import type { CollisionGroup } from "./collisionGroups.ts";
import type { PartSimulation } from "./partSimulation.ts";

/** Slows spinning and drifting a little, so bodies settle instead of rolling for ever. */
const LINEAR_DAMPING = 0.05;
const ANGULAR_DAMPING = 0.6;
/** Damping once remains have flown long enough: they stop within about a second. */
const CALM_LINEAR_DAMPING = 2;
const CALM_ANGULAR_DAMPING = 5;
const UNIT = new Vector3(1, 1, 1);

/** Physics bodies that each carry a frame: a ragdoll's parts or a fighter's flying pieces. */
export class BodyFrames implements PartSimulation {
  readonly bodies: PhysicsBody[];
  private readonly nodes: TransformNode[];
  private readonly velocity = new Vector3();

  /** One dynamic body per frame, each with its shape and mass, starting where `frames` say. */
  constructor(scene: Scene, name: string, frames: readonly Matrix[], shapes: readonly PhysicsShape[], masses: readonly number[], group: CollisionGroup) {
    this.nodes = frames.map((frame, index) => nodeAt(scene, `${name}-${index}`, frame));
    this.bodies = this.nodes.map((node, index) => {
      const body = new PhysicsBody(node, PhysicsMotionType.DYNAMIC, false, scene);
      const shape = shapes[index]!;
      shape.filterMembershipMask = COLLISION[group];
      shape.filterCollideMask = COLLIDES_WITH[group];
      body.shape = shape;
      body.setMassProperties({ mass: masses[index]! });
      body.setLinearDamping(LINEAR_DAMPING);
      body.setAngularDamping(ANGULAR_DAMPING);
      return body;
    });
  }

  get partCount(): number {
    return this.bodies.length;
  }

  setMotion(part: number, velocity: Vector3, spin: Vector3): void {
    const body = this.bodies[part];
    body?.setLinearVelocity(velocity);
    body?.setAngularVelocity(spin);
  }

  push(velocity: Vector3): void {
    for (const body of this.bodies) {
      body.getLinearVelocityToRef(this.velocity);
      body.setLinearVelocity(this.velocity.addInPlace(velocity));
    }
  }

  calm(): void {
    for (const body of this.bodies) {
      body.setLinearDamping(CALM_LINEAR_DAMPING);
      body.setAngularDamping(CALM_ANGULAR_DAMPING);
    }
  }

  framesInto(out: readonly Matrix[]): void {
    for (const [index, node] of this.nodes.entries()) Matrix.ComposeToRef(UNIT, node.rotationQuaternion!, node.position, out[index]!);
  }

  topSpeed(): number {
    let top = 0;
    for (const body of this.bodies) {
      body.getLinearVelocityToRef(this.velocity);
      top = Math.max(top, this.velocity.length());
    }
    return top;
  }

  dispose(): void {
    for (const body of this.bodies) {
      body.shape?.dispose();
      body.dispose();
    }
    for (const node of this.nodes) node.dispose();
  }
}

function nodeAt(scene: Scene, name: string, frame: Matrix): TransformNode {
  const node = new TransformNode(name, scene);
  const rotation = new Quaternion();
  frame.decompose(undefined, rotation, node.position);
  node.rotationQuaternion = rotation;
  return node;
}
