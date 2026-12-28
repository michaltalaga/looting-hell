import { VertexData } from "@babylonjs/core";
import type { GroundPoint } from "../road/ground";
import { LAYER, ROAD } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";

// The camp's ground as the engine takes it: sheets of triangles that follow its height.

/** Where the ground's lines run, in metres: close together where people stand and the road goes, far apart at the valley's sides. */
const ACROSS = spaced([[-112, 6], [-64, 2.4], [-28, 2], [-16, 0.9], [16, 2], [28, 6], [70, 1]]);
const ALONG = spaced([[-36, 2], [-10, 1.4], [8, 0.6], [17, 1.2], [84, 4], [120, 1]]);
const ROAD_COLUMNS = 6;

/** What a corner of the ground carries to whatever draws it: four numbers from 0 to 1. */
export type Corner = readonly [red: number, green: number, blue: number, alpha: number];

/** The whole ground as a grid that follows its height, laid `over` so many layers. */
export function wholeGround(plan: RoadPlan, over: number, corner: (at: GroundPoint) => Corner): VertexData {
  const places = ALONG.flatMap((z) => ACROSS.map((x) => ({ x, z })));
  return sheet(places, ACROSS.length, plan, over, corner);
}

/** The road from side to side along its whole way, laid over the ground; where it crosses the stream the bridge carries it. */
export function roadway(plan: RoadPlan, over: number, corner: (at: GroundPoint) => Corner): VertexData {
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
  return sheet(places, ROAD_COLUMNS + 1, plan, over, corner);
}

/** Rows of places as a sheet over the ground, its texture laid from above, in metres. */
function sheet(places: readonly GroundPoint[], columns: number, plan: RoadPlan, over: number, corner: (at: GroundPoint) => Corner): VertexData {
  const data = new VertexData();
  data.positions = places.flatMap((at) => [at.x, plan.heightAt(at) + over * LAYER, at.z]);
  data.uvs = places.flatMap(({ x, z }) => [x, z]);
  data.colors = places.flatMap((at) => [...corner(at)]);
  data.indices = Array.from({ length: places.length / columns - 1 }, (_, row) =>
    Array.from({ length: columns - 1 }, (__, column) => {
      const first = row * columns + column;
      return [first, first + columns + 1, first + columns, first, first + 1, first + columns + 1];
    }).flat()).flat();
  data.normals = [];
  VertexData.ComputeNormals(data.positions, data.indices, data.normals);
  return data;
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
