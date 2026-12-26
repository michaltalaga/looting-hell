import { describe, expect, it } from "vitest";
import { linesApart } from "../../../../../src/presentation/battle/room/lines";
import { APART } from "../../../../../src/presentation/camp/onFoot/carrying";
import type { Route } from "../../../../../src/presentation/camp/onFoot/carrying";
import { bedRoom } from "../../../../../src/presentation/camp/onFoot/inTheWay";
import { inTheWayOf } from "../../../../../src/presentation/camp/onFoot/rooms";
import { BY_STRETCHER, wayToBed, wayToGrave } from "../../../../../src/presentation/camp/onFoot/routes";
import type { Obstacle } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { graveOf } from "../../../../../src/presentation/camp/road/cemetery";
import type { GroundPoint } from "../../../../../src/presentation/camp/road/ground";
import { layRoad } from "../../../../../src/presentation/camp/road/roadPlan";

const PLAN = layRoad([]);
const BED = { x: -8, z: 0, turn: 28 };
/** A stretcher and a body are so wide to either side, in metres. */
const WIDE = { litter: 0.32, body: 0.25 } as const;
const somebodyAt = (at: GroundPoint): Obstacle => ({ from: at, to: at, clear: WIDE.litter + WIDE.body });

/** How near the middle of a stretcher comes to a thing's line on its way. */
function nearest({ way }: Route, obstacle: Obstacle): number {
  const chords = Array.from({ length: Math.floor(way.long / 0.1) }, (_, step) => step * 0.1).filter((along) => along > APART);
  return Math.min(...chords.map((along) => linesApart({ from: way.at(along), to: way.at(way.behind(along, APART)) }, obstacle)));
}

describe("the way of a stretcher", () => {
  it("goes round people so far that nobody is touched where it cuts its bends", () => {
    // People who sit by the straight way to the bed, now on this side of it and now on that.
    for (const [x, z] of [[-4, 3.4], [-4.6, 2.2], [-5.1, 2.6], [-3, 4.6]] as const) {
      const somebody = somebodyAt({ x, z });
      const route = wayToBed(PLAN, BED, [somebody], null);
      expect(nearest(route, somebody)).toBeGreaterThan(WIDE.litter + WIDE.body);
    }
  });

  it("is no detour through the whole camp where there is little room", () => {
    const free = wayToBed(PLAN, BED, [], null).way.long;
    const row = Array.from({ length: 9 }, (_, index) => somebodyAt({ x: -10 + index * 1.7, z: 3.6 }));
    expect(wayToBed(PLAN, BED, row, null).way.long).toBeLessThan(free + 6);
  });

  it("ends lengthwise over the bed, coming from its foot", () => {
    const { way, waitsAt } = wayToBed(PLAN, BED, inTheWayOf(BY_STRETCHER, bedRoom({ ...BED, x: -9.5 })), null);
    expect(way.at(way.long).turn).toBeCloseTo(BED.turn - 180, 0);
    expect(waitsAt).toBeNull();
  });

  it("has whoever comes later wait further back", () => {
    const waits = (behind: number) => [wayToBed(PLAN, BED, [], behind), wayToGrave(PLAN, graveOf(5), [], behind)].map(({ waitsAt }) => waitsAt!);
    const [first, second] = [waits(0), waits(6)];
    for (const [kind, far] of first.entries()) expect(far - second[kind]!).toBeCloseTo(6, 1);
  });
});
