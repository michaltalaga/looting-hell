import { describe, expect, it } from "vitest";
import { placeTintOf } from "../../../src/presentation/battle/babylon/pixel/touches/placeColours";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { TRIAL_TERRAINS } from "../../../src/themes/trialBattle/trialTerrains";

/** Two places whose tints differ by less than this in all, in Oklab, look alike. */
const ALIKE = 0.02;

describe.each([["the game's", LOOTING_HELL.battlefield?.terrains ?? []], ["the trial's", TRIAL_TERRAINS]])("%s places", (_whose, terrains) => {
  it("each have colours of their own", () => {
    expect(terrains.length).toBeGreaterThan(0);
    expect(terrains.filter(({ mood }) => !mood.colours).map(({ id }) => id)).toEqual([]);
  });

  it("are no two alike on the same kind of ground", () => {
    const tints = terrains.map(({ id, soil, mood }) => ({ id, soil, tint: [...placeTintOf(mood.colours!.shadows), ...placeTintOf(mood.colours!.lights)] }));
    const alike = tints.flatMap((one, index) => tints.slice(index + 1).filter((other) => other.soil === one.soil && Math.hypot(...one.tint.map((lean, which) => lean - other.tint[which]!)) < ALIKE).map((other) => `${one.id} and ${other.id}`));
    expect(alike).toEqual([]);
  });
});
