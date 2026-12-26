import { Color3, CreateTorus, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { Mesh, Scene } from "@babylonjs/core";
import type { Ringed } from "./campDrawing";

/** The colour of the ring round what is picked, round a villager who is, as they aren't the player's, and round what is only pointed at. */
export const RING_COLOURS = { picked: "#ffc65a", villager: "#93d3a6", pointed: "#b98a4a" } as const;
/** How high over the ground a ring lies, in metres: over the road's cobbles too. */
export const RING_LIFT = 0.07;
/** How thick a ring is, as a share of its width. */
const THICK = 0.06;

/** The rings round what is picked and what is pointed at. */
export class Rings {
  private readonly picked: Ring;
  private readonly pointed: Ring;

  constructor(scene: Scene) {
    this.picked = ring(scene, "picked", RING_COLOURS.picked);
    this.pointed = ring(scene, "pointed", RING_COLOURS.pointed);
  }

  show(picked: Ringed | null, pointed: Ringed | null): void {
    for (const [{ mesh, material, colour }, round] of [[this.picked, picked], [this.pointed, pointed]] as const) {
      mesh.setEnabled(round !== null);
      if (!round) continue;
      material.emissiveColor = Color3.FromHexString(round.colour ?? colour);
      mesh.position = round.at.add(new Vector3(0, RING_LIFT, 0));
      mesh.scaling.set(round.ring, 1, round.ring);
    }
  }
}

/** A ring, and the colour it has unless what it goes round has one of its own. */
interface Ring {
  readonly mesh: Mesh;
  readonly material: StandardMaterial;
  readonly colour: string;
}

function ring(scene: Scene, name: string, colour: string): Ring {
  const mesh = CreateTorus(`camp ring ${name}`, { diameter: 1, thickness: THICK, tessellation: 48 }, scene);
  const material = new StandardMaterial(`camp ring ${name}`, scene);
  material.disableLighting = true;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.setEnabled(false);
  return { mesh, material, colour };
}
