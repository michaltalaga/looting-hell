import { describe, expect, it } from "vitest";
import { crewOf } from "../../../balance/crew/crew.ts";
import { jobPlayer } from "../../../balance/play/playJob.ts";
import type { WorldWith } from "../../../balance/play/world.ts";
import type { MissionOrder } from "../../../balance/studies/oneMission.ts";
import { studyOneMission } from "../../../balance/studies/oneMission.ts";
import type { BattleEncounter } from "../../../src/domain/contracts/battleEncounter";
import type { BattleReadyRoster } from "../../../src/domain/contracts/battleReadyRoster";
import { isForWarband } from "../../../src/domain/model/mission";
import { everyMissionOf } from "../../../src/domain/model/theme";
import { SimulatedBattle } from "../../../src/infrastructure/battle/simulatedBattle";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { decided, quickWorld, worldFoughtBy } from "./quickWorld.ts";

const [MOB] = LOOTING_HELL.warbandTypes;
if (!MOB) throw new Error("There is no warband");
const LEADER = MOB.recruits.find(({ leads }) => leads)!;
const HIRED = MOB.recruits.find(({ hireable }) => hireable)!;
const TEAM = [LEADER.id, HIRED.id, HIRED.id];
const EVERY_MISSION = everyMissionOf(LOOTING_HELL).filter((mission) => isForWarband(mission, MOB.id));
const RAID = LOOTING_HELL.hell![0]!.districts[0]!.raids[0]!;

const study = (worldWith: WorldWith, order: Partial<MissionOrder> = {}, onPlayed?: (done: number) => void) => studyOneMission(crewOf([jobPlayer(worldWith)]), worldWith, { warbandId: MOB.id, missionId: RAID.id, team: TEAM, experience: 0, times: 4, seed: 1, ...order }, onPlayed);

/** Fights it once, and tells who was sent against whom. */
async function sent(order: Partial<MissionOrder>): Promise<{ readonly roster: BattleReadyRoster; readonly encounter: BattleEncounter | undefined }> {
  const seen: { roster: BattleReadyRoster; encounter: BattleEncounter | undefined }[] = [];
  await study(worldFoughtBy((theme, random) => ({ fight: (roster, encounter) => (seen.push({ roster, encounter }), new SimulatedBattle(theme, random).fight(roster, encounter)) })), { times: 1, ...order });
  return seen[0]!;
}

describe("a mission fought over and over by one team", () => {
  it.each(EVERY_MISSION.map(({ id }) => [id]))("may be %s, as any the game has, with everybody picked and nobody else", async (missionId) => {
    const { roster, encounter } = await sent({ missionId });
    expect(roster.fighters.map(({ recruitId }) => recruitId)).toEqual(TEAM);
    expect(encounter?.opposition.fighters.length).toBeGreaterThan(0);
  });

  it("tells how often it was won, who fell, and how it went with other dice each time", async () => {
    const won = await study(decided(true, false));
    expect(won).toMatchObject({ done: { value: 1 }, fell: 0, died: 0, byFallen: [1, 0, 0, 0] });
    expect(won.types.map(({ typeId, count, falls }) => [typeId, count, falls])).toEqual([[LEADER.id, 1, 0], [HIRED.id, 2, 0]]);
    const lost = await study(decided(false, true), { times: 30 });
    expect(lost).toMatchObject({ done: { value: 0 }, fell: 3, byFallen: [0, 0, 0, 1] });
    expect(lost.died).toBeGreaterThan(0);
    expect(lost.left).toBeLessThan(Object.values(lost.gold).reduce((sum, gold) => sum + gold, 0));
    const [once, again] = [await study(quickWorld, { times: 12 }), await study(quickWorld, { times: 12 })];
    expect(again).toEqual(once);
    expect(once.byFallen.filter((share) => share > 0).length).toBeGreaterThan(1);
    expect(once.byFallen.reduce((sum, share) => sum + share)).toBeCloseTo(1);
  });

  it("doesn't count a mission as won where the guards were beaten and what they went for was left there", async () => {
    const leftThere = worldFoughtBy((theme, random) => ({ fight: async (roster, encounter) => ({ ...(await new SimulatedBattle(theme, random).fight(roster, encounter)), winnerWarbandId: roster.warbandId, objectiveMet: false }) }));
    expect((await study(leftThere)).done.value).toBe(0);
  });

  it("tells of a fight lost at the very beginning of a game like of any other, and that nobody is paid for it", async () => {
    const { fell, gold, done } = await study(decided(false, true), { missionId: LOOTING_HELL.opening!.id });
    expect([fell, done.value, gold["wages"]]).toEqual([3, 0, undefined]);
  });

  it("sends a band to whatever asks for a permit with the permit it has by then", async () => {
    const asked = EVERY_MISSION.filter(({ guards }) => guards.groups.some(({ asksFor }) => asksFor !== undefined));
    expect(asked.length).toBeGreaterThan(0);
    for (const { id } of asked) expect((await sent({ missionId: id })).encounter?.letBy?.length, id).toBeGreaterThan(0);
  });

  it("is fought by fighters at the level that their experience makes", async () => {
    const strengthOf = ({ roster }: { readonly roster: BattleReadyRoster }) => roster.fighters.reduce((all, { stats }) => all + Object.values(stats).reduce((sum, stat) => sum + stat, 0), 0);
    expect(strengthOf(await sent({ experience: 100 }))).toBeGreaterThan(strengthOf(await sent({})));
  });

  it("says how far it has come", async () => {
    const counted: number[] = [];
    await study(quickWorld, { times: 3 }, (done) => counted.push(done));
    expect(counted).toEqual([1, 2, 3]);
  });

  it("refuses a mission that isn't there", async () => {
    await expect(study(quickWorld, { missionId: "nowhere" })).rejects.toThrow(/nowhere/);
  });
});
