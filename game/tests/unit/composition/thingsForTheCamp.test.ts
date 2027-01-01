import { describe, expect, it } from "vitest";
import { findSigns } from "../../../src/application/battle/tactics/goalSign";
import { encounterOf, previewMuster } from "../../../src/application/queries";
import { composeTactics } from "../../../src/composition/composeTactics";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { STANDARD_SIMULATION, SimulatedBattle } from "../../../src/infrastructure/battle/simulatedBattle";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context, mustered, ScriptedRandom } from "../support/fixtures";

const SEEDS = [1, 2, 3, 4, 5, 6];
const ctx = context();
const needed = LOOTING_HELL.home.growth!.newcomers.flatMap((newcomer) => (newcomer.needs ? [{ ...newcomer, needs: newcomer.needs }] : []));
const roster = previewMuster(ctx, mustered(ctx)).roster;
const raidsIn = (districtId: string) => LOOTING_HELL.hell!.flatMap(({ districts }) => districts).find(({ id }) => id === districtId)!.raids;
/** The fights on every raid there is where a thing is, while somebody waits for it, a few battles of each. */
const fights = needed.flatMap(({ improvementId, needs: { lootId, districtId } }) => {
  const camp = mustered(ctx);
  const state: CampaignState = { ...camp, home: { levels: {}, growth: { here: [improvementId], site: 0 } } };
  return raidsIn(districtId).map((raid) => ({ lootId, name: raid.id, encounter: { ...encounterOf(ctx, raid, state), wanted: [lootId] } }));
});

describe("a thing that the camp waits for", () => {
  it.each(fights)("lies once in every battle of $name, known of from the first and with no price on it", ({ lootId, encounter }) => {
    for (const seed of SEEDS) {
      const { battle } = composeTactics({ roster, encounter, view: { show: () => undefined }, random: new SeededRandom(seed), finish: () => undefined });
      battle.start();
      const finds = battle.state.battle.plunder?.finds.filter((find) => find.lootId === lootId) ?? [];
      expect(finds, `dice ${seed}`).toMatchObject([{ isKnown: true, forCamp: true, bulk: "hands", carrierId: null }]);
      const signs = findSigns(battle.state, "south").filter(({ id }) => id === finds[0]!.id);
      expect(signs).toHaveLength(1);
      expect(signs[0]?.worth).toBeUndefined();
    }
  });

  it("is what a battle played by the dice brings home first", async () => {
    const { lootId, encounter } = fights[0]!;
    const hoard = { count: { min: 3, max: 3 }, goods: [{ loot: "silver-chalice", weight: 1 }] };
    const fought = await new SimulatedBattle(ctx.theme, new ScriptedRandom([0]), { ...STANDARD_SIMULATION, drawChance: 0, takenOutChance: 0 }).fight(roster, { ...encounter, hoard });
    expect(fought.loot[0]?.items.map((item) => item.lootId).slice(0, 2)).toEqual([lootId, "silver-chalice"]);
  });
});
