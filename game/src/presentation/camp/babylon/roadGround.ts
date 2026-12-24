import { Color3, Mesh, PBRMaterial, RawTexture, Texture, Vector3, VertexData } from "@babylonjs/core";
import type { Material, Scene } from "@babylonjs/core";
import { FlatSurfaces } from "../../battle/babylon/flatSurfaces";
import { TEXTURE_FOLDER } from "../../battle/babylon/surfaceTextures";
import { TexturedSurfaces } from "../../battle/babylon/texturedSurfaces";
import type { GroundPoint } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import { inStream, offRoad, STREAM } from "../road/roadPlan";

/** Where the ground's lines run, in metres: close together where people stand and the road goes, far apart at the valley's sides. */
const ACROSS = spaced([[-70, 6], [-28, 2], [-16, 0.9], [16, 2], [28, 6], [70, 1]]);
const ALONG = spaced([[-36, 2], [-10, 1.4], [8, 0.6], [17, 1.2], [84, 4], [120, 1]]);
/** The colours of the ground by what lies there, as they tint its texture. */
const COLOURS = { mud: "#6d543d", wet: "#3d2a22", scorched: "#40302d", withered: "#8b7a5e" } as const;
/** Dead grass keeps off the road and thins out toward the gate: how far from the road's middle it starts, and where it ends up the hill. */
const GRASS = { from: 2.6, full: 7, thinsFrom: 34, gone: 60, patch: 5.5 } as const;
/** The ground round the gate is burnt from here on. */
const SCORCHED = { from: 30, full: 64 } as const;
/** The road's cobbles: half as wide as this, whole to its shoulder and worn away at its edge. */
const ROAD = { half: 2.5, whole: 1.5, bank: STREAM.halfWidth + 0.9 } as const;
const ROAD_COLUMNS = 6;
/** Each layer lies this far over the one under it, in metres, and is drawn after it. */
const LAYER = 0.02;
/** The stream's surface: how far under its banks it runs, how far it reaches to each side, its colour, how smooth it is, how wide its picture of waves is laid, in metres, how rough they are, and how much of a lamp's light it throws back. */
const WATER = { below: 0.95, reach: 72, colour: "#4a0c08", smooth: 0.22, wave: 4, choppy: 0.8, shine: 0.3 } as const;
/** The picture of its waves: how many points to a side, how flat they lie, and the waves laid over each other: how many cross it each way, and how high each is. */
const WAVES = { points: 64, flat: 6, over: [{ x: 1, z: 2, high: 1 }, { x: -2, z: 3, high: 0.7 }, { x: 3, z: 5, high: 0.45 }, { x: -5, z: 4, high: 0.35 }, { x: 7, z: -6, high: 0.2 }] } as const;

/** The camp's ground: the muddy valley and its hill, dead grass in patches, the cobbled road, and the red stream. */
export function roadGround(scene: Scene, plan: RoadPlan): readonly Mesh[] {
  const surfaces = new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene));
  const mud = layer(scene, "camp ground", surfaces.ground("ground"), lattice(plan, 0, (at) => [...tintAt(at), 1]));
  const grass = layer(scene, "camp grass", surfaces.ground("grass"), lattice(plan, 1, (at) => [...linear(COLOURS.withered), grassAt(plan, at)]), 1);
  const road = layer(scene, "camp road", surfaces.ground("road"), roadway(plan), 2);
  return [mud, grass, road, stream(scene)];
}

type Tint = readonly [red: number, green: number, blue: number, alpha: number];

function layer(scene: Scene, name: string, material: Material | null, data: VertexData, over = 0): Mesh {
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.receiveShadows = true;
  mesh.isPickable = false;
  mesh.hasVertexAlpha = over > 0;
  mesh.alphaIndex = over;
  mesh.freezeWorldMatrix();
  return mesh;
}

/** The whole ground as a grid that follows its height, each corner in its colour. */
function lattice(plan: RoadPlan, over: number, tint: (at: GroundPoint) => Tint): VertexData {
  const places = ALONG.flatMap((z) => ACROSS.map((x) => ({ x, z })));
  return sheet(places, ACROSS.length, plan, over, tint);
}

/** The road from side to side along its whole way, laid over the ground; where it crosses the stream the bridge carries it. */
function roadway(plan: RoadPlan): VertexData {
  const { road } = plan;
  const places = road.flatMap((at, index) => {
    const [before, after] = [road[Math.max(0, index - 1)] ?? at, road[Math.min(road.length - 1, index + 1)] ?? at];
    const long = Math.hypot(after.x - before.x, after.z - before.z) || 1;
    const right = { x: (after.z - before.z) / long, z: (before.x - after.x) / long };
    return Array.from({ length: ROAD_COLUMNS + 1 }, (_, column) => {
      const off = ((column / ROAD_COLUMNS) * 2 - 1) * ROAD.half;
      return { x: at.x + right.x * off, z: at.z + right.z * off };
    });
  });
  return sheet(places, ROAD_COLUMNS + 1, plan, 2, (at) => {
    const edge = 1 - (offRoad(road, at) - ROAD.whole) / (ROAD.half - ROAD.whole);
    const bridged = Math.abs(at.z - STREAM.z) < ROAD.bank ? 0 : 1;
    const burnt = 1 - 0.55 * between(at.z, SCORCHED.from, SCORCHED.full);
    return [0.72 * burnt, 0.66 * burnt, 0.62 * burnt, held(edge) * bridged];
  });
}

