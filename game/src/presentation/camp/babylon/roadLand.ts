import { VertexData } from "@babylonjs/core";
import { shareOf } from "../../../domain/shares";
import type { GroundPoint } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import { BRIDGE, deckAt, GATE_FOOT, inStream, offRoad, pastFoot, STREAM } from "../road/roadPlan";

// The camp's ground whatever draws it: its shape, and what lies where on it.

/** Where the ground's lines run, in metres: close together where people stand and the road goes, far apart at the valley's sides, and one where the slope ends before the gate. */
const ACROSS = spaced([[-112, 6], [-64, 2.4], [-28, 2], [-16, 0.9], [16, 2], [28, 6], [70, 1]]);
const ALONG = spaced([[-36, 2], [-10, 1.4], [8, 0.6], [17, 1.2], [GATE_FOOT, 1.2], [84, 4], [120, 1]]);
/** How far up the valley's sides a place is counted, in metres: from this far before their foot, for so many. */
const ASIDE = { before: 7.5, reach: 25 } as const;
/** Dead grass keeps off the road and thins out toward the gate: how far from the road's middle it starts, and where it ends up the hill. */
const GRASS = { from: 2.6, full: 7, thinsFrom: 34, gone: 60, patch: 5.5 } as const;
/** The ground is burnt round the gate, from here on. */
const SCORCHED = { from: 30, full: 64 } as const;
/** The mud away from the stream is wet in patches this wide, in metres, and this wet at most. */
const DAMP = { patch: 7, most: 0.35 } as const;
/** The road's cobbles: half as wide as this, whole to its shoulder and worn away at its edge. */
const ROAD = { half: 2.5, whole: 1.5, bank: STREAM.halfWidth + 0.9 } as const;
/** The road is made of the ground's own faces, each of their sides cut into so many: fine enough for its worn edge to follow its bends. */
const ROAD_CUT = 2;
/** Each layer lies this far over the one under it, in metres, and is drawn after it. */
const LAYER = 0.02;
/** The ground's layers, from the lowest up. */
export const OVER = { mud: 0, grass: 1, road: 2 } as const;

/** What a corner of the ground carries to whatever draws it: four numbers from 0 to 1. */
export type Corner = readonly [red: number, green: number, blue: number, alpha: number];
/** A face of a sheet, by the numbers of its three corners. */
type Face = readonly number[];

/** The whole ground as a grid that follows its height, laid `over` so many layers. */
export function wholeGround(plan: RoadPlan, over: number, corner: (at: GroundPoint) => Corner): VertexData {
  const places = ALONG.flatMap((z) => ACROSS.map((x) => ({ x, z })));
  return sheet(places, facesOf(ACROSS.length, ALONG.length), (at) => plan.heightAt(at) + over * LAYER, corner);
}

/**
 * The cobbled road along its whole way, laid over the ground. Its faces are pieces of the ground's own, so it lies on it wherever that
 * bends: a road with corners of its own cut through the ground between them. Where it crosses the stream the bridge carries it.
 */
export function roadway(plan: RoadPlan, over: number, corner: (at: GroundPoint) => Corner): VertexData {
  const [across, along] = [cut(ACROSS, ROAD_CUT), cut(ALONG, ROAD_CUT)];
  const places = along.flatMap((z) => across.map((x) => ({ x, z })));
  const isCobbled = places.map((at) => cobbledAt(plan, at) > 0);
  const faces = facesOf(across.length, along.length).filter((face) => face.some((place) => isCobbled[place]));
  const used = [...new Set(faces.flat())];
  const numbers = new Map(used.map((place, number) => [place, number]));
  return sheet(used.map((place) => places[place] as GroundPoint), faces.map((face) => face.map((place) => numbers.get(place) as number)), (at) => heightOnFaces(plan, at) + over * LAYER, corner);
}

/** How high the ground is where somebody stands or lies, with what grows or is laid on it there, or the bridge over it. */
export function groundUnderfoot(plan: RoadPlan, at: GroundPoint): number {
  const deck = deckAt(plan, at);
  if (deck !== null) return deck;
  const over = cobbledAt(plan, at) > 0 ? OVER.road : grassAt(plan, at) > 0 ? OVER.grass : OVER.mud;
  return plan.heightAt(at) + over * LAYER;
}

/** How high the ground is where one walks by a thing that stands there: by the bridge's own walls, which reach out over the stream, that is on its deck. */
export const groundBy = (plan: RoadPlan, at: GroundPoint): number => deckAt(plan, at, BRIDGE.reach) ?? groundUnderfoot(plan, at);

