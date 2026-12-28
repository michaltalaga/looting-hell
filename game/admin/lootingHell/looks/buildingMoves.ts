import type { Mesh } from "@babylonjs/core";
import { loosened, partOf } from "../../../src/presentation/battle/babylon/babylonThings.ts";
import { Construction } from "../../../src/presentation/camp/raising/construction.ts";
import type { WholePart } from "../../../src/presentation/camp/raising/piecedPart.ts";
import { Matrix } from "../../../src/presentation/space/matrix.ts";
import type { WorkedMove, Working } from "../../stage/figure.ts";

/** How much of a building that takes several missions is up at one of its stops on the way, from 0 to 1. */
const HALF = 0.5;

/** What a building in camp can be shown doing: it goes up out of what stood on its plot before, and comes down to that again, as in the game. */
export const BUILDING_MOVES: readonly WorkedMove[] = [
  { id: "stands", label: "Stands", begin: () => ({ update: () => false, end: () => undefined }) },
  { id: "goes-up", label: "Goes up", begin: (mesh, before) => building(mesh, before, 0, 1) },
  { id: "half-built", label: "Half-built", begin: (mesh, before) => building(mesh, before, HALF, HALF) },
  { id: "comes-down", label: "Comes down", begin: (mesh, before) => building(mesh, before, 1, 0) },
];

/** A building that goes from being up this far to that. */
function building(mesh: Mesh, before: Mesh | null, from: number, to: number): Working {
  if (!before) return { update: () => false, end: () => undefined };
  before.setEnabled(true);
  const construction = new Construction(standing(before), standing(mesh), true, from, () => undefined);
  construction.goal = to;
  return {
    update(seconds) {
      construction.update(seconds);
      return !construction.rests;
    },
    end() {
      construction.release();
      before.setEnabled(false);
    },
  };
}

/** A mesh that stands before the viewer as the camp has what stands there. */
const standing = (mesh: Mesh): WholePart => ({ ...partOf(mesh), at: Matrix.of(mesh.computeWorldMatrix(true)), loosen: () => loosened(mesh) });
