import { describe, expect, it } from "vitest";
import type { Room } from "../../../../../../src/presentation/battle/room/room";
import { BAND, between } from "../../../../../../src/presentation/battle/room/room";
import type { Carrying } from "../../../../../../src/presentation/camp/onFoot/carrying";
import { roomsBy } from "../../../../../../src/presentation/camp/onFoot/home/rightOfWay";
import { FROM_ITS_MIDDLE } from "../../../../../../src/presentation/camp/onFoot/stretcher";

const { front, rear } = FROM_ITS_MIDDLE;
/** Beside a stretcher this far from its middle, in metres, a hand reaches so far over it. */
const [BESIDE, REACHES] = [0.74, 0.57];

const standsThere = { stands: [{ from: { x: 0, z: -rear }, to: { x: 0, z: front } }], loses: null } as unknown as Carrying;
/** What somebody takes who stands beside a stretcher and reaches toward it at this height, in metres. */
const reachingAt = (height: number, z: number): Room => [{ band: Math.floor(height / BAND), from: { x: BESIDE, z }, to: { x: BESIDE - REACHES, z }, reach: 0.05 }];
const free = (room: Room) => Math.min(...roomsBy(standsThere).map((taken) => between(taken, room)));

describe("the room of a stretcher that stands somewhere with its bearers", () => {
  it("lets a hand reach over whoever lies on it, but not through them, nor through a bearer", () => {
    expect(free(reachingAt(1.1, 0))).toBeGreaterThan(0);
    expect(free(reachingAt(0.8, 0))).toBeLessThan(0);
    for (const z of [front, -rear]) expect(free(reachingAt(1.1, z))).toBeLessThan(0);
  });
});
