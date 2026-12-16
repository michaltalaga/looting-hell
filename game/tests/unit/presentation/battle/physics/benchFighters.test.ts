import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SeededRandom } from "../../../../../src/infrastructure/random/seededRandom.ts";
import { benchFighters } from "../../../../../src/presentation/battle/babylon/physics/bench/benchFighters.ts";

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../../public");
const FIT = { turn: { x: 0, y: 90, z: 0 }, offset: { x: 0, y: 0.1, z: 0 } };

describe("benchFighters", () => {
  const fighters = benchFighters(new SeededRandom(3), 30, (id) => (id === "sword" ? FIT : null));

  it("stands the fighters apart in a crowd, each with its own id", () => {
    expect(new Set(fighters.map(({ fighter }) => fighter.id)).size).toBe(30);
    for (const { fighter } of fighters) {
      for (const { fighter: other } of fighters) if (other !== fighter) expect(Math.hypot(other.at.x - fighter.at.x, other.at.z - fighter.at.z)).toBeGreaterThan(0.5);
    }
  });

  it("dresses each in a body and parts the game has made, in skin and some clothes, holding a weapon by its fit", () => {
    for (const { figure } of fighters) {
      expect(existsSync(resolve(PUBLIC, figure.body))).toBe(true);
      expect(figure.show).toEqual(expect.arrayContaining(["body", "head", "eyes", "shirt", "trousers", "boots"]));
      expect(figure.tints["body"]).toBe(figure.tints["head"]);
      expect(figure.held.some((part) => part.bone === "socket_hand_r")).toBe(true);
      for (const part of figure.held) {
        expect(existsSync(resolve(PUBLIC, part.model))).toBe(true);
        expect(part.fit).toBe(part.model.endsWith("/sword.glb") ? FIT : null);
      }
    }
    expect(fighters.some(({ figure }) => figure.held.some((part) => part.fit === FIT))).toBe(true);
  });

  it("dresses the same crowd for the same seed", () => {
    expect(benchFighters(new SeededRandom(9), 5, () => null)).toEqual(benchFighters(new SeededRandom(9), 5, () => null));
  });
});
