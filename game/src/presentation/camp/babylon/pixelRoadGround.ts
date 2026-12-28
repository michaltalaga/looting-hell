import type { Material, Scene, VertexData } from "@babylonjs/core";
import { Mesh } from "@babylonjs/core";
import { LiquidView } from "../../battle/babylon/liquid/liquidView";
import type { PixelLand } from "../../battle/babylon/pixel/pixelLand";
import type { PixelMaterials } from "../../battle/babylon/pixel/pixelMaterials";
import { TEXELS_PER_METRE } from "../../battle/babylon/pixel/pixelMaterials";
import type { Tones } from "../../battle/babylon/pixel/pixelShaders";
import { alphaOf, KIND, LIGHT_GLSL, NOISE_GLSL, OKLAB_GLSL, SHINES_BELOW, SOLID_VERTEX, tonesGlsl } from "../../battle/babylon/pixel/pixelShaders";
import { coverIndex, TEXELS_GLSL } from "../../battle/babylon/pixel/pixelTexels";
import type { Opening } from "../campEngine";
import { asideAt, burntAt, cobbledAt, grassAt, OVER, wetAt } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import { campStream, WATER_LEVEL } from "./campStream";
import { OpenableGround } from "./groundOpenings";
import { roadway, wholeGround } from "./groundSheets";

/** The light on slopes: the hill and the valley's sides fall away from it a step at a time; level ground keeps its own colours. */
const SLOPE_TONES: Tones = [
  [-2, -0.09, 0.003, -0.012],
  [0.2, -0.045, 0.002, -0.006],
  [0.46, 0, 0, 0],
  [0.8, 0.03, -0.001, 0.006],
];
/** The valley's sides sink into the dark in so many steps, each darker by so much (Oklab). */
const SIDES = { steps: 5, darker: 0.032 } as const;
/** The net the ground's height is told by, for shadows: from here to here, in metres, its lines a metre apart. */
const NET = { x: [-72, 50], z: [-36, 90] } as const;

const LAND_VERTEX = SOLID_VERTEX.replace("varying vec2 vUv;", "varying vec2 vUv;\nattribute vec4 color;\nvarying vec4 vLies;").replace("vUv = uv;", "vUv = uv;\n  vLies = color;");

/** What both the ground and the road over it need: a texel of a cover, as coarse as the picture shows it there, and a point's colour in the light. */
const LAND_GLSL = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec4 vLies;
uniform sampler2D covers;
${TEXELS_GLSL}
${OKLAB_GLSL}
${LIGHT_GLSL}
${NOISE_GLSL}
${tonesGlsl(SLOPE_TONES)}
/** Far ground is shown in coarser and coarser patterns, or it would be a rush of single pixels: so many halvings coarser is the finer of the two shown here, and so much of the next one is in it. */
int finer;
float ofNext;
void lookAtLand() {
  lookAt(vAt.xz * ${TEXELS_PER_METRE.toFixed(1)});
  float level = clamp(log2(max(sqrt(length(rightward) * length(upward)), 1.0)) - 0.3, 0.0, 4.0);
  finer = int(level);
  ofNext = fract(level);
}
vec4 coverSeen(int cover) {
  vec4 own = tileSeen(covers, cover, finer);
  if (ofNext == 0.0) return own;
  vec4 next = tileSeen(covers, cover, finer + 1);
  return vec4(mix(own.rgb, next.rgb, ofNext), ofNext < 0.5 ? own.a : next.a);
}
float clumps(vec2 at) { return noise(at / 9.0) * 0.55 + noise(at / 3.0 + 40.0) * 0.45; }
/** From 0 to 1, in ragged clumps: where one cover gives way to another. */
float ragged() { return mix(clumps(middle / float(1 << finer)), clumps(middle / float(2 << finer)), ofNext); }
vec4 lit(vec4 own, float upTheSide) {
  if (own.a < ${SHINES_BELOW}) return vec4(fromLab(shining(toLab(own.rgb), vAt)), ${alphaOf(KIND.ground)});
  vec3 lab = toLab(own.rgb) + toneOf(dot(normalize(vNormal), sun));
  lab.x = max(lab.x - ${SIDES.darker.toFixed(3)} * floor(upTheSide * ${SIDES.steps.toFixed(1)} + ragged()), 0.1);
  return vec4(fromLab(underNight(lab, lampSteps(vAt, checkered()))), ${alphaOf(KIND.ground)});
}`;

/** The ground: mud, wet mud, burnt earth and dead grass, by how much of each a corner carries. */
const GROUND_FRAGMENT = `${LAND_GLSL}
void main() {
  lookAtLand();
  float edge = 0.2 + 0.6 * ragged();
  int cover = vLies.z > edge ? ${coverIndex("withered")} : vLies.y > edge ? ${coverIndex("scorched")} : vLies.x > edge ? ${coverIndex("bog")} : ${coverIndex("mud")};
  gl_FragColor = lit(coverSeen(cover), vLies.w);
}`;

/** The road: cobbles, worn away in clumps at its edges. */
const ROAD_FRAGMENT = `${LAND_GLSL}
void main() {
  lookAtLand();
  if (vLies.w < 0.2 + 0.6 * ragged()) discard;
  vec4 own = coverSeen(${coverIndex("cobble")});
  own.rgb *= 1.0 - 0.35 * vLies.y;
  gl_FragColor = lit(own, 0.0);
}`;

/** The camp's ground in pixel art: the same land as in ordinary 3D, in the battle's pixel tiles. */
export class PixelRoadGround {
  readonly drawn: readonly Mesh[];
  private readonly land: OpenableGround;

  constructor(scene: Scene, plan: RoadPlan, materials: PixelMaterials) {
    const material = (name: string, fragmentSource: string) => {
      const made = materials.keep(name, { vertexSource: LAND_VERTEX, fragmentSource }, { attributes: ["color"], samplers: ["covers"] });
      made.setTexture("covers", materials.covers());
      return made;
    };
    const stream = new LiquidView(scene, (kind) => materials.liquid(kind));
    stream.show(campStream());
    this.land = laid(scene, "camp ground", wholeGround(plan, OVER.mud, (at) => [wetAt(at), burntAt(at), grassAt(plan, at), asideAt(at)]), material("camp ground", GROUND_FRAGMENT));
    const road = laid(scene, "camp road", roadway(plan, OVER.road, (at) => [0, burntAt(at), 0, cobbledAt(plan, at)]), material("camp road", ROAD_FRAGMENT));
    this.drawn = [this.land.mesh, road.mesh, ...stream.drawn];
  }

  /** Has the ground beside the road be open here, and nowhere else. */
  open(openings: readonly Opening[]): void {
    this.land.open(openings);
  }
}

/** How high the ground lies all over the camp, or the water over it, for shadows to fall on. */
export function landOf(plan: RoadPlan): PixelLand {
  const [left, right] = NET.x;
  const [near, far] = NET.z;
  const columns = right - left + 1;
  const heights = Float32Array.from({ length: columns * (far - near + 1) }, (_, index) => Math.max(plan.heightAt({ x: left + (index % columns), z: near + Math.floor(index / columns) }), WATER_LEVEL));
  return { from: { x: left, z: near }, apart: 1, columns, heights };
}

function laid(scene: Scene, name: string, data: VertexData, material: Material): OpenableGround {
  const mesh = new Mesh(name, scene);
  const ground = new OpenableGround(mesh, data);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.freezeWorldMatrix();
  return ground;
}
