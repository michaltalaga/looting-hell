import { CreatePlane, Matrix, Mesh, ShaderMaterial, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";

/** A tongue of flame: how wide and tall its sheet is, in metres, where it stands from the fire's middle, and how far its flicker runs ahead of the others', so no two flicker alike. */
interface Tongue {
  readonly width: number;
  readonly height: number;
  readonly offset: Vector3;
  readonly start: number;
}

/** What burns in the gate's throat: sheets of flame one behind another, the furthest the tallest. */
export const THROAT_FIRE: readonly Tongue[] = [
  { width: 7.6, height: 9.6, offset: new Vector3(0.3, 0, 1.6), start: 0 },
  { width: 5.4, height: 6.6, offset: new Vector3(-1.9, 0, 0.8), start: 3.7 },
  { width: 5, height: 5.8, offset: new Vector3(2, 0, 0.6), start: 7.1 },
  { width: 4, height: 3.8, offset: new Vector3(-0.2, 0, 0), start: 11.3 },
];

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUV;
void main() {
  vUV = uv;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

/**
 * Fire drawn on a sheet that turns to face the camera: a shape that narrows to a tip, its edge and top eaten away by
 * noise rising through it, so it splits into tongues that lick upward and flicker. Hotter parts are yellow and white,
 * cooler ones orange and red.
 */
const FRAGMENT = `
precision highp float;
varying vec2 vUV;
uniform float time;
uniform float start;

// How fast the noise rises through the flame, and how finely it is grained across and up.
const float RISE = 2.2;
const vec2 GRAIN = vec2(4.0, 3.0);
// How wide the flame is at its foot, as a share of its sheet, and how quickly it narrows going up.
const float FOOT = 0.46;
const float NARROWING = 0.6;
// How far the noise sways the flame sideways at its top, and how much of the top it eats away.
const float SWAY = 0.35;
const float EATEN = 0.9;
// How hot the flame burns overall, and how far up from its foot it fades in.
const float HEAT = 1.8;
const float FOOT_FADE = 0.06;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), u.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    sum += weight * noise(p);
    p *= 2.0;
    weight *= 0.5;
  }
  return sum;
}

void main() {
  float up = vUV.y;
  float n = fbm(vec2(vUV.x * GRAIN.x + start, up * GRAIN.y - (time + start) * RISE));
  float halfWidth = FOOT * (1.0 - pow(up, NARROWING));
  float across = abs(vUV.x - 0.5 + (n - 0.5) * SWAY * up) / max(halfWidth, 0.001);
  float heat = (1.0 - across) - n * EATEN * up;
  heat = clamp(heat * HEAT, 0.0, 1.0) * smoothstep(0.0, FOOT_FADE, up);
  vec3 colour = mix(vec3(0.75, 0.12, 0.02), vec3(1.0, 0.5, 0.08), smoothstep(0.0, 0.35, heat));
  colour = mix(colour, vec3(1.0, 0.85, 0.35), smoothstep(0.35, 0.7, heat));
  colour = mix(colour, vec3(1.0, 0.98, 0.82), smoothstep(0.7, 1.0, heat));
  gl_FragColor = vec4(colour, smoothstep(0.02, 0.25, heat));
}`;

/** A fire of licking flames at `at`; what it returns moves them on by so many seconds. */
export function lickingFlames(scene: Scene, at: Vector3, tongues: readonly Tongue[]): (seconds: number) => void {
  const sheets = tongues.map((tongue, index) => {
    const flame = CreatePlane(`camp flame ${index}`, { width: tongue.width, height: tongue.height }, scene);
    // Its foot stays on the fire as it turns to face the camera.
    flame.bakeTransformIntoVertices(Matrix.Translation(0, tongue.height / 2, 0));
    flame.position = at.add(tongue.offset);
    flame.billboardMode = Mesh.BILLBOARDMODE_Y;
    flame.isPickable = false;
    flame.applyFog = false;
    // Over the ground, under whatever smoke and sparks fly before it.
    flame.alphaIndex = 20 + index;
    const material = new ShaderMaterial(`camp flame ${index}`, scene, { vertexSource: VERTEX, fragmentSource: FRAGMENT }, { attributes: ["position", "uv"], uniforms: ["worldViewProjection", "time", "start"], needAlphaBlending: true });
    material.backFaceCulling = false;
    material.setFloat("start", tongue.start);
    flame.material = material;
    return material;
  });
  let time = 0;
  return (seconds) => {
    time += seconds;
    for (const material of sheets) material.setFloat("time", time);
  };
}
