import { Color3, Mesh, VertexData } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { InstanceBatch } from "../instanceBatch";
import type { Puff } from "../shots/powder";
import type { PixelCamera } from "./pixelCamera";
import type { PixelMaterials } from "./pixelMaterials";
import { alphaOf, INKED_VERTEX, KIND, NOISE_GLSL } from "./pixelShaders";

/** A puff is drawn this much larger than its width: the ragged edge takes that much away again. */
const LARGER = 1.25;
/** Fire thinner than this isn't drawn any more. */
const BURNT_OUT = 0.2;
/** Fire's colours from its rim to its middle, each from how much heat on, and smoke's from its shaded side to its lit one. */
const FIRE = [[0, "#8f2413"], [0.16, "#d9531e"], [0.36, "#f6a63a"], [0.62, "#fff0b8"]] as const;
/** The heats from which fire is drawn once more, each time this much nearer the viewer, in metres, so that where flames overlap the hotter one shows, and not whichever is nearer. */
const HOTTER = [0, FIRE[2][0], FIRE[3][0]] as const;
const NEARER = 0.4;
const SMOKE = [[0, "#4a4340"], [0.4, "#6d645d"], [0.58, "#928778"], [0.76, "#b8ab96"]] as const;

const colourGlsl = (hex: string) => `vec3(${Color3.FromHexString(hex).asArray().map((share) => share.toFixed(4)).join(", ")})`;
const stepsGlsl = (steps: readonly (readonly [number, string])[], by: string) => steps.map(([from, hex]) => `if (${by} >= ${from.toFixed(2)}) colour = ${colourGlsl(hex)};`).join(" ");

/**
 * A puff's ink: how hot it is, or, below zero, a number of its own; how thick, or for fire how hot the coolest part drawn is; and how many art pixels wide. Every art pixel
 * is one colour or nothing: smoke that thins out shows as a checker first, as pixel art has no half-seen pixels.
 */
const FRAGMENT = `
varying vec2 vUv; varying vec3 vInk;
uniform float across;
${NOISE_GLSL}
void main() {
  vec2 cell = floor(vUv * vInk.b);
  vec2 p = (cell + 0.5) / vInk.b * 2.0 - 1.0;
  vec3 colour = vec3(0.0);
  if (vInk.r > 0.0) {
    float heat = vInk.r * (1.0 - length(p) * 0.85);
    if (length(p) > 1.0 || heat < vInk.g) discard;
    ${stepsGlsl(FIRE, "heat")}
  } else {
    float billow = noise(p * 1.8 - vInk.r * 53.0) * 0.65 + noise(p * 4.5 - vInk.r * 97.0) * 0.35;
    float thick = vInk.g * 1.7 * (1.15 - length(p)) + (billow - 0.5) * 0.7;
    float checker = mod(dot(floor(gl_FragCoord.xy / across), vec2(1.0)), 2.0);
    if (length(p) > 1.0 || thick < 0.2 + checker * 0.2) discard;
    float lit = billow * 0.6 + p.y * 0.22 - p.x * 0.1 + 0.2;
    ${stepsGlsl(SMOKE, "lit")}
  }
  gl_FragColor = vec4(colour, ${alphaOf(KIND.glow)});
}`;

/** Guns' fire and smoke in pixel art: squares of whole art pixels that face the viewer, ragged and in a few flat colours. */
export class PixelPowder {
  private readonly batch: InstanceBatch;

  constructor(scene: Scene, materials: PixelMaterials) {
    const mesh = new Mesh("powder", scene);
    const data = new VertexData();
    data.positions = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0];
    data.normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
    data.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    data.indices = [0, 1, 2, 0, 2, 3];
    data.applyToMesh(mesh);
    mesh.material = materials.keep("powder", { vertexSource: INKED_VERTEX, fragmentSource: FRAGMENT });
    mesh.isPickable = false;
    mesh.isVisible = false;
    this.batch = new InstanceBatch(mesh, { colours: true, settings: false });
  }

  get drawn(): readonly Mesh[] {
    return [this.batch.mesh];
  }

  draw(puffs: readonly Puff[], camera: PixelCamera): void {
    this.batch.begin();
    puffs.forEach(({ at, width, heat, thick }, index) => {
      const spot = camera.spotOf(at);
      const size = Math.max(1, Math.round(width * LARGER * camera.densityAt(spot.depth)));
      const squareAt = (depth: number) => camera.squareAt(Math.round(spot.x - size / 2), Math.round(spot.y - size / 2), depth, size, size);
      if (heat === 0) this.batch.add(squareAt(spot.depth), new Color3(-((index * 0.37) % 1) - 0.01, thick, size));
      else for (const [step, from] of HOTTER.entries()) if (thick > BURNT_OUT && heat >= from) this.batch.add(squareAt(spot.depth - step * NEARER), new Color3(heat, from, size));
    });
    this.batch.finish();
  }

  dispose(): void {
    this.batch.mesh.dispose();
  }
}
