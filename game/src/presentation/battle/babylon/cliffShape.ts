import { Color3, VertexData } from "@babylonjs/core";
import { fraction } from "../fraction";
import type { LatticeEdge } from "../ground/cellLattice";
import type { Under } from "../ground/groundCover";
import { SLAB_DEPTH } from "../ground/groundCover";
import { planarMapped } from "./planarMapping";

/** How many facets a cell's side is cut into along its edge. */
const FACETS_ALONG = 2;
/** The depths the side's rows lie at, as shares of the slab's: thin turf at the top, then layers of what lies under it. */
const ROWS = [0, 0.05, 0.2, 0.42, 0.68, 1] as const;
/** How far a facet's corner may stand out or in from the cut, and up or down from its row, in metres. */
const ROUGH_OUT = 0.16;
const ROUGH_UP = 0.1;
/** How much more the slab's lower edge is torn up and down than its layers are. */
const TORN = 3;
/** How dark the slab gets on its way down into the dark below. */
const DEEPEST_SHADE = 0.3;

/** The colours of the layers, from the top down. */
const LAYERS: Readonly<Record<Under, readonly [string, string, string, string, string]>> = {
  earth: ["#4d3a20", "#7a4f2d", "#93643a", "#6d4526", "#573620"],
  rock: ["#5c5450", "#756b66", "#665d59", "#7d736d", "#59514d"],
  basalt: ["#3d3439", "#51464c", "#473c42", "#584c53", "#3a3036"],
  ice: ["#9dbcd0", "#7fa3bb", "#8fb2c8", "#6b8ea6", "#55768e"],
  flesh: ["#8a4a48", "#7b3a3c", "#94504e", "#6d3034", "#4a1c23"],
};

type Corner = readonly [number, number, number];

/** The slab's sides, along every edge with no cell beyond it: rough facets in layers, darker the deeper they lie. */
export function cliffOf(rim: readonly LatticeEdge[], under: Under): VertexData {
  const positions: number[] = [];
  const colours: number[] = [];
  const layers = LAYERS[under].map((colour) => Color3.FromHexString(colour).toLinearSpace());
  for (const edge of rim) {
    for (let row = 0; row + 1 < ROWS.length; row += 1) {
      for (let facet = 0; facet < FACETS_ALONG; facet += 1) {
        const corner = (along: number, down: number) => cornerAt(edge, along / FACETS_ALONG, down);
        const [a, b, c, d] = [corner(facet, row), corner(facet + 1, row), corner(facet + 1, row + 1), corner(facet, row + 1)];
        const layer = layers[row] as Color3;
        for (const [x, y, z] of [a, b, c, a, c, d]) {
          const shade = 1 - (1 - DEEPEST_SHADE) * Math.min(1, -y / SLAB_DEPTH);
          positions.push(x, y, z);
          colours.push(layer.r * shade, layer.g * shade, layer.b * shade, 1);
        }
      }
    }
  }
  const shape = new VertexData();
  shape.positions = positions;
  // Texture coordinates in metres and a normal for each facet; no corners are shared, so the colours stay in step.
  const mapped = planarMapped(shape);
  mapped.colors = colours;
  return mapped;
}

/** A facet's corner: this far along the edge and in this row, moved off the straight cut by its own place, so facets that meet stay joined. The top row stays put, to meet the ground. */
function cornerAt({ from, to }: LatticeEdge, along: number, row: number): Corner {
  const x = from.x + (to.x - from.x) * along;
  const z = from.z + (to.z - from.z) * along;
  const y = -(ROWS[row] as number) * SLAB_DEPTH;
  if (row === 0) return [x, y, z];
  const roll = (salt: number) => fraction(Math.round(x * 50) * 7919 + Math.round(z * 50) * 104_729 + row * 31 + salt) - 0.5;
  const torn = row === ROWS.length - 1 ? TORN : 1;
  return [x + roll(1) * 2 * ROUGH_OUT, y + roll(2) * 2 * ROUGH_UP * torn, z + roll(3) * 2 * ROUGH_OUT];
}