/** A sheet over the ground, its texture laid from above, in metres. */
function sheet(places: readonly GroundPoint[], faces: readonly Face[], heightAt: (at: GroundPoint) => number, corner: (at: GroundPoint) => Corner): VertexData {
  const data = new VertexData();
  data.positions = places.flatMap((at) => [at.x, heightAt(at), at.z]);
  data.uvs = places.flatMap(({ x, z }) => [x, z]);
  data.colors = places.flatMap((at) => [...corner(at)]);
  data.indices = faces.flat();
  data.normals = [];
  VertexData.ComputeNormals(data.positions, data.indices, data.normals);
  return data;
}

/** A grid's faces, by the numbers of their corners, row after row: two to a square, which meet from its near left corner to its far right one. */
function facesOf(columns: number, rows: number): readonly Face[] {
  return Array.from({ length: rows - 1 }, (_, row) =>
    Array.from({ length: columns - 1 }, (__, column) => {
      const first = row * columns + column;
      return [[first, first + columns + 1, first + columns], [first, first + 1, first + columns + 1]];
    }).flat()).flat();
}

/** How high the ground is as it is drawn, flat from corner to corner of its faces. */
function heightOnFaces(plan: RoadPlan, { x, z }: GroundPoint): number {
  const [left, right] = linesRound(ACROSS, x);
  const [front, back] = linesRound(ALONG, z);
  const [toRight, toBack] = [shareOf(x, left, right), shareOf(z, front, back)];
  const [near, far] = [plan.heightAt({ x: left, z: front }), plan.heightAt({ x: right, z: back })];
  const between = toRight > toBack ? plan.heightAt({ x: right, z: front }) : plan.heightAt({ x: left, z: back });
  return near + (between - near) * Math.max(toRight, toBack) + (far - between) * Math.min(toRight, toBack);
}

/** The two lines of a grid that a place is between. */
function linesRound(lines: readonly number[], at: number): readonly [number, number] {
  const next = Math.min(Math.max(lines.filter((line) => line <= at).length, 1), lines.length - 1);
  return [lines[next - 1] as number, lines[next] as number];
}

/** A grid's lines with each stretch between two of them cut into so many. */
function cut(lines: readonly number[], pieces: number): readonly number[] {
  return lines.flatMap((line, index) => {
    const next = lines[index + 1];
    return next === undefined ? [line] : Array.from({ length: pieces }, (_, piece) => line + ((next - line) * piece) / pieces);
  });
}

/** How wet the mud is here, from dry to the stream's own bed. */
export function wetAt(at: GroundPoint): number {
  return Math.max(inStream(at), DAMP.most * patchiness(at, DAMP.patch));
}

/** How burnt the ground is here, from not at all to all of it. */
export function burntAt(at: GroundPoint): number {
  return shareOf(at.z, SCORCHED.from, SCORCHED.full);
}

/** How far up the valley's side a place is, from not at all to as far as counts. */
export function asideAt(at: GroundPoint): number {
  return shareOf(pastFoot(at), -ASIDE.before, ASIDE.reach - ASIDE.before);
}

/** How whole the road's cobbles are here, from all worn away; the bridge has none. */
export function cobbledAt({ road }: RoadPlan, at: GroundPoint): number {
  return Math.abs(at.z - STREAM.z) < ROAD.bank ? 0 : 1 - shareOf(offRoad(road, at), ROAD.whole, ROAD.half);
}

/** How much dead grass there is here, from none to all. */
export function grassAt(plan: RoadPlan, at: GroundPoint): number {
  const offTheRoad = shareOf(offRoad(plan.road, at), GRASS.from, GRASS.full);
  const upTheHill = 1 - shareOf(at.z, GRASS.thinsFrom, GRASS.gone);
  const patches = shareOf(patchiness(at, GRASS.patch), 0.36, 0.62);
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

/** Lines from each place to the next, about so far apart: the last pair only says where they end. */
function spaced(stretches: readonly (readonly [from: number, apart: number])[]): readonly number[] {
  const lines = stretches.slice(0, -1).flatMap(([from, apart], index) => {
    const to = (stretches[index + 1] as readonly [number, number])[0];
    const count = Math.max(1, Math.round((to - from) / apart));
    return Array.from({ length: count }, (_, step) => from + ((to - from) * step) / count);
  });
  return [...lines, (stretches.at(-1) as readonly [number, number])[0]];
}
