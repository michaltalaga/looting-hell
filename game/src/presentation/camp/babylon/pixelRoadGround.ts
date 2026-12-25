import { Mesh } from "@babylonjs/core";
import type { Material, Scene, VertexData } from "@babylonjs/core";
import { COVERS } from "../../battle/babylon/groundCover";
import type { Cover } from "../../battle/babylon/groundCover";
import { LiquidView } from "../../battle/babylon/liquid/liquidView";
import type { PixelLand } from "../../battle/babylon/pixel/pixelLand";
import type { PixelMaterials } from "../../battle/babylon/pixel/pixelMaterials";
import { TEXELS_PER_METRE } from "../../battle/babylon/pixel/pixelMaterials";
import { alphaOf, KIND, LIGHT_GLSL, NOISE_GLSL, OKLAB_GLSL, SHINES_BELOW, SOLID_VERTEX, tonesGlsl } from "../../battle/babylon/pixel/pixelShaders";
import type { Tones } from "../../battle/babylon/pixel/pixelShaders";
import { TILE_SIZE } from "../../battle/babylon/pixel/pixelTile";
import type { RoadPlan } from "../road/roadPlan";
import { campStream } from "./campStream";
import { burntAt, cobbledAt, grassAt, OVER, roadway, wetAt, wholeGround } from "./roadLand";

/** The light on slopes: the hill and the valley's sides fall away from it a step at a time; level ground keeps its own colours. */
const SLOPE_TONES: Tones = [
  [-2, -0.09, 0.003, -0.012],
  [0.2, -0.045, 0.002, -0.006],
  [0.46, 0, 0, 0],
  [0.8, 0.03, -0.001, 0.006],
];
/** The valley's sides sink into the dark: from this far off its middle, in metres, a step darker every so many more, by so much (Oklab), at most so many times. */
const SIDES = { from: 15, every: 5, darker: 0.032, most: 5 } as const;
/** The net the ground's height is told by, for shadows: from here to here, in metres, its lines a metre apart. */
const NET = { x: [-36, 36], z: [-36, 90] } as const;

const LAND_VERTEX = SOLID_VERTEX.replace("varying vec2 vUv;", "varying vec2 vUv;\nattribute vec4 color;\nvarying vec4 vLies;").replace("vUv = uv;", "vUv = uv;\n  vLies = color;");

/** What both the ground and the road over it need: a texel of a cover, as coarse as the picture shows it there, and a point's colour in the light. */
const LAND_GLSL = `
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec4 vLies;
uniform sampler2D covers;
uniform float across;
${OKLAB_GLSL}
${LIGHT_GLSL}
${NOISE_GLSL}
${tonesGlsl(SLOPE_TONES)}
/** How many halvings coarser the ground's texels are here, so that far ground isn't a rush of single pixels. */
int coarser() {
  vec2 along = vAt.xz * ${TEXELS_PER_METRE.toFixed(1)} * across;
  float span = sqrt(length(dFdx(along)) * length(dFdy(along)));
  return clamp(int(floor(max(log2(max(span, 1.0)) - 0.3, 0.0))), 0, 4);
}
/** From 0 to 1, in ragged clumps: where one cover gives way to another. */
float ragged(vec2 texel) { return noise(texel / 9.0) * 0.55 + noise(texel / 3.0 + 40.0) * 0.45; }
vec4 coverAt(int cover, ivec2 texel) { return texelFetch(covers, (texel & ${TILE_SIZE - 1}) + ivec2(cover * ${TILE_SIZE}, 0), 0); }
vec4 lit(vec4 own, ivec2 texel) {
  float checker = float((texel.x + texel.y) & 1) - 0.5;
  if (own.a < ${SHINES_BELOW}) return vec4(fromLab(shining(toLab(own.rgb), vAt)), ${alphaOf(KIND.ground)});
  vec3 lab = toLab(own.rgb) + toneOf(dot(normalize(vNormal), sun));
  float aside = (abs(vAt.x) - ${SIDES.from.toFixed(1)}) / ${SIDES.every.toFixed(1)} + ragged(vec2(texel)) - 0.5;
  lab.x = max(lab.x - ${SIDES.darker.toFixed(3)} * clamp(floor(aside + 1.0), 0.0, ${SIDES.most.toFixed(1)}), 0.1);
  return vec4(fromLab(underNight(lab, lampSteps(vAt, checker))), ${alphaOf(KIND.ground)});
}`;

const coverIndex = (cover: Cover): number => COVERS.indexOf(cover);

/** The ground: mud, wet mud, burnt earth and dead grass, by how much of each a corner carries. */
const GROUND_FRAGMENT = `${LAND_GLSL}
void main() {
  int level = coarser();
  ivec2 texel = ivec2(floor(vAt.xz * ${TEXELS_PER_METRE.toFixed(1)})) >> level;
  float edge = 0.2 + 0.6 * ragged(vec2(texel << level));
  int cover = vLies.z > edge ? ${coverIndex("withered")} : vLies.y > edge ? ${coverIndex("scorched")} : vLies.x > edge ? ${coverIndex("gore")} : ${coverIndex("mud")};
  gl_FragColor = lit(coverAt(cover, texel), texel);
}`;

/** The road: cobbles, worn away in clumps at its edges. */
const ROAD_FRAGMENT = `${LAND_GLSL}
void main() {
  int level = coarser();
  ivec2 texel = ivec2(floor(vAt.xz * ${TEXELS_PER_METRE.toFixed(1)})) >> level;
  if (vLies.w < 0.2 + 0.6 * ragged(vec2(texel << level))) discard;
  vec4 own = coverAt(${coverIndex("cobble")}, texel);
  own.rgb *= 1.0 - 0.35 * vLies.y;
  gl_FragColor = lit(own, texel);
}`;

/** The camp's ground in pixel art: the same land as in ordinary 3D, in the battle's pixel tiles. */
export class PixelRoadGround {
  readonly drawn: readonly Mesh[];
  private readonly materials: ReturnType<PixelMaterials["keep"]>[] = [];

  constructor(scene: Scene, plan: RoadPlan, materials: PixelMaterials) {
    const material = (name: string, fragmentSource: string) => {
      const made = materials.keep(name, { vertexSource: LAND_VERTEX, fragmentSource }, { attributes: ["color"], uniforms: ["across"], samplers: ["covers"] });
      made.setTexture("covers", materials.covers());
      this.materials.push(made);
      return made;
    };
    const stream = new LiquidView(scene, (kind) => materials.liquid(kind));
    stream.show(new Map([["blood", campStream()]]));
    this.drawn = [
      laid(scene, "camp ground", wholeGround(plan, OVER.mud, (at) => [wetAt(at), burntAt(at), grassAt(plan, at), 1]), material("camp ground", GROUND_FRAGMENT)),
      laid(scene, "camp road", roadway(plan, OVER.road, (at) => [0, burntAt(at), 0, cobbledAt(plan, at)]), material("camp road", ROAD_FRAGMENT)),
      ...stream.drawn,
    ];
  }

  /** How many points lie along an art pixel's side. */
  set pointsAcross(points: number) {
    for (const material of this.materials) material.setFloat("across", points);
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