/** Rows of places as a sheet over the ground, its texture laid from above, in metres. */
function sheet(places: readonly GroundPoint[], columns: number, plan: RoadPlan, over: number, tint: (at: GroundPoint) => Tint): VertexData {
  const data = new VertexData();
  data.positions = places.flatMap((at) => [at.x, plan.heightAt(at) + over * LAYER, at.z]);
  data.uvs = places.flatMap(({ x, z }) => [x, z]);
  data.colors = places.flatMap((at) => [...tint(at)]);
  data.indices = Array.from({ length: places.length / columns - 1 }, (_, row) =>
    Array.from({ length: columns - 1 }, (__, column) => {
      const corner = row * columns + column;
      return [corner, corner + columns + 1, corner + columns, corner, corner + 1, corner + columns + 1];
    }).flat()).flat();
  data.normals = [];
  VertexData.ComputeNormals(data.positions, data.indices, data.normals);
  return data;
}

function stream(scene: Scene): Mesh {
  const mesh = new Mesh("camp stream", scene);
  const { below, reach } = WATER;
  const half = STREAM.halfWidth + STREAM.bank;
  // Wide enough to reach under its winding banks.
  const far = half + STREAM.bend * reach;
  Object.assign(new VertexData(), { positions: [-reach, -below, STREAM.z - far, reach, -below, STREAM.z - far, reach, -below, STREAM.z + far, -reach, -below, STREAM.z + far], normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], uvs: [0, 0, reach * 2, 0, reach * 2, far * 2, 0, far * 2].map((metres) => metres / WATER.wave), indices: [0, 2, 3, 0, 1, 2] }).applyToMesh(mesh);
  const material = new PBRMaterial("camp stream", scene);
  material.albedoColor = Color3.FromHexString(WATER.colour).toLinearSpace();
  material.metallic = 0;
  material.roughness = WATER.smooth;
  material.specularIntensity = WATER.shine;
  material.bumpTexture = waves(scene);
  material.bumpTexture.level = WATER.choppy;
  material.backFaceCulling = false;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
  return mesh;
}

/** Small waves as a picture of which way their surface leans, which repeats without a seam. */
function waves(scene: Scene): RawTexture {
  const { points, flat, over } = WAVES;
  const pixels = new Uint8Array(points * points * 4);
  for (let index = 0; index < points * points; index += 1) {
    const u = ((index % points) / points) * 2 * Math.PI;
    const v = (Math.floor(index / points) / points) * 2 * Math.PI;
    const slopes = over.map(({ x, z, high }) => ({ x, z, slope: high * Math.cos(u * x + v * z + x) }));
    const lean = (way: "x" | "z") => slopes.reduce((sum, wave) => sum - wave.slope * wave[way], 0);
    const normal = new Vector3(lean("x"), lean("z"), flat).normalize();
    pixels.set([normal.x, normal.y, normal.z, 1].map((part) => Math.round((part * 0.5 + 0.5) * 255)), index * 4);
  }
  return RawTexture.CreateRGBATexture(pixels, points, points, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
}

/** What the mud looks like here: wet by the stream, burnt by the gate. */
function tintAt(at: GroundPoint): readonly [number, number, number] {
  const wet = Math.max(inStream(at), 0.35 * patchiness(at, 7));
  const burnt = between(at.z, SCORCHED.from, SCORCHED.full);
  return mixed(mixed(linear(COLOURS.mud), linear(COLOURS.wet), wet), linear(COLOURS.scorched), burnt);
}

/** How much dead grass there is here, from none to all. */
function grassAt(plan: RoadPlan, at: GroundPoint): number {
  const offTheRoad = between(offRoad(plan.road, at), GRASS.from, GRASS.full);
  const upTheHill = 1 - between(at.z, GRASS.thinsFrom, GRASS.gone);
  const patches = between(patchiness(at, GRASS.patch), 0.36, 0.62);
  return offTheRoad * upTheHill * patches * (1 - inStream(at));
}

/** A smooth, repeatable number from 0 to 1 over the ground, in patches this wide. */
function patchiness({ x, z }: GroundPoint, wide: number): number {
  const [across, along] = [x / wide, z / wide];
  const [x0, z0] = [Math.floor(across), Math.floor(along)];
  const [dx, dz] = [across - x0, along - z0];
  const corner = (a: number, b: number) => {
    const value = Math.sin((x0 + a) * 127.1 + (z0 + b) * 311.7) * 43_758.5453;
    return value - Math.floor(value);
  };
  const near = corner(0, 0) * (1 - dx) + corner(1, 0) * dx;
  const far = corner(0, 1) * (1 - dx) + corner(1, 1) * dx;
  return near * (1 - dz) + far * dz;
}

const held = (share: number) => Math.max(0, Math.min(1, share));
/** How far a value has come from one end to the other, from 0 to 1. */
const between = (value: number, from: number, to: number) => held((value - from) / (to - from));

function linear(hex: string): readonly [number, number, number] {
  const { r, g, b } = Color3.FromHexString(hex).toLinearSpace();
  return [r, g, b];
}

function mixed(a: readonly [number, number, number], b: readonly [number, number, number], share: number): readonly [number, number, number] {
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
}

/** Lines from each place to the next, about so far apart: the last pair only says where they end. */
function spaced(stretches: readonly (readonly [from: number, apart: number])[]): readonly number[] {
  const lines = stretches.slice(0, -1).flatMap(([from, apart], index) => {
    const to = (stretches[index + 1] as readonly [number, number])[0];
    const count = Math.max(1, Math.round((to - from) / apart));
    return Array.from({ length: count }, (_, step) => from + ((to - from) * step) / count);
  });
  return [...lines, (stretches.at(-1) as readonly [number, number])[0]];
}
