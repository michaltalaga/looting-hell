import type { Scene } from "@babylonjs/core";
import { Color3, Constants, CreatePlane, Matrix, Mesh, ShaderMaterial, Vector2, Vector4 } from "@babylonjs/core";
import { NOISE_GLSL } from "../../battle/babylon/pixel/pixelShaders";
import type { Eye } from "../../space/eye";
import { Vector3 } from "../../space/vector3";
import type { Vapour } from "../campEngine";

/** The cold light a soul is made of. */
export const VAPOUR_COLOUR = "#b4d2d6";
/** The sheet it is drawn on: how far it reaches past the body's ends and under them, how high up, and how far before the body it stands, so that whoever bends over that is behind it, in metres. */
const SHEET = { past: 0.5, under: 0.12, high: 2.3, before: 0.55 } as const;
/** How many threads come off the body, how far they rise in all, in metres, and how thick each is where it comes off and how much thicker for each metre up. */
const THREADS = { count: 9, rise: 3.3, thick: 0.012, spreads: 0.024 } as const;
/** The last thread begins this late, and from when on no more comes off the body, as shares of the time it takes. */
const LAST_BEGINS = 0.22;
const DRY_FROM = 0.4;
const BRIGHTEST = 0.36;

const float = (value: number) => value.toFixed(3);

export const VAPOUR_UNIFORMS = ["ends", "size", "share"] as const;
/**
 * `vapourAt`: how thick the vapour is at a point of its sheet, from 0 to 1. Threads of it come off the whole length of the
 * body, most of it off the middle, one after another; they rise, sway, spread and are gone before they are much higher than
 * somebody standing. At last the body is dry, and what still hangs over it follows.
 */
export const VAPOUR_GLSL = `
uniform vec4 ends; uniform vec2 size; uniform float share;
${NOISE_GLSL}
float vapourAt(vec2 uv) {
  vec2 at = vec2((uv.x - 0.5) * size.x, uv.y * size.y);
  float all = 0.0;
  for (int i = 0; i < ${THREADS.count}; i++) {
    float own = float(i) * 7.31;
    float along = (float(i) + 0.2 + 0.6 * hash(vec2(own, 1.0))) / ${float(THREADS.count)};
    float over = at.y - mix(ends.y, ends.w, along);
    if (over <= 0.0) continue;
    float risen = (share - ${float(LAST_BEGINS)} * hash(vec2(own, 2.0))) * ${float(THREADS.rise)} * (0.75 + 0.4 * hash(vec2(own, 3.0)));
    if (over >= risen) continue;
    float sway = (noise(vec2((over - risen * 0.8) * 1.5, own)) - 0.5) * over * 0.55 + (noise(vec2((over - risen) * 4.0, own + 3.0)) - 0.5) * over * 0.2;
    float aside = (at.x - mix(ends.x, ends.z, along) * (1.0 - over * 0.12) - sway) / (${float(THREADS.thick)} + ${float(THREADS.spreads)} * over);
    // Two strands wind about each other in each.
    float wound = 1.3 * sin((over - risen) * 5.0 + own);
    float strands = exp(-(aside - wound) * (aside - wound) * 1.6) + 0.7 * exp(-(aside + wound) * (aside + wound) * 1.6);
    float dry = (share - ${float(DRY_FROM)} - 0.2 * hash(vec2(own, 4.0))) * ${float(THREADS.rise)};
    all += strands
      * (1.0 - 0.45 * abs(along * 2.0 - 1.0))
      * (0.15 + 0.95 * noise(vec2((over - risen) * 2.6, own + 5.0)))
      * smoothstep(0.0, 0.12, over)
      * smoothstep(0.0, 0.5, risen - over)
      * smoothstep(dry - 0.35, dry + 0.35, over)
      * (1.0 - smoothstep(0.1, ${float(SHEET.high - 0.5)}, over));
  }
  return min(1.0, all) * (1.0 - smoothstep(0.75, 1.0, share));
}`;

/** The vapour that comes off a body: one sheet that stands over it and turns to the viewer, made of whatever a look draws light with. */
export class VapourSheet {
  readonly mesh: Mesh;
  private readonly material: ShaderMaterial;
  private readonly viewer: () => Eye;

  constructor(scene: Scene, viewer: () => Eye, material: ShaderMaterial) {
    this.viewer = viewer;
    this.material = material;
    this.mesh = CreatePlane("vapour", { size: 1 }, scene);
    this.mesh.bakeTransformIntoVertices(Matrix.Translation(0, 0.5, 0));
    this.mesh.billboardMode = Mesh.BILLBOARDMODE_Y;
    this.mesh.isPickable = false;
    this.mesh.material = material;
    this.show(null);
  }

  show(vapour: Vapour | null): void {
    this.mesh.isVisible = vapour !== null && vapour.share > 0 && vapour.share < 1;
    if (!vapour || !this.mesh.isVisible) return;
    const { ahead } = this;
    const stands = Vector3.Center(...vapour.off).subtract(ahead.scale(SHEET.before));
    const [left, right] = vapour.off.map((end) => this.onSheet(end, stands)).toSorted((a, b) => a.x - b.x) as [Vector2, Vector2];
    const foot = Math.min(left.y, right.y) - SHEET.under;
    const size = new Vector2(right.x - left.x + SHEET.past * 2, SHEET.high);
    this.mesh.position.set(stands.x, stands.y + foot, stands.z);
    this.mesh.scaling.set(size.x, size.y, 1);
    this.material.setVector4("ends", new Vector4(left.x, left.y - foot, right.x, right.y - foot));
    this.material.setVector2("size", size);
    this.material.setFloat("share", vapour.share);
  }

  /** The way the viewer looks, over the ground. */
  private get ahead(): Vector3 {
    const { turn } = this.viewer();
    return new Vector3(Math.sin(turn), 0, Math.cos(turn));
  }

  /** Where the viewer sees something on an upright sheet that stands there and faces them: how far to its right and how far over it, in metres. */
  private onSheet(spot: Vector3, stands: Vector3): Vector2 {
    const { ahead } = this;
    const eye = Vector3.of(this.viewer().at);
    const way = spot.subtract(eye);
    const seen = eye.add(way.scale(Vector3.Dot(stands.subtract(eye), ahead) / Vector3.Dot(way, ahead))).subtract(stands);
    return new Vector2(seen.x * ahead.z - seen.z * ahead.x, seen.y);
  }
}

/** The vapour in ordinary 3D: soft light over what is behind it. */
export function softVapour(scene: Scene): ShaderMaterial {
  const vertexSource = `
    attribute vec3 position; attribute vec2 uv;
    uniform mat4 worldViewProjection;
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = worldViewProjection * vec4(position, 1.0); }`;
  const fragmentSource = `
    varying vec2 vUv;
    uniform vec3 ownColour;
    ${VAPOUR_GLSL}
    void main() { gl_FragColor = vec4(ownColour, vapourAt(vUv) * ${float(BRIGHTEST)}); }`;
  const material = new ShaderMaterial("vapour", scene, { vertexSource, fragmentSource }, { attributes: ["position", "uv"], uniforms: ["worldViewProjection", "ownColour", ...VAPOUR_UNIFORMS], needAlphaBlending: true });
  material.setColor3("ownColour", Color3.FromHexString(VAPOUR_COLOUR).toLinearSpace());
  material.alphaMode = Constants.ALPHA_ADD;
  material.backFaceCulling = false;
  return material;
}
