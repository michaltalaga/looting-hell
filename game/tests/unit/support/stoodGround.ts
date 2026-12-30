import { Vector3 } from "@babylonjs/core";
import type { Point } from "../../../src/domain/battle/point";
import type { Level } from "../../../src/domain/battle/storeys";
import { floorHeight } from "../../../src/domain/battle/storeys";
import type { PropDefinition } from "../../../src/domain/model/battlefield";
import type { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";

/** What of a model is in a fighter's way: more than a slab they'd step on, and less than what they'd walk under, in metres. */
const IN_THE_WAY = { from: 0.12, to: 1.6 } as const;
/** How finely a model is looked at, in metres. */
export const CELL = 0.1;

/** The ground a model stands over where a fighter would walk into it, as the squares of a grid round its middle. */
export class Stood {
  private readonly cells = new Set<string>();

  add({ x, z }: Point): void {
    this.cells.add(`${Math.floor(x / CELL)} ${Math.floor(z / CELL)}`);
  }

  has({ x, z }: Point): boolean {
    return this.cells.has(`${Math.floor(x / CELL)} ${Math.floor(z / CELL)}`);
  }
}

/** The ground inside a model's walls too: a house nobody goes into is no way through, though its floor is empty. */
function filled(outline: Stood, { width, depth }: PropDefinition["size"]): Stood {
  const [columns, rows] = [Math.ceil(width / CELL / 2) + 2, Math.ceil(depth / CELL / 2) + 2];
  const spot = (column: number, row: number): Point => ({ x: (column + 0.5) * CELL, z: (row + 0.5) * CELL });
  const outside = new Set<string>();
  const waiting: [number, number][] = [[-columns, -rows]];
  for (let next = waiting.pop(); next; next = waiting.pop()) {
    const [column, row] = next;
    const name = `${column} ${row}`;
    if (Math.abs(column) > columns || Math.abs(row) > rows || outside.has(name) || outline.has(spot(column, row))) continue;
    outside.add(name);
    waiting.push([column + 1, row], [column - 1, row], [column, row + 1], [column, row - 1]);
  }
  const whole = new Stood();
  for (let column = -columns; column <= columns; column += 1) {
    for (let row = -rows; row <= rows; row += 1) if (!outside.has(`${column} ${row}`)) whole.add(spot(column, row));
  }
  return whole;
}

/** How high up its model a storey's floor is, in metres: only a cellar's model stands on it. */
export const floorIn = (level: Level) => Math.max(0, floorHeight(level));

/** The ground a prop's model, or the pool or stream the game draws in it, stands over on this storey. */
export async function stoodBy(library: ModelLibrary, { id, size, liquids, house }: PropDefinition, level: Level = 0): Promise<Stood> {
  const outline = new Stood();
  const [from, to] = [IN_THE_WAY.from, IN_THE_WAY.to].map((height) => height + floorIn(level)) as [number, number];
  const { meshes } = await library.get(`models/props/${id}.glb`);
  for (const mesh of meshes) {
    const world = mesh.computeWorldMatrix(true);
    const positions = mesh.getVerticesData("position") ?? [];
    const points = Array.from({ length: positions.length / 3 }, (_, point) => Vector3.TransformCoordinates(Vector3.FromArray(positions, point * 3), world));
    const indices = mesh.getIndices() ?? [];
    for (let corner = 0; corner < indices.length; corner += 3) {
      const [first, second, third] = [0, 1, 2].map((next) => points[indices[corner + next]!]!) as [Vector3, Vector3, Vector3];
      const steps = Math.ceil(Math.max(Vector3.Distance(first, second), Vector3.Distance(second, third), Vector3.Distance(third, first)) / (CELL / 2));
      for (let one = 0; one <= steps; one += 1) {
        for (let other = 0; other <= steps - one; other += 1) {
          const at = first.add(second.subtract(first).scale(one / steps)).add(third.subtract(first).scale(other / steps));
          if (at.y >= from && at.y <= to) outline.add(at);
        }
      }
    }
  }
  for (const { width, depth } of liquids?.filter(({ form }) => form === "stream" || form === "pool") ?? []) {
    for (let x = CELL / 2 - width / 2; x < width / 2; x += CELL) for (let z = CELL / 2 - depth / 2; z < depth / 2; z += CELL) outline.add({ x, z });
  }
  return house ? outline : filled(outline, size);
}

/** Places from this far on one side of a middle to as far on the other, near enough to each other to miss nothing of a model. */
export function evenly(reach: number): readonly number[] {
  const steps = Math.ceil((2 * reach) / (CELL / 2));
  return Array.from({ length: steps + 1 }, (_, step) => (step / steps) * 2 * reach - reach);
}
