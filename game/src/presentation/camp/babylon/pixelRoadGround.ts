import { Mesh } from "@babylonjs/core";
import type { Material, Scene, VertexData } from "@babylonjs/core";
import { LiquidView } from "../../battle/babylon/liquid/liquidView";
import type { PixelLand } from "../../battle/babylon/pixel/pixelLand";
import type { PixelMaterials } from "../../battle/babylon/pixel/pixelMaterials";
import { TEXELS_PER_METRE } from "../../battle/babylon/pixel/pixelMaterials";
import { alphaOf, KIND, LIGHT_GLSL, NOISE_GLSL, OKLAB_GLSL, SHINES_BELOW, SOLID_VERTEX, tonesGlsl } from "../../battle/babylon/pixel/pixelShaders";
import type { Tones } from "../../battle/babylon/pixel/pixelShaders";
import { coverIndex, TEXELS_GLSL } from "../../battle/babylon/pixel/pixelTexels";
import type { RoadPlan } from "../road/roadPlan";
import { campStream } from "./campStream";
import { asideAt, burntAt, cobbledAt, grassAt, OVER, roadway, wetAt, wholeGround } from "./roadLand";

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
/** How many halvings coarser the ground's texels are here, so that far ground isn't a rush of single pixels. */
int coarser() {
  float span = sqrt(length(rightward) * length(upward));
  return clamp(int(floor(max(log2(max(span, 1.0)) - 0.3, 0.0))), 0, 4);
}
/** From 0 to 1, in ragged clumps: where one cover gives way to another. */
float ragged(vec2 texel) { return noise(texel / 9.0) * 0.55 + noise(texel / 3.0 + 40.0) * 0.45; }
vec4 lit(vec4 own, ivec2 texel, float upTheSide) {
  float checker = float((texel.x + texel.y) & 1) - 0.5;
  if (own.a < ${SHINES_BELOW}) return vec4(fromLab(shining(toLab(own.rgb), vAt)), ${alphaOf(KIND.ground)});
  vec3 lab = toLab(own.rgb) + toneOf(dot(normalize(vNormal), sun));
  lab.x = max(lab.x - ${SIDES.darker.toFixed(3)} * floor(upTheSide * ${SIDES.steps.toFixed(1)} + ragged(vec2(texel))), 0.1);
  return vec4(fromLab(underNight(lab, lampSteps(vAt, checker))), ${alphaOf(KIND.ground)});
}`;

/** The ground: mud, wet mud, burnt earth and dead grass, by how much of each a corner carries. */
const GROUND_FRAGMENT = `${LAND_GLSL}
void main() {
  lookAt(vAt.xz * ${TEXELS_PER_METRE.toFixed(1)});
  int level = coarser();
  ivec2 texel = middleTexel(level);
  float edge = 0.2 + 0.6 * ragged(vec2(texel << level));
  int cover = vLies.z > edge ? ${coverIndex("withered")} : vLies.y > edge ? ${coverIndex("scorched")} : vLies.x > edge ? ${coverIndex("bog")} : ${coverIndex("mud")};
  gl_FragColor = lit(tileSeen(covers, cover, level), texel, vLies.w);
}`;

/** The road: cobbles, worn away in clumps at its edges. */
const ROAD_FRAGMENT = `${LAND_GLSL}
void main() {
  lookAt(vAt.xz * ${TEXELS_PER_METRE.toFixed(1)});
  int level = coarser();
  ivec2 texel = middleTexel(level);
  if (vLies.w < 0.2 + 0.6 * ragged(vec2(texel << level))) discard;
  vec4 own = tileSeen(covers, ${coverIndex("cobble")}, level);
  own.rgb *= 1.0 - 0.35 * vLies.y;
  gl_FragColor = lit(own, texel, 0.0);
}`;

/** The camp's ground in pixel art: the same land as in ordinary 3D, in the battle's pixel tiles. */
export class PixelRoadGround {
  readonly drawn: readonly Mesh[];

  constructor(scene: Scene, plan: RoadPlan, materials: PixelMaterials) {
    const material = (name: string, fragmentSource: string) => {
      const made = materials.keep(name, { vertexSource: LAND_VERTEX, fragmentSource }, { attributes: ["color"], samplers: ["covers"] });
      made.setTexture("covers", materials.covers());
      return made;
    };
    const stream = new LiquidView(scene, (kind) => materials.liquid(kind));
    stream.show(campStream());
    this.drawn = [
      laid(scene, "camp ground", wholeGround(plan, OVER.mud, (at) => [wetAt(at), burntAt(at), grassAt(plan, at), asideAt(at)]), material("camp ground", GROUND_FRAGMENT)),
      laid(scene, "camp road", roadway(plan, OVER.road, (at) => [0, burntAt(at), 0, cobbledAt(plan, at)]), material("camp road", ROAD_FRAGMENT)),
      ...stream.drawn,
    ];
  }
}

/** How high the ground lies all over the camp, for shadows to fall on. */
export function landOf(plan: RoadPlan): PixelLand {
  const [left, right] = NET.x;
  const [near, far] = NET.z;
  const columns = right - left + 1;
  const heights = Float32Array.from({ length: columns * (far - near + 1) }, (_, index) => plan.heightAt({ x: left + (index % columns), z: near + Math.floor(index / columns) }));
  return { from: { x: left, z: near }, apart: 1, columns, heights };
}

function laid(scene: Scene, name: string, data: VertexData, material: Material): Mesh {
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.freezeWorldMatrix();
  return mesh;
}
