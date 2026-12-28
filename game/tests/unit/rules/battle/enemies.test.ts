import { describe, expect, it } from "vitest";
import type { BattleEncounter } from "../../../../src/domain/contracts/battleEncounter";
import type { BattleReadyRoster, RosterFighter } from "../../../../src/domain/contracts/battleReadyRoster";
import { FOES } from "../../../../src/domain/battle/ports/enemy";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { missionGuards } from "../../../../src/rules/battle/enemies/missionGuards";
import { rivalBand } from "../../../../src/rules/battle/enemies/rivalBand";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";

const theme = LOOTING_HELL;
const [own, other] = theme.warbandTypes;
const weapon = theme.equipment.find((item) => item.weapon);
const gear = theme.equipment.find((item) => !item.weapon);

const fighter = (id: string): RosterFighter => ({ id, name: id, recruitId: "any", stats: { move: 4 }, equipment: [weapon, gear].flatMap((item) => (item ? [item.id] : [])) });
const roster: BattleReadyRoster = { warbandId: "w", warbandName: "Ours", warbandTypeId: own?.id ?? "", rating: 70, fighters: ["a", "b", "c"].map(fighter), abilities: [] };
const encounter: BattleEncounter = { name: "The gate", opposition: { name: "The watch", rating: 40, fighters: [fighter("imp-1")] }, terrains: [] };
const random = new SeededRandom(3);

describe("who stands against a roster", () => {
  it("is a mission's own guards, with the weapons among their gear, who are paid for by the mission alone", () => {
    const enemy = missionGuards({ roster, encounter, theme, random });
    expect([enemy?.name, enemy?.rating, enemy?.kindsId, enemy?.paidForEach]).toEqual(["The watch", 40, FOES, 0]);
    expect(enemy?.fighters.map(({ id, weapons }) => [id, weapons.map((one) => one.id)])).toEqual([["imp-1", [weapon?.id]]]);
    expect(missionGuards({ roster, theme, random })).toBeNull();
  });

  it("is a band of another warband as large as the roster where there is no mission, paid for one by one", () => {
    const enemy = rivalBand({ roster, theme, random });
    expect([enemy?.kindsId, enemy?.rating, enemy?.fighters.length]).toEqual([other?.id, roster.rating, roster.fighters.length]);
    expect(enemy?.paidForEach).toBeGreaterThan(0);
    expect(new Set(enemy?.fighters.map(({ id }) => id)).size).toBe(roster.fighters.length);
    expect(enemy?.fighters.every(({ weapons }) => weapons.length > 0)).toBe(true);
  });
});
