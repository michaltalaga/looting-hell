import { Color3, Mesh } from "@babylonjs/core";
import type { Material, Scene, VertexData } from "@babylonjs/core";
import { FlatSurfaces } from "../../battle/babylon/flatSurfaces";
import { LiquidView } from "../../battle/babylon/liquid/liquidView";
import { TEXTURE_FOLDER } from "../../battle/babylon/surfaceTextures";
import { TexturedSurfaces } from "../../battle/babylon/texturedSurfaces";
import type { GroundPoint } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import { campStream } from "./campStream";
import { OpenableGround } from "./groundOpenings";
import { burntAt, cobbledAt, grassAt, OVER, roadway, wetAt, wholeGround } from "./roadLand";

/** The colours of the ground by what lies there, as they tint its texture. */
const COLOURS = { mud: "#6d543d", wet: "#3d2a22", scorched: "#40302d", withered: "#8b7a5e" } as const;
/** How the road's cobbles tint their texture, clean and burnt. */
const COBBLES = { clean: [0.72, 0.66, 0.62], burnt: [0.324, 0.297, 0.279] } as const;

/** The camp's ground: the muddy valley and its hill, dead grass in patches, the cobbled road, and the stream. The mud and the grass can be opened. */
export function roadGround(scene: Scene, plan: RoadPlan): readonly OpenableGround[] {
  const surfaces = new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene));
  const mud = layer(scene, "camp ground", surfaces.ground("ground"), wholeGround(plan, OVER.mud, (at) => [...tintAt(at), 1]));
  const grass = layer(scene, "camp grass", surfaces.ground("grass"), wholeGround(plan, OVER.grass, (at) => [...linear(COLOURS.withered), grassAt(plan, at)]), OVER.grass);
  layer(scene, "camp road", surfaces.ground("road"), roadway(plan, OVER.road, (at) => [...cobblesAt(at), cobbledAt(plan, at)]), OVER.road);
  const stream = new LiquidView(scene, (kind) => surfaces.liquid(kind));
  stream.show(campStream());
  for (const mesh of stream.drawn) mesh.freezeWorldMatrix();
  return [mud, grass];
}

function layer(scene: Scene, name: string, material: Material | null, data: VertexData, over = 0): OpenableGround {
  const mesh = new Mesh(name, scene);
  const ground = new OpenableGround(mesh, data);
  mesh.material = material;
  mesh.receiveShadows = true;
  mesh.isPickable = false;
  mesh.hasVertexAlpha = over > 0;
  mesh.alphaIndex = over;
  mesh.freezeWorldMatrix();
  return ground;
}

/** What the mud looks like here: wet by the stream, burnt by the gate. */
function tintAt(at: GroundPoint): readonly [number, number, number] {
  return mixed(mixed(linear(COLOURS.mud), linear(COLOURS.wet), wetAt(at)), linear(COLOURS.scorched), burntAt(at));
}

/** What the road's cobbles look like here: blackened by the gate. */
function cobblesAt(at: GroundPoint): readonly [number, number, number] {
  return mixed(COBBLES.clean, COBBLES.burnt, burntAt(at));
}

function linear(hex: string): readonly [number, number, number] {
  const { r, g, b } = Color3.FromHexString(hex).toLinearSpace();
  return [r, g, b];
}

function mixed(a: readonly [number, number, number], b: readonly [number, number, number], share: number): readonly [number, number, number] {
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
}
