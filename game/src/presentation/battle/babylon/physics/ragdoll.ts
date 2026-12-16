import { Physics6DoFConstraint, Vector3 } from "@babylonjs/core";
import type { Matrix, Scene } from "@babylonjs/core";
import { BodyFrames } from "./bodyFrames.ts";
import { jointSetup } from "./jointSetup.ts";
import { partCapsules } from "./partShapes.ts";
import type { PartSimulation } from "./partSimulation.ts";
import type { Rig } from "./rig.ts";

/** A fighter's ragdoll: one capsule per rig part, held together by joints that bend only so far. */
export class Ragdoll implements PartSimulation {
  private readonly parts: BodyFrames;
  private readonly joints: Physics6DoFConstraint[] = [];

  /** Starts with the parts where `frames` put them; the joints' limits are counted from that pose. */
  constructor(scene: Scene, name: string, rig: Rig, spans: readonly Vector3[], frames: readonly Matrix[]) {
    this.parts = new BodyFrames(scene, name, frames, partCapsules(scene, rig, spans), rig.parts.map((part) => part.spec.mass), "ragdoll");
    for (const [index, part] of rig.parts.entries()) {
      if (part.parent < 0 || !part.joint) continue;
      const parentFrame = frames[part.parent]!;
      const childFrame = frames[index]!;
      const setup = jointSetup({
        joint: part.joint,
        parentFrame,
        childFrame,
        pivot: childFrame.getTranslation(),
        parentAlong: Vector3.TransformNormal(spans[part.parent]!, parentFrame),
        childAlong: Vector3.TransformNormal(spans[index]!, childFrame),
      });
      const joint = new Physics6DoFConstraint(setup.parameters, setup.limits, scene);
      this.parts.bodies[part.parent]!.addConstraint(this.parts.bodies[index]!, joint);
      this.joints.push(joint);
    }
  }

  get partCount(): number {
    return this.parts.partCount;
  }

  setMotion(part: number, velocity: Vector3, spin: Vector3): void {
    this.parts.setMotion(part, velocity, spin);
  }

  push(velocity: Vector3): void {
    this.parts.push(velocity);
  }

  calm(): void {
    this.parts.calm();
  }

  framesInto(out: readonly Matrix[]): void {
    this.parts.framesInto(out);
  }

  topSpeed(): number {
    return this.parts.topSpeed();
  }

  dispose(): void {
    for (const joint of this.joints) joint.dispose();
    this.parts.dispose();
  }
}
