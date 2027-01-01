import { describe, expect, it } from "vitest";
import type { Obstacle } from "../../../../../src/domain/battle/board";
import type { Sight } from "../../../../../src/presentation/battle/boardSight";
import { closeOn } from "../../../../../src/presentation/battle/ending/endingFlight";
import { obstacleOn } from "../../../support/battleFixtures";
import { shownBoard } from "../../../support/battleShown";

const fallen = { x: 10, z: 10 };
/** The player watched along +z, so what stands at a lower z is before the fallen. */
const watched: Sight = { aim: { x: 5, z: 5 }, yaw: 0, pitch: 0.8, metresHigh: 14 };

/** Something standing on the board, so many metres to the right of the fallen and nearer the player. */
const standing = (right: number, nearer: number, height = 2, wide = 1): Obstacle => obstacleOn({ x0: fallen.x + right - wide / 2, x1: fallen.x + right + wide / 2, z0: fallen.z - nearer - 0.5, z1: fallen.z - nearer + 0.5 }, { height, cover: "none" });

const turnPast = (...obstacles: Obstacle[]): number => Math.abs(closeOn(fallen, watched, shownBoard({ obstacles })).yaw - watched.yaw);

describe("the camera closing in on the last to fall", () => {
  it("stays near the side the player watched from while nothing is in between, and no further off than they were", () => {
    const sight = closeOn(fallen, watched, shownBoard());
    expect(sight.aim).toEqual(fallen);
    expect(sight.metresHigh).toBeLessThan(watched.metresHigh);
    expect(turnPast()).toBeLessThan(0.3);
    expect(closeOn(fallen, { ...watched, metresHigh: 5 }, shownBoard()).metresHigh).toBe(5);
    // Something larger than people is seen from further off.
    expect(closeOn(fallen, { ...watched, metresHigh: 30 }, shownBoard(), 15).metresHigh).toBe(15);
  });

  it("goes round what stands before the fallen", () => {
    expect(turnPast(standing(0, 1.2))).toBeGreaterThan(turnPast());
  });

  it("minds nothing that is behind the fallen, or too low or too far to hide them", () => {
    expect(turnPast(standing(0, -1.5))).toBe(turnPast());
    expect(turnPast(standing(0, 1.2, 0.4))).toBe(turnPast());
    expect(turnPast(standing(0, 6))).toBe(turnPast());
  });

  it("still finds a side where something stands all round, the one that hides least", () => {
    const walls = [standing(0, 1.5, 3, 5), standing(0, -1.5, 3, 5), standing(3, 0, 3), standing(-3, 0, 3)];
    expect(turnPast(...walls)).toBeGreaterThan(turnPast());
  });
});
