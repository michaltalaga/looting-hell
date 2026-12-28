import { beforeEach, describe, expect, it } from "vitest";
import type { Sight } from "../../../../../src/presentation/battle/boardSight";
import { HIGHEST_PITCH, LEAST_HIGH, LOWEST_PITCH, mostHigh } from "../../../../../src/presentation/battle/boardSight";
import { BoardViewer } from "../../../../../src/presentation/battle/stage/boardViewer";
import { shownBoard } from "../../../support/battleShown";

const BOARD = shownBoard();
const START: Sight = { aim: { x: 10, z: 10 }, yaw: 0, pitch: 0.7, metresHigh: 15 };

describe("somebody who looks at a board", () => {
  let viewer: BoardViewer;

  beforeEach(() => {
    viewer = new BoardViewer();
    viewer.show(BOARD, START);
  });

  it("sees nothing before there is a board, whatever they do", () => {
    const early = new BoardViewer();
    early.pan(1, 1);
    early.turn(1);
    early.zoom(1);
    early.lookFrom(START);
    expect(early.sight).toBeNull();
  });

  it("moves to their own right and forward, whichever way they look", () => {
    viewer.pan(2, 3);
    expect(viewer.sight?.aim).toEqual({ x: 12, z: 13 });
    // Turned to look along +x, their right is toward -z.
    viewer.lookFrom({ ...START, yaw: Math.PI / 2 });
    viewer.pan(2, 3);
    expect(viewer.sight?.aim.x).toBeCloseTo(13);
    expect(viewer.sight?.aim.z).toBeCloseTo(8);
  });

  it("never looks past the board's edges", () => {
    viewer.pan(100, -100);
    expect(viewer.sight?.aim).toEqual({ x: BOARD.width, z: 0 });
    viewer.pan(-1, 1);
    expect(viewer.sight?.aim).toEqual({ x: BOARD.width - 1, z: 1 });
  });

  it("turns, and comes nearer by as large a share at each step, but never too near or too far", () => {
    viewer.turn(0.5);
    expect(viewer.sight?.yaw).toBe(-0.5);
    const highAfter = (steps: number) => {
      viewer.zoom(steps);
      return viewer.sight!.metresHigh;
    };
    const [once, twice] = [highAfter(0.2), highAfter(0.2)];
    expect(once).toBeLessThan(START.metresHigh);
    expect(twice / once).toBeCloseTo(once / START.metresHigh);
    expect(highAfter(100)).toBe(LEAST_HIGH);
    expect(highAfter(-100)).toBe(mostHigh(BOARD));
  });

  it("looks no steeper and no more level than any look can show", () => {
    viewer.lookFrom({ ...START, pitch: 3 });
    expect(viewer.sight?.pitch).toBe(HIGHEST_PITCH);
    viewer.lookFrom({ ...START, pitch: 0 });
    expect(viewer.sight?.pitch).toBe(LOWEST_PITCH);
  });
});
