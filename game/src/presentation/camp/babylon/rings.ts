import { Color3, CreateTorus, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { Mesh, Scene } from "@babylonjs/core";

/** How thick a ring is, as a share of its width, how high over the ground it lies, in metres, and its colour round what is picked and what is only pointed at. */
const RING = { thick: 0.06, lift: 0.07, picked: "#ffc65a", pointed: "#b98a4a" } as const;

/** What a ring goes round: where it stands, and how wide the ring is, in metres. */
export interface Ringed {
  readonly at: Vector3;
  readonly ring: number;
}

/** The rings round what is picked and what is pointed at. */
export class Rings {
  private readonly picked: Mesh;
  private readonly pointed: Mesh;

  constructor(scene: Scene) {
    this.picked = ring(scene, "picked", RING.picked);
    this.pointed = ring(scene, "pointed", RING.pointed);
  }

  show(picked: Ringed | null, pointed: Ringed | null): void {
    for (const [mesh, round] of [[this.picked, picked], [this.pointed, pointed]] as const) {
      mesh.setEnabled(round !== null);
      if (!round) continue;
      mesh.position = round.at.add(new Vector3(0, RING.lift, 0));
      mesh.scaling.set(round.ring, 1, round.ring);
    }
  }
}

function ring(scene: Scene, name: string, colour: string): Mesh {
  const mesh = CreateTorus(`camp ring ${name}`, { diameter: 1, thickness: RING.thick, tessellation: 48 }, scene);
  const material = new StandardMaterial(`camp ring ${name}`, scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.FromHexString(colour);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.setEnabled(false);
  return mesh;
}
