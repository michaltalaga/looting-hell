import { Color3, Constants, Matrix, MeshBuilder, StandardMaterial } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { FootLight } from "../footLight";
import { reachOf } from "../footLight";
import { poolSpot } from "./atmosphere/softSpots";
import { InstanceBatch } from "./instanceBatch";
import { lyingOn } from "./leaning";

/** How far from a fighter's middle their light reaches, in metres, at its full strength and as it goes out. */
const REACH = { full: 1.35, out: 0.85 };
/** How bright a light is in its middle, as a share of its colour. */
const BRIGHTEST = 0.42;
/** How far above the ground the light lies, so the ground never covers it. */
const LIFT = 0.03;

/** The light that fighters stand in, soft on the ground round their feet. */
export class FootPools {
  private readonly pools: InstanceBatch;

  constructor(scene: Scene) {
    const mesh = MeshBuilder.CreateGround("foot light", { width: 2, height: 2 }, scene);
    const light = new StandardMaterial("foot light", scene);
    light.disableLighting = true;
    light.diffuseColor = Color3.Black();
    // Each instance's colour multiplies this.
    light.emissiveColor = Color3.White();
    light.opacityTexture = poolSpot(scene);
    light.alphaMode = Constants.ALPHA_ADD;
    light.fogEnabled = false;
    mesh.material = light;
    mesh.isPickable = false;
    mesh.isVisible = false;
    this.pools = new InstanceBatch(mesh, { colours: true, settings: false });
  }

  draw(lights: readonly FootLight[]): void {
    this.pools.begin();
    for (const light of lights) {
      const { at, rise, colour, strength } = light;
      const reach = reachOf(light, REACH);
      this.pools.add(Matrix.Scaling(reach, 1, reach).multiply(lyingOn(at, rise, LIFT)), Color3.FromHexString(colour).toLinearSpace().scale(BRIGHTEST * strength));
    }
    this.pools.finish();
  }

  dispose(): void {
    this.pools.mesh.dispose(false, true);
  }
}
