import type { Material, Scene, VertexData } from "@babylonjs/core";
import { Color3, Constants, CreateGroundVertexData, CreatePlaneVertexData, Matrix, Mesh, ShaderMaterial } from "@babylonjs/core";
import { InstanceBatch } from "../../battle/babylon/instanceBatch";
import { INKED_VERTEX, NOISE_GLSL } from "../../battle/babylon/pixel/pixelShaders";
import type { Eye } from "../../space/eye";
import type { Shaft } from "./campDrawing";

/** The sheets it is drawn on: how wide and how high they are, and how far behind whoever stands in it the one stands, and before them the other, in metres. */
const SHEETS = { width: 2.4, high: 7, away: 0.4 } as const;
/** How far the light reaches to each side at its foot and at its top, in metres, and how narrow it opens, as a share of that. */
const REACHES = { foot: 1.15, top: 0.5, opens: 0.25 } as const;
/** Over which share of its height it comes out of the ground, how much higher up at its sides, as it lies on the ground in a round, and from where on it fades out at its top. */
const FOOT = { over: 0.05, round: 0.03 } as const;
const TOP_FADES = 0.5;
/** The rays in it: how many of the broad and the fine ones stand side by side, how quickly they change, in a second, and how much of the light is there without them. */
const RAYS = { broad: 3, fine: 9, change: 0.45, between: 0.15 } as const;
/** How much of it lies before whoever stands in it, and on the ground round them, and how high over that, in metres, so that the ground never covers it. */
const BEFORE = 0.22;
const POOL = { bright: 0.6, lift: 0.06 } as const;
/** Where in the picture's height each part of the light's mesh finds itself: it is by that that the shader tells them apart. */
const PARTS = { behind: 0, before: 2, pool: -2 } as const;
/** It is drawn after what else can be seen through, such as light on the ground. */
const LAST = 60;
/** Its colour and how bright it is at its brightest, in ordinary 3D. */
const SOFT = { colour: "#ffb765", brightest: 0.34 } as const;

const float = (value: number) => value.toFixed(3);

/**
 * `shaftAt`: how much light there is at a point of the light's mesh, from 0 to 1. It falls from one spot high up and spreads on
 * the way down, in rays that come and go, and lies on the ground in a round. `how`: how much of it is there, for how many
 * seconds it has been falling, and where, so that no two are alike.
 */
export const SHAFT_GLSL = `
${NOISE_GLSL}
float raysAt(float aside, vec3 how) {
  float moves = how.y * ${float(RAYS.change)};
  float rays = noise(vec2(aside * ${float(RAYS.broad / 2)} + how.z, moves)) * 0.6 + noise(vec2(aside * ${float(RAYS.fine / 2)} - how.z, moves + 5.0)) * 0.6;
  return mix(${float(RAYS.between)}, 1.0, min(1.0, rays * rays * 1.6));
}
float shaftAt(vec2 uv, vec3 how) {
  float opened = mix(${float(REACHES.opens)}, 1.0, how.x);
  float share = how.x;
  if (uv.y < 0.0) {
    vec2 out_ = (vec2(uv.x, uv.y - ${float(PARTS.pool)}) * 2.0 - 1.0) / opened;
    return share * ${float(POOL.bright)} * max(0.0, 1.0 - dot(out_, out_)) * raysAt(out_.x, how);
  }
  float up = uv.y;
  if (up > 1.5) { up -= ${float(PARTS.before)}; share *= ${float(BEFORE)}; }
  float aside = (uv.x - 0.5) * ${float(SHEETS.width)} / (mix(${float(REACHES.foot)}, ${float(REACHES.top)}, up) * opened);
  if (abs(aside) >= 1.0) return 0.0;
  float body = 1.0 - aside * aside;
  float foot = smoothstep(0.0, ${float(FOOT.over)}, up - ${float(FOOT.round)} * (1.0 - sqrt(body)));
  return share * body * raysAt(aside, how) * foot * (1.0 - smoothstep(${float(TOP_FADES)}, 1.0, up));
}`;

/** The shafts of light that fall on people: for each a sheet that stands upright behind them, one before them, both turned to the viewer, and a pool of it on the ground, all in one mesh, made of whatever a look draws light with. */
export class LightShafts {
  private readonly falling: InstanceBatch;
  private readonly viewer: () => Eye;

  /** `material` finds in `vInk` what `shaftAt` takes for `how`. */
  constructor(scene: Scene, viewer: () => Eye, material: Material) {
    this.viewer = viewer;
    const mesh = meshOfLight(scene);
    mesh.isPickable = false;
    mesh.isVisible = false;
    mesh.alphaIndex = LAST;
    mesh.material = material;
    this.falling = new InstanceBatch(mesh, { colours: true, settings: false });
  }

  get mesh(): Mesh {
    return this.falling.mesh;
  }

  show(shafts: readonly Shaft[]): void {
    const { x, z } = this.viewer().at;
    this.falling.begin();
    for (const { at, share, lasted } of shafts) {
      if (share <= 0) continue;
      const turn = Math.atan2(at.x - x, at.z - z);
      this.falling.add(Matrix.RotationY(turn).multiply(Matrix.Translation(at.x, at.y, at.z)), new Color3(share, lasted, at.x + at.z));
    }
    this.falling.finish();
  }
}

/** One shaft's sheets and its pool, over the spot it falls on. */
function meshOfLight(scene: Scene): Mesh {
  const sheet = (away: number, part: number) => {
    const plane = CreatePlaneVertexData({ width: SHEETS.width, height: SHEETS.high });
    plane.transform(Matrix.Translation(0, SHEETS.high / 2, away));
    return inPart(plane, part);
  };
  const pool = CreateGroundVertexData({ width: REACHES.foot * 2, height: REACHES.foot * 2 });
  pool.transform(Matrix.Translation(0, POOL.lift, 0));
  const mesh = new Mesh("light shafts", scene);
  sheet(SHEETS.away, PARTS.behind).merge([inPart(pool, PARTS.pool), sheet(-SHEETS.away, PARTS.before)]).applyToMesh(mesh);
  return mesh;
}

/** Moves what is painted on a part of the mesh to where the shader looks for that part. */
function inPart(shape: VertexData, part: number): VertexData {
  shape.uvs = (shape.uvs ?? []).map((value, index) => (index % 2 === 1 ? value + part : value));
  return shape;
}

/** Light in ordinary 3D: soft, over what is behind it. */
export function softShaft(scene: Scene): ShaderMaterial {
  const fragmentSource = `
    varying vec2 vUv; varying vec3 vInk;
    uniform vec3 ownColour;
    ${SHAFT_GLSL}
    void main() { gl_FragColor = vec4(ownColour, shaftAt(vUv, vInk) * ${float(SOFT.brightest)}); }`;
  const material = new ShaderMaterial("light shafts", scene, { vertexSource: INKED_VERTEX, fragmentSource }, { attributes: ["position", "uv"], uniforms: ["world", "viewProjection", "ownColour"], needAlphaBlending: true });
  material.setColor3("ownColour", Color3.FromHexString(SOFT.colour).toLinearSpace());
  material.alphaMode = Constants.ALPHA_ADD;
  material.backFaceCulling = false;
  return material;
}
