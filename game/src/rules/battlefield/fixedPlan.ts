import type { BoardPlan } from "../../domain/battle/ports/boardMaking";
import type { Area, Point } from "../../domain/battle/point";
import type { FixedGround, TerrainRoad } from "../../domain/model/battlefield";
import { eased } from "../../domain/shares";

/** How long a piece of a bending road is that is laid as one, in metres. */
const ROAD_PIECE = 0.5;
/** How far round a guard's post, and a stop of their round, the ground stays free, in metres. */
const POST_ROOM = 1.2;
/** How deep the strip is that the ways over a board lead to, in metres. */
const FAR_STRIP = 4;

/** A layout's plan for a board that something of is fixed: its road and its guards' posts stay clear too, and its ways lead only as far as it is open. */
export function fixedPlan(plan: BoardPlan, { road, watches, waysLead }: FixedGround): BoardPlan {
  const [near, ...far] = plan.deployment;
  const paving = road ? pavingOf(road) : [];
  const kept = watches.flat().flatMap(({ posts, round = [] }) => [...posts.map(({ at }) => at), ...round]).map(roomRound);
  return {
    ...plan,
    clear: [...plan.clear, ...paving, ...kept],
    deployment: near ? [near, ...far.map((strip) => ({ ...strip, z0: waysLead - FAR_STRIP, z1: waysLead }))] : [],
    surfaces: [...plan.surfaces, ...paving.map((area) => ({ kind: "road", area }))],
  };
}

const roomRound = ({ x, z }: Point): Area => ({ x0: x - POST_ROOM, z0: z - POST_ROOM, x1: x + POST_ROOM, z1: z + POST_ROOM });

/** A road's pieces one after another from its first spot to its last, each across the way it goes on the whole. */
function pavingOf({ width, through }: TerrainRoad): readonly Area[] {
  const [first, last] = [through[0], through.at(-1)];
  if (!first || !last) return [];
  return Array.from({ length: Math.ceil((last.z - first.z) / ROAD_PIECE) }, (_, piece) => {
    const z0 = first.z + piece * ROAD_PIECE;
    const z1 = Math.min(last.z, z0 + ROAD_PIECE);
    const x = middleAt((z0 + z1) / 2, through);
    return { x0: x - width / 2, z0, x1: x + width / 2, z1 };
  });
}

/** Where the middle of a road is this far along: it bends evenly from each spot to the next. */
function middleAt(z: number, through: readonly Point[]): number {
  const next = Math.max(1, through.findIndex((spot) => spot.z >= z));
  const [from, to] = [through[next - 1], through[next]] as [Point, Point];
  return from.x + (to.x - from.x) * eased((z - from.z) / (to.z - from.z));
}
