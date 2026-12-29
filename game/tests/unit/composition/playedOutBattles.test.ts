import { describe, expect, it } from "vitest";
import { missionsOffered, encounterOf } from "../../../src/application/queries";
import { keptBoards } from "../../../src/composition/keptBoards";
import { battlefieldOf } from "../../../src/composition/battlefieldProviders";
import { playedOutBattles } from "../../../src/composition/playedOutBattles";
import type { TerrainType } from "../../../src/domain/model/battlefield";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context, newCampaign } from "../support/fixtures";
import { wholeBand } from "../support/playedBattle";

const ctx = context();
const [mission] = missionsOffered(ctx, newCampaign(ctx));
if (!mission) throw new Error("No mission is offered");
const encounter = encounterOf(ctx, mission);
const fight = (seed: number, fields = keptBoards(battlefieldOf(LOOTING_HELL))) => playedOutBattles({ theme: LOOTING_HELL, random: new SeededRandom(seed), fields }).fight(wholeBand(), encounter);

describe("a mission's battle played out by the turn-based rules", () => {
  it("comes to a report on everybody who went, and the same one from the same dice, whatever was fought on its boards before", async () => {
    const fields = keptBoards(battlefieldOf(LOOTING_HELL));
    const first = await fight(1, fields);
    const sent = wholeBand().fighters.map(({ id }) => id);
    expect(first.fighters.map(({ fighterId }) => fighterId)).toEqual(expect.arrayContaining(sent));
    expect(first.participants.map(({ warbandId }) => warbandId)).toContain(first.winnerWarbandId);
    expect(first.rounds).toBeGreaterThan(0);
    await fight(2, fields);
    expect(await fight(1, fields)).toEqual(first);
    expect(await fight(1)).toEqual(first);
  });
});

describe("boards kept to be fought on again and again", () => {
  const { battlefield } = battlefieldOf(LOOTING_HELL);
  const [terrain, other] = battlefield.terrains as [TerrainType, TerrainType];

  it("are a few of each kind, the same whoever makes them, each with one grid", () => {
    const [mine, theirs] = [keptBoards(battlefieldOf(LOOTING_HELL), 2), keptBoards(battlefieldOf(LOOTING_HELL), 2)];
    const random = new SeededRandom(5);
    const boards = Array.from({ length: 12 }, () => mine.generator.generate(terrain, battlefield.props, random));
    expect(new Set(boards).size).toBe(2);
    const [board] = boards;
    if (!board) throw new Error("No board was made");
    expect(mine.gridOf(board)).toBe(mine.gridOf(board));
    expect(boards).toContainEqual(theirs.generator.generate(terrain, battlefield.props, new SeededRandom(6)));
    expect(mine.generator.generate(other, battlefield.props, random).terrainId).toBe(other.id);
  });
});
