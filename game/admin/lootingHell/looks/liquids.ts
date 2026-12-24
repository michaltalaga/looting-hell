import type { PropDefinition } from "../../../src/domain/model/battlefield.ts";
import type { CellLattice } from "../../../src/presentation/battle/babylon/cellLattice.ts";
import { boardLiquids } from "../../../src/presentation/battle/babylon/liquid/boardLiquids.ts";
import { WET_BANK } from "../../../src/presentation/battle/babylon/liquid/liquidBody.ts";
import { asArray } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { Surface } from "../../stage/figure.ts";

/** A prop shown alone is laid out this far along a board, in metres, where a stream runs as it does in the middle of one, not as at its source. */
const ALONG = 100;
/** About how wide the squares of ground are that its liquid is laid on, in metres. */
const SQUARE = 0.5;

/** The liquids in a prop as a battlefield draws them, for a view that shows it by itself: a piece of a river ends where the piece does. */
export function liquidsOf(prop: JsonObject): readonly Surface[] {
  if (asArray(prop["liquids"]).length === 0) return [];
  // The content's props are the game's; one being edited holds only what its form lets in.
  const definition = prop as unknown as PropDefinition;
  const { width, depth } = definition.size;
  const sheets = boardLiquids([{ propId: definition.id, at: { x: ALONG, z: 0 }, turn: 0 }], [definition], patchOf(width, depth + 2 * WET_BANK));
  return [...sheets].map(([kind, sheet]) => ({
    material: kind,
    madeFrom: JSON.stringify([definition.liquids, definition.size]),
    applyTo(mesh) {
      sheet.applyTo(mesh);
      mesh.position.x = -ALONG;
    },
  }));
}

/** A piece of ground of this size round the spot where the prop is laid out, in squares, with no edge for a liquid to fall over. */
function patchOf(width: number, depth: number): CellLattice {
  const [columns, rows] = [Math.ceil(width / SQUARE), Math.ceil(depth / SQUARE)];
  const [wide, long] = [width / columns / 2, depth / rows / 2];
  const cells = Array.from({ length: columns * rows }, (_, index) => {
    const at = { x: ALONG - width / 2 + wide * (2 * (index % columns) + 1), z: -depth / 2 + long * (2 * Math.floor(index / columns) + 1) };
    return { at, past: 0, open: 0 };
  });
  return { cells, corners: [{ x: -wide, z: -long }, { x: wide, z: -long }, { x: wide, z: long }, { x: -wide, z: long }], rim: [] };
}
