import type { Mesh } from "@babylonjs/core";
import { VertexData } from "@babylonjs/core";
import type { GroundPoint } from "../road/ground";

/** A piece of the ground that is cut out, such as over a grave: its corners in order round it, bulging nowhere inward. */
export type Opening = readonly GroundPoint[];

/** A layer of the ground that can be opened, and closed again. */
export class OpenableGround {
  readonly mesh: Mesh;
  private readonly whole: VertexData;

  constructor(mesh: Mesh, whole: VertexData) {
    this.mesh = mesh;
    this.whole = whole;
    whole.applyToMesh(mesh);
  }

  /** Has the ground be open here, and nowhere else. */
  open(openings: readonly Opening[]): void {
    cutOut(this.whole, openings).applyToMesh(this.mesh);
  }
}

/** What a corner carries, by the names of the lists that say so, and how many numbers each has. */
const CARRIED = [["positions", 3], ["normals", 3], ["uvs", 2], ["colors", 4]] as const;
/** Of a corner's numbers, those that say where on the ground it is. */
const [X, Z] = [0, 2];
/** What is left of a triangle in a strip thinner than this is nothing, in square metres. */
const NOTHING = 1e-7;

/** All that a corner carries, in one row. */
type Corner = readonly number[];
/** A flat piece of the ground, by its corners in order round it. */
type Piece = readonly Corner[];

/** A sheet of ground without what lies in the openings: the triangles there are cut along the openings' edges, all others stay as they are. */
export function cutOut(whole: VertexData, openings: readonly Opening[]): VertexData {
  const lists = CARRIED.map(([name, wide]) => ({ name, wide, numbers: Array.from(whole[name] ?? []) }));
  const [places, triangles] = [whole.positions ?? [], whole.indices ?? []];
  let corners = places.length / 3;
  const indices: number[] = [];
  const cutters = openings.map((opening) => ({ opening: leftwards(opening), room: boundsOf(opening) }));
  for (let first = 0; first < triangles.length; first += 3) {
    const triangle = [0, 1, 2].map((side) => triangles[first + side] as number);
    const room = boundsOf(triangle.map((corner) => ({ x: places[corner * 3 + X] as number, z: places[corner * 3 + Z] as number })));
    const near = cutters.filter((cutter) => meets(cutter.room, room));
    if (near.length === 0) {
      indices.push(...triangle);
      continue;
    }
    const all = triangle.map((corner) => lists.flatMap(({ wide, numbers }) => numbers.slice(corner * wide, (corner + 1) * wide)));
    for (const piece of near.reduce<readonly Piece[]>((pieces, { opening }) => pieces.flatMap((each) => outside(each, opening)), [all])) {
      for (const corner of piece) {
        let from = 0;
        for (const { wide, numbers } of lists) numbers.push(...corner.slice(from, from += wide));
      }
      for (let side = 2; side < piece.length; side += 1) indices.push(corners, corners + side - 1, corners + side);
      corners += piece.length;
    }
  }
  const data = new VertexData();
  data.indices = indices;
  for (const { name, numbers } of lists) if (numbers.length > 0) data[name] = numbers;
  return data;
}

/** What of a piece lies outside an opening: the piece itself if all of it does. */
function outside(piece: Piece, opening: Opening): readonly Piece[] {
  const out: Piece[] = [];
  let rest = piece;
  for (const [index, from] of opening.entries()) {
    const to = opening[(index + 1) % opening.length] as GroundPoint;
    const inward = (corner: Corner) => (to.x - from.x) * ((corner[Z] as number) - from.z) - (to.z - from.z) * ((corner[X] as number) - from.x);
    const beyond = clipped(rest, (corner) => -inward(corner));
    if (isSomething(beyond)) out.push(beyond);
    rest = clipped(rest, inward);
    if (!isSomething(rest)) return [piece];
  }
  return out;
}

/** What of a piece lies where this is more than 0. */
function clipped(piece: Piece, side: (corner: Corner) => number): Piece {
  return piece.flatMap((corner, index) => {
    const next = piece[(index + 1) % piece.length] as Corner;
    const [here, there] = [side(corner), side(next)];
    const crossing = here * there < 0 ? [corner.map((value, at) => value + (((next[at] as number) - value) * here) / (here - there))] : [];
    return here >= 0 ? [corner, ...crossing] : crossing;
  });
}

const areaOf = (corners: readonly GroundPoint[]): number =>
  corners.reduce((sum, { x, z }, index) => {
    const next = corners[(index + 1) % corners.length] as GroundPoint;
    return sum + (x * next.z - next.x * z) / 2;
  }, 0);
const isSomething = (piece: Piece): boolean => piece.length > 2 && Math.abs(areaOf(piece.map((corner) => ({ x: corner[X] as number, z: corner[Z] as number })))) > NOTHING;

/** The opening's corners the way round that has its inside to the left of each edge. */
const leftwards = (opening: Opening): Opening => (areaOf(opening) < 0 ? opening.toReversed() : opening);

interface Bounds {
  readonly low: GroundPoint;
  readonly high: GroundPoint;
}

function boundsOf(points: readonly GroundPoint[]): Bounds {
  const [across, along] = [points.map(({ x }) => x), points.map(({ z }) => z)];
  return { low: { x: Math.min(...across), z: Math.min(...along) }, high: { x: Math.max(...across), z: Math.max(...along) } };
}

const meets = (one: Bounds, other: Bounds): boolean => one.low.x < other.high.x && other.low.x < one.high.x && one.low.z < other.high.z && other.low.z < one.high.z;
