import { describe, expect, it } from "vitest";
import type { Point } from "../../../../src/domain/battle/point";
import type { BoardStage, Placed } from "../../../../src/presentation/battle/boardStage";
import type { CanvasBox } from "../../../../src/presentation/battle/pickBox";
import type { SignPlace } from "../../../../src/presentation/battle/signPlace";
import { signPlace } from "../../../../src/presentation/battle/signPlace";
import { MAP_HEIGHT, MapStage, MAP_WIDTH } from "../../support/mapStage";

/** What a panel at the left and a bar at the top leave of the picture. */
const CLEAR: CanvasBox = { left: 200, top: 60, right: MAP_WIDTH, bottom: MAP_HEIGHT };
/** That panel is no higher than this, so there is board to be seen under it. */
const PANEL_ENDS = 400;
const PANELS: readonly CanvasBox[] = [{ left: 0, top: 0, right: MAP_WIDTH, bottom: 60 }, { left: 0, top: 60, right: 200, bottom: PANEL_ENDS }];
const MIDDLE = { x: 500, y: 330 };

/** Twelve metres from top to bottom, with 10, 10 in the middle; it notes what was looked for on it. */
class NotingStage extends MapStage {
  readonly asked: Point[] = [];

  constructor() {
    super({ aim: { x: 10, z: 10 }, yaw: 0, pitch: 1, metresHigh: 12 });
  }

  override screenSpots(things: readonly Placed[]) {
    this.asked.push(...things.map(({ at }) => at));
    return super.screenSpots(things);
  }
}

/** Where the sign for a spot stands on such a map. */
const placed = (at: Point, stage = new NotingStage()) => signPlace({ id: "strongbox", at }, stage as unknown as BoardStage, { width: MAP_WIDTH, height: MAP_HEIGHT, over: () => PANELS, clear: () => CLEAR });

const stalkOf = (place: SignPlace) => ("stalk" in place ? place.stalk : Number.NaN);
const pointsOf = (place: SignPlace) => ("points" in place ? place.points : Number.NaN);

const expectWithin = ({ x, y }: { readonly x: number; readonly y: number }) => {
  expect(x).toBeGreaterThan(CLEAR.left);
  expect(x).toBeLessThan(CLEAR.right);
  expect(y).toBeGreaterThan(CLEAR.top);
  expect(y).toBeLessThan(CLEAR.bottom);
};

describe("the place of a sign over the board", () => {
  it("is over its spot while that is in sight, and lower only where there is no room above", () => {
    const [low, high] = [placed({ x: 11, z: 9 }), placed({ x: 11, z: 14 })];
    expect(low).toMatchObject({ x: 450, y: 350 });
    expect(high).toMatchObject({ x: 450, y: 100 });
    expect(stalkOf(high)).toBeLessThan(stalkOf(low));
    expect(high.y - stalkOf(high)).toBeGreaterThan(CLEAR.top);
  });

  it("is over its spot where that is seen under a panel", () => {
    const place = placed({ x: 4, z: 6 });
    expect(place).toMatchObject({ x: 100, y: 500 });
    expect(stalkOf(place)).toBeLessThan(place.y - PANEL_ENDS);
  });

  it("is at the edge of what is clear while the spot is out of sight or under a panel, and points there", () => {
    const [right, below, underPanel] = [placed({ x: 40, z: 9.4 }), placed({ x: 12, z: -30 }), placed({ x: 4, z: 9.4 })];
    for (const place of [right, below, underPanel]) expectWithin(place);
    expect(right.x).toBeGreaterThan(MIDDLE.x);
    expect(pointsOf(right)).toBeCloseTo(Math.PI / 2, 1);
    expect(below.y).toBeGreaterThan(MIDDLE.y);
    expect(Math.abs(pointsOf(below))).toBeGreaterThan(Math.PI - 0.2);
    expect(underPanel.x).toBeLessThan(MIDDLE.x);
    expect(pointsOf(underPanel)).toBeCloseTo(-Math.PI / 2, 1);
  });

  it("never looks in the picture for what is behind the viewer's back, but for a spot on the way there", () => {
    const stage = new NotingStage();
    const place = placed({ x: 10, z: -200 }, stage);
    expect(place.y).toBeGreaterThan(MIDDLE.y);
    // To see twelve metres, the viewer stands some 15 m off.
    expect(stage.asked[0]!.x).toBe(10);
    expect(stage.asked[0]!.z).toBeGreaterThan(-15);
    expect(stage.asked[0]!.z).toBeLessThan(0);
  });
});
