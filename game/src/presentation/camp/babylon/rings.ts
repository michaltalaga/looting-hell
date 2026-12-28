import type { Mesh, Scene } from "@babylonjs/core";
import { Color3, CreateTorus, StandardMaterial } from "@babylonjs/core";
import type { Ringed } from "./campDrawing";

/** The colour of the ring round what is picked, and round a villager who is, as they aren't the player's. */
export const RING_COLOURS = { picked: "#ffc65a", villager: "#93d3a6" } as const;
/** How high over the ground a ring lies, in metres: over the road's cobbles too. */
export const RING_LIFT = 0.07;
/** How thick a ring is, as a share of its width. */
const THICK = 0.06;

/** The ring round what is picked. */
export class PickedRing {
  private readonly mesh: Mesh;
  private readonly material: StandardMaterial;

  constructor(scene: Scene) {
    this.mesh = CreateTorus("camp ring picked", { diameter: 1, thickness: THICK, tessellation: 48 }, scene);
    this.material = new StandardMaterial("camp ring picked", scene);
    this.material.disableLighting = true;
    this.mesh.material = this.material;
    this.mesh.isPickable = false;
    this.mesh.setEnabled(false);
  }

  show(picked: Ringed | null): void {
    this.mesh.setEnabled(picked !== null);
    if (!picked) return;
    this.material.emissiveColor = Color3.FromHexString(picked.colour ?? RING_COLOURS.picked);
    this.mesh.position.set(picked.at.x, picked.at.y + RING_LIFT, picked.at.z);
    this.mesh.scaling.set(picked.ring, 1, picked.ring);
  }
}
