import { describe, expect, it } from "vitest";
import type { Point } from "../../../../../src/domain/battle/point";
import type { Sight } from "../../../../../src/presentation/battle/boardSight";
import { distanceFor, FIELD_OF_VIEW, HIGHEST_PITCH, LOWEST_PITCH, mostHigh } from "../../../../../src/presentation/battle/boardSight";
import { cutOver, flightOver, LANDED } from "../../../../../src/presentation/battle/opening/openingFlight";
import { BATTLE_SECONDS } from "../../../../../src/presentation/battle/opening/openingTimeline";
import { openingOnBand } from "../../../../../src/presentation/battle/tactics/openingView";
import { boardOf } from "../../../support/battleFixtures";

const ASPECT = 1280 / 800;
const board = { ...boardOf(), width: 36, depth: 36 };
const landing = openingOnBand(1280, 800)(board);
const STEP = 1 / 60;

/** Where a spot of the ground falls in the picture, from -1 at its left and bottom edges to 1 at the others. */
function inPicture(at: Point, { aim, yaw, pitch, metresHigh }: Sight): { readonly x: number; readonly y: number } {
  const [east, north] = [at.x - aim.x, at.z - aim.z];
  const [right, ahead] = [east * Math.cos(yaw) - north * Math.sin(yaw), east * Math.sin(yaw) + north * Math.cos(yaw)];
  const half = Math.tan(FIELD_OF_VIEW / 2) * (distanceFor(metresHigh) + ahead * Math.cos(pitch));
  return { x: right / half / ASPECT, y: (ahead * Math.sin(pitch)) / half };
}

describe("the camera's flight as a battle opens", () => {
  const flight = flightOver(board, landing, ASPECT);

  it("shows the whole field from its side first, the player's edge on the left", () => {
    const seen = flight(BATTLE_SECONDS);
    for (const [x, z] of [[0, 0], [36, 0], [0, 36], [36, 36]] as const) {
      const spot = inPicture({ x, z }, seen);
      expect(Math.abs(spot.x)).toBeLessThan(1);
      expect(Math.abs(spot.y)).toBeLessThan(1);
      expect(spot.x < 0).toBe(z === 0);
    }
  });

  it("ends exactly on the view the battle starts with, and stays there", () => {
    expect(flight(LANDED)).toEqual(landing);
    expect(flight(LANDED + 100)).toEqual(landing);
  });

  it("keeps moving without a jump, within what every look can show", () => {
    let before = flight(0);
    for (let seconds = STEP; seconds <= LANDED; seconds += STEP) {
      const now = flight(seconds);
      expect(Math.abs(now.yaw - before.yaw)).toBeLessThan(0.05);
      expect(Math.hypot(now.aim.x - before.aim.x, now.aim.z - before.aim.z)).toBeLessThan(1);
      expect(Math.abs(Math.log(now.metresHigh / before.metresHigh))).toBeLessThan(0.05);
      expect(now).not.toEqual(before);
      expect(now.pitch).toBeGreaterThan(LOWEST_PITCH);
      expect(now.pitch).toBeLessThan(HIGHEST_PITCH);
      expect(now.metresHigh).toBeLessThanOrEqual(mostHigh(board));
      before = now;
    }
  });

  it("stays within what a look can show on an upright screen too", () => {
    const upright = flightOver(board, landing, 412 / 839);
    for (let seconds = 0; seconds <= LANDED; seconds += STEP) expect(upright(seconds).metresHigh).toBeLessThanOrEqual(mostHigh(board));
  });

  it("only cuts from the whole field to the landing for a player who asked for less motion", () => {
    const cut = cutOver(board, landing, ASPECT);
    expect(cut(0)).toEqual(flight(BATTLE_SECONDS));
    expect(cut(BATTLE_SECONDS - STEP)).toEqual(cut(0));
    expect(cut(BATTLE_SECONDS)).toEqual(landing);
  });
});
