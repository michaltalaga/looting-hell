import { spotOf } from "../../../domain/battle/footprint";
import type { OpeningPlan, Post, Watch } from "../../../domain/battle/ports/openingPlan";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import type { GuardGroupPosts, GuardPost } from "../../../domain/model/battlefield";
import { pickFrom } from "../../../domain/ports/randomSource";
import { cellsAt } from "../freeWalk/sharedSpots";

/** Guards at the posts a battlefield keeps for them, set out in one of the ways it has for that, thrown for; all else as the plan under it has it. */
export function keptPosts(ways: readonly (readonly GuardGroupPosts[])[], otherwise: OpeningPlan): OpeningPlan {
  return {
    ...otherwise,
    watches(_board, space, _entrance, _guards, random): readonly Watch[] {
      const taken: Point[] = [];
      return pickFrom(random, ways).map(({ posts, round = [], stays = false }) => {
        const kept = posts.flatMap((post) => {
          const [at] = cellsAt(space, post.at, 1, (cell) => taken.some((other) => space.crowds(other, cell)));
          if (!at) return [];
          taken.push(at);
          return [postAt(at, post)];
        });
        return { posts: kept, round: [...kept.slice(0, 1).map(({ at }) => at), ...round.map((stop) => nearest(space, stop))], ...(stays && { stays }) };
      });
    },
  };
}

const postAt = (at: Point, { turn, foe }: GuardPost): Post => ({ at, facing: spotOf({ at: { x: 0, z: 0 }, turn }, 0, 1), ...(foe ? { keptFor: foe } : {}) });

/** The cell nearest to a spot that anybody can stand on. */
const nearest = (space: GridSpace, spot: Point): Point => cellsAt(space, spot, 1, () => false)[0] ?? spot;
