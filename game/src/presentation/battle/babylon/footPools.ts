import type { Material, Mesh, Scene } from "@babylonjs/core";
import { Color3, Constants, MeshBuilder, StandardMaterial } from "@babylonjs/core";
import { Matrix } from "../../space/matrix";
import type { FootLight } from "../footLight";
import { reachOf } from "../footLight";
import { lyingOn } from "../ground/leaning";
import { poolSpot } from "./atmosphere/softSpots";
import { InstanceBatch } from "./instanceBatch";

/** How the light at fighters' feet looks: a square on the ground drawn with this material, in the colour each light has. */
export interface FootPoolLook {
  readonly material: Material;
  /** How far from a fighter's middle their light reaches, in metres, at its full strength and as it goes out. */
  readonly reach: { readonly full: number; readonly out: number };
  /** How bright a light is, as a share of its colour. */
  readonly brightest: number;
  /** How far above the ground the light lies, so the ground never covers it. */
  readonly lift: number;
}

/** The light that fighters stand in, on the ground round their feet. */
export class FootPools {
  private readonly pools: InstanceBatch;
  private readonly look: FootPoolLook;

  constructor(scene: Scene, look: FootPoolLook) {
    this.look = look;
    const mesh = MeshBuilder.CreateGround("foot light", { width: 2, height: 2 }, scene);
    mesh.material = look.material;
    mesh.isPickable = false;
    mesh.isVisible = false;
    this.pools = new InstanceBatch(mesh, { colours: true, settings: false });
  }

  get drawn(): readonly Mesh[] {
    return [this.pools.mesh];
  }

  draw(lights: readonly FootLight[]): void {
    const { reach, brightest, lift } = this.look;
    this.pools.begin();
    for (const light of lights) {
      const { at, rise, colour, strength } = light;
      const far = reachOf(light, reach);
      this.pools.add(Matrix.Scaling(far, 1, far).multiply(lyingOn(at, rise, lift)), Color3.FromHexString(colour).toLinearSpace().scale(brightest * strength));
    }
    this.pools.finish();
  }

  /** The material goes with the scene. */
  dispose(): void {
    this.pools.mesh.dispose();
  }
}

/** A light that is soft at its edge. */
export function softPools(scene: Scene): FootPoolLook {
  const light = new StandardMaterial("foot light", scene);
  light.disableLighting = true;
  light.diffuseColor = Color3.Black();
  // Each instance's colour multiplies this.
  light.emissiveColor = Color3.White();
  light.opacityTexture = poolSpot(scene);
  light.alphaMode = Constants.ALPHA_ADD;
  light.fogEnabled = false;
  return { material: light, reach: { full: 1.7, out: 0.85 }, brightest: 0.52, lift: 0.03 };
}
