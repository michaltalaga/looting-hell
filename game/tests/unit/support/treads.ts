import { Vector3 } from "@babylonjs/core";
import type { CampModels } from "../../../src/presentation/camp/babylon/campModels";
import type { CastMember } from "../../../src/presentation/camp/babylon/band/cast";

/** Earth heaped up beside a grave higher than this is in one's way, and somebody's middle is no nearer to it than this, in metres. A clod or a bone lying about is stepped over. */
const EARTH = { high: 0.2, off: 0.15 } as const;
/** Whoever stands at the edge of a hole may lean over it by so much, in metres. */
const EDGE = 0.1;
/** Nobody further than this from the middle of a grave is in it, in metres. */
const NEAR = 1.8;

/** Keeps a list of who trod into a grave that was open, or on the earth thrown out of it. */
export class Treads {
  private readonly found = new Map<string, string>();
  /** How far each hole reaches, by what it is drawn of. */
  private readonly holes = new WeakMap<object, { readonly wide: number; readonly long: number }>();

  look(when: string, models: CampModels, walkers: readonly CastMember[]): void {
    for (const grave of models.names.flatMap((name) => /^grave \d+(?= heap$)/.exec(name) ?? [])) {
      const [heap, pit] = ["heap", "pit"].map((part) => models.meshesOf(`${grave} ${part}`)?.find((mesh) => mesh.getTotalVertices() > 0));
      if (!heap || !pit) continue;
      const ofPit = pit.getVerticesData("position")!;
      const hole = this.holes.get(pit) ?? { wide: reachOf(ofPit, 0), long: reachOf(ofPit, 2) };
      this.holes.set(pit, hole);
      const corners = heap.getVerticesData("position")!;
      const world = heap.computeWorldMatrix(true);
      const intoIt = world.clone().invert();
      for (const { id, x, z, height } of walkers) {
        if (Math.hypot(x - world.m[12]!, z - world.m[14]!) > NEAR) continue;
        const at = Vector3.TransformCoordinates(new Vector3(x, height, z), intoIt);
        const earth = earthNear(corners, at, hole.wide);
        if (!earth.isAnywhere) continue;
        if (Math.abs(at.x) < hole.wide - EDGE && Math.abs(at.z) < hole.long - EDGE) this.note(`${id} in the hole of ${grave}`, when);
        if (earth.isNear) this.note(`${id} on the earth of ${grave}`, when);
      }
    }
  }

  get all(): readonly string[] {
    return [...this.found].map(([what, when]) => `${what}, ${when}`);
  }

  private note(what: string, when: string): void {
    if (!this.found.has(what)) this.found.set(what, when);
  }
}

const reachOf = (corners: ArrayLike<number>, axis: number): number => Array.from(corners).reduce((most, value, index) => (index % 3 === axis ? Math.max(most, Math.abs(value)) : most), 0);

/** Whether earth is heaped up anywhere, as beside a grave that is open, and whether somebody stands on the heap, on the left of a hole so wide; the few clods round the rest of it are stepped over. */
function earthNear(corners: ArrayLike<number>, at: Vector3, wide: number): { readonly isAnywhere: boolean; readonly isNear: boolean } {
  let [isAnywhere, isNear] = [false, false];
  for (let corner = 0; corner < corners.length; corner += 3) {
    if (corners[corner + 1]! < EARTH.high) continue;
    isAnywhere = true;
    if (corners[corner]! > EDGE - wide) continue;
    if (Math.hypot(corners[corner]! - at.x, corners[corner + 2]! - at.z) < EARTH.off) isNear = true;
  }
  return { isAnywhere, isNear };
}
