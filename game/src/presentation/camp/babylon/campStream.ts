import type { LiquidKind } from "../../../domain/model/battlefield";
import { LiquidSheet } from "../../battle/babylon/liquid/liquidSheet";
import type { GroundPoint } from "../road/ground";
import { fromStream, STREAM } from "../road/roadPlan";

/** What runs in the camp's stream. */
const RUNS: LiquidKind = "dirty-water";
/** The surface of the camp's stream: how far under its banks it runs, how far it reaches to each side, and how deep it looks, in metres. */
const WATER = { below: 0.95, reach: 72, deep: 0.46 } as const;
/** How high the stream's surface lies, in metres. */
export const WATER_LEVEL = -WATER.below;
/** The ground is drawn in facets that cut into the water by up to this much, in metres, so the froth along its shores keeps clear of them. */
const CLEAR = 0.2;
/** Its banks slope evenly down to its bed, so their foot is under water and its shore lies this far from its middle, in metres. */
const SHORE = STREAM.halfWidth + STREAM.bank * (1 - WATER.below / STREAM.depth) - CLEAR;
/** It is drawn this far under its banks too, so that they cut it off and no edge of it shows. */
const UNDER_BANK = 0.9;
/** How far apart the corners of its surface are along it, in metres, and how many there are from bank to bank. */
const APART = 1.2;
const ACROSS = 13;
/** How much slower it runs along its banks than in its middle. */
const SLOW_SHORES = 0.5;

/** The camp's stream, its surface from one side of the valley to the other, winding as its bed does, running to the right. */
export function campStream(): ReadonlyMap<LiquidKind, LiquidSheet> {
  const sheet = new LiquidSheet();
  const rows = Math.round((WATER.reach * 2) / APART);
  const half = SHORE + UNDER_BANK;
  const corners = Array.from({ length: rows + 1 }, (_, row) => {
    const x = -WATER.reach + row * APART;
    const middle = STREAM.z - fromStream({ x, z: STREAM.z });
    return Array.from({ length: ACROSS }, (__, column) => cornerAt({ x, z: middle + half * ((column / (ACROSS - 1)) * 2 - 1) }));
  });
  sheet.grid(corners.flat(), ACROSS, false);
  return new Map([[RUNS, sheet]]);
}

function cornerAt(at: GroundPoint): Parameters<LiquidSheet["grid"]>[0][number] {
  const off = Math.abs(fromStream(at));
  const speed = 1 - SLOW_SHORES * Math.min(1, off / SHORE) ** 2;
  return { place: [at.x, WATER_LEVEL, at.z], normal: [0, 1, 0], lie: { shore: SHORE - off, bed: WATER.deep, flow: { x: speed, z: 0 } }, run: at };
}
