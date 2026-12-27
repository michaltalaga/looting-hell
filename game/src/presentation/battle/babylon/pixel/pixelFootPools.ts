import { Color3, Matrix, MeshBuilder } from "@babylonjs/core";
import type { Mesh, Scene } from "@babylonjs/core";
import type { FootLight } from "../../footLight";
import { reachOf } from "../../footLight";
import { InstanceBatch } from "../instanceBatch";
import { lyingOn } from "../leaning";
import type { PixelMaterials } from "./pixelMaterials";
import { INKED_VERTEX } from "./pixelShaders";

/** How far from a fighter's middle their light reaches, in metres, at its full strength and as it goes out. */
const REACH = { full: 1.2, out: 0.65 };
/** How far above the ground the light lies, so the ground never covers it. */
const LIFT = 0.02;
/** The rings of a light, from its middle out: how far each reaches, as a share of the whole, and how bright it is, as a share of its colour. */
const RINGS = [
  [0.42, 0.36],
  [0.7, 0.22],
  [1, 0.1],
] as const;

/** Adds its colour to the ground in a few flat rings, and leaves alone what the ground says it is. */
const POOL_FRAGMENT = `
varying vec2 vUv; varying vec3 vInk;
void main() {
  float out_ = length(vUv * 2.0 - 1.0);
  float bright = ${RINGS.map(([reach, bright]) => `out_ < ${reach.toFixed(2)} ? ${bright.toFixed(2)} : `).join("")}0.0;
  if (bright == 0.0) discard;
  gl_FragColor = vec4(vInk, bright);
}`;

/** The light that fighters stand in, in flat rings on the ground round their feet. */
export class PixelFootPools {
  private readonly pools: InstanceBatch;

  constructor(scene: Scene, materials: PixelMaterials) {
    const mesh = MeshBuilder.CreateGround("foot light", { width: 2, height: 2 }, scene);
    mesh.material = materials.keep("foot light", { vertexSource: INKED_VERTEX, fragmentSource: POOL_FRAGMENT }, { adds: true });
    mesh.isPickable = false;
    mesh.isVisible = false;
    this.pools = new InstanceBatch(mesh, { colours: true, settings: false });
  }

  get drawn(): readonly Mesh[] {
    return [this.pools.mesh];
  }

  draw(lights: readonly FootLight[]): void {
    this.pools.begin();
    for (const light of lights) {
      const { at, rise, colour, strength } = light;
      const reach = reachOf(light, REACH);
      this.pools.add(Matrix.Scaling(reach, 1, reach).multiply(lyingOn(at, rise, LIFT)), Color3.FromHexString(colour).toLinearSpace().scale(strength));
    }
    this.pools.finish();
  }

  dispose(): void {
    this.pools.mesh.dispose();
  }
}
