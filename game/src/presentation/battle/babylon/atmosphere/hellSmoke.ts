import { Color3, Effect, Mesh, MeshBuilder, ShaderMaterial } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";

const SHADER = "hellSmoke";
/** A whole turn of the smoke's drift, in seconds, after which its clock starts again; long enough for no one to see it. */
const CLOCK_TURN = 3600;
const SEGMENTS = 16;

/** The smoke's colours from its darkest to where the fire shows through, brighter than they come out: the grading darkens them. */
const SMOKE = ["#26151b", "#30181c", "#451b1d", "#61241c", "#92401c"] as const;

/** A colour as a shader reads it, in linear light. */
function colour(hex: string): string {
  const { r, g, b } = Color3.FromHexString(hex).toLinearSpace();
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
}

const VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vWay;
void main() {
  vWay = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

/** The pixel looks' smoke (pixelPicture.ts), without their steps: slow smoke lit from far below. */
const FRAGMENT = `
precision highp float;
varying vec3 vWay;
uniform float time;
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 low = vec4(hash(i), hash(i + vec3(1, 0, 0)), hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)));
  vec4 high = vec4(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)));
  vec4 near = mix(low, high, f.z);
  vec2 row = mix(near.xz, near.yw, f.x);
  return mix(row.x, row.y, f.y);
}
void main() {
  vec3 way = normalize(vWay);
  // Billows bent by slower ones, so they curl; then wisps, finer and quicker the smaller they are.
  vec3 slow = way * vec3(4.0, 7.0, 4.0) - vec3(0.0, time * 0.04, 0.0);
  vec3 curl = vec3(noise(slow + 11.0), noise(slow + 23.0), noise(slow + 37.0)) * 1.8;
  vec3 at = way * vec3(6.0, 9.0, 6.0) + curl - vec3(0.0, time * 0.08, 0.0);
  float glow = noise(at) * 0.5 + noise(at * 2.3 + 3.0) * 0.27 + noise(at * 5.1 - vec3(0.0, time * 0.1, 0.0)) * 0.15 + noise(at * 11.0) * 0.08;
  vec3 c = mix(${colour(SMOKE[0])}, ${colour(SMOKE[1])}, smoothstep(0.30, 0.42, glow));
  c = mix(c, ${colour(SMOKE[2])}, smoothstep(0.42, 0.54, glow));
  c = mix(c, ${colour(SMOKE[3])}, smoothstep(0.54, 0.65, glow));
  c = mix(c, ${colour(SMOKE[4])}, smoothstep(0.65, 0.80, glow));
  gl_FragColor = vec4(c, 1.0);
}`;

/** Hell all round the board, above and below: slow smoke with fire glowing through it from far away. */
export class HellSmoke {
  private readonly dome: Mesh;
  private readonly material: ShaderMaterial;
  private time = 0;

  constructor(scene: Scene) {
    Effect.ShadersStore[`${SHADER}VertexShader`] = VERTEX;
    Effect.ShadersStore[`${SHADER}FragmentShader`] = FRAGMENT;
    // Drawn as if it were see-through, so after the board: only the smoke that shows past it costs anything.
    this.material = new ShaderMaterial(SHADER, scene, SHADER, { attributes: ["position"], uniforms: ["worldViewProjection", "time"], needAlphaBlending: true });
    this.material.backFaceCulling = false;
    this.material.setFloat("time", 0);
    this.dome = MeshBuilder.CreateSphere("hell smoke", { diameter: 2, segments: SEGMENTS, sideOrientation: Mesh.BACKSIDE }, scene);
    this.dome.material = this.material;
    this.dome.infiniteDistance = true;
    this.dome.isPickable = false;
    this.dome.applyFog = false;
    // Before everything else see-through: sparks, smoke and the lit cells.
    this.dome.alphaIndex = 0;
  }

  /** Makes it this big round the camera, in metres: inside the camera's far limit. */
  resize(radius: number): void {
    this.dome.scaling.setAll(radius);
  }

  setShown(isShown: boolean): void {
    this.dome.setEnabled(isShown);
  }

  update(seconds: number): void {
    this.time = (this.time + seconds) % CLOCK_TURN;
    this.material.setFloat("time", this.time);
  }

  dispose(): void {
    this.dome.dispose();
    this.material.dispose();
  }
}
