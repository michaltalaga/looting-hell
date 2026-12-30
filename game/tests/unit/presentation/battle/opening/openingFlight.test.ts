import { describe, expect, it } from "vitest";
import { HIGHEST_PITCH, LOWEST_PITCH, mostHigh } from "../../../../../src/presentation/battle/boardSight";
import { cutOver, flightOver, LANDED } from "../../../../../src/presentation/battle/opening/openingFlight";
import { FIELD_SECONDS } from "../../../../../src/presentation/battle/opening/openingTimeline";
import { openingOnBand } from "../../../../../src/presentation/battle/tactics/openingView";
import { shownBoard } from "../../../support/battleShown";
import { inPicture, shows } from "../../../support/inPicture";

const ASPECT = 1280 / 800;
const board = shownBoard({ width: 36, depth: 36 });
const landing = openingOnBand(1280, 800)(board);
const STEP = 1 / 60;

describe("the camera's flight as a battle opens", () => {
  const flight = flightOver(board, landing, ASPECT);

  it("shows the whole field from its side first, the player's edge on the left", () => {
    const seen = flight(FIELD_SECONDS);
    for (const [x, z] of [[0, 0], [36, 0], [0, 36], [36, 36]] as const) {
      expect(shows(seen, { x, z }, ASPECT)).toBe(true);
      expect(inPicture(seen, { x, z }, ASPECT).x < 0).toBe(z === 0);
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

  it("shows the field from where it is to be seen first, where that is said, as much of it on a narrow screen, and flies to the same landing", () => {
    const firstSight = { at: { x: 20, z: 24 }, turn: -34, metresHigh: 30 };
    const seenFirst = { ...board, firstSight };
    const seen = flightOver(seenFirst, landing, ASPECT)(FIELD_SECONDS);
    expect(seen).toMatchObject({ aim: firstSight.at, yaw: expect.closeTo((-34 / 180) * Math.PI) });
    const [upright, wide] = [412 / 839, 16 / 9].map((aspect) => flightOver(seenFirst, landing, aspect)(FIELD_SECONDS));
    expect(wide!.metresHigh).toBe(firstSight.metresHigh);
    expect(upright!.metresHigh).toBeGreaterThan(wide!.metresHigh);
    expect(upright!.metresHigh).toBeLessThanOrEqual(mostHigh(board));
    expect(flightOver(seenFirst, landing, ASPECT)(LANDED)).toEqual(landing);
  });

  it("only cuts from the whole field to the landing for a player who asked for less motion", () => {
    const cut = cutOver(board, landing, ASPECT);
    expect(cut(0)).toEqual(flight(FIELD_SECONDS));
    expect(cut(FIELD_SECONDS - STEP)).toEqual(cut(0));
    expect(cut(FIELD_SECONDS)).toEqual(landing);
  });
});
