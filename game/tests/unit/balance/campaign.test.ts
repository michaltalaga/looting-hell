import { describe, expect, it } from "vitest";
import { readChange } from "../../../balance/changes/change.ts";
import type { CampaignJob, CampaignTale } from "../../../balance/play/job.ts";
import { playCampaign } from "../../../balance/play/playCampaign.ts";
import type { WorldWith } from "../../../balance/play/world.ts";
import type { Practice } from "../../../balance/player/practice.ts";
import { raidsOf } from "../../../src/domain/model/hell";
import type { BattleReportSource } from "../../../src/domain/ports/battleReportSource";
import { SimulatedBattle } from "../../../src/infrastructure/battle/simulatedBattle";
import { BAND_OF_SIX } from "../../bandOfSix.ts";
import { SIX_START, context } from "../support/fixtures";
import { quickWorld, worldFoughtBy } from "./quickWorld.ts";

const [band] = context().theme.warbandTypes;
if (!band) throw new Error("There is no warband");
const missions = context().missions.everyMissionFor(band.id).map(({ id }) => id);

/** A player who takes all fighters for alike and every mission for one that three win every other time. */
const guardedBy = (strength: number) => Object.fromEntries(missions.map((id) => [id, strength]));
const PRACTICE: Practice = { strength: {}, guards: guardedBy(3), steepness: 4, falls: { even: -1, steepness: 1 }, takes: Object.fromEntries(missions.map((id) => [id, { won: 250, lost: 0 }])), fallCost: 0.3 };

const play = (worldWith: WorldWith, job: Partial<CampaignJob> = {}): Promise<CampaignTale> => playCampaign(worldWith(job.changes ?? []), { kind: "campaign", changes: [], warbandId: band.id, styleId: "usual", without: null, practice: PRACTICE, missions: 12, seed: 3, ...job });
const sum = (gold: Readonly<Record<string, number>>) => Object.values(gold).reduce((total, amount) => total + amount, 0);

/** An engine that decides every battle the same way: the quick one's report with the winner, and who fell, put otherwise. */
const decided = (isWon: boolean, falls: boolean) => worldFoughtBy((theme, random): BattleReportSource => ({
  async fight(roster, encounter) {
    const report = await new SimulatedBattle(theme, random).fight(roster, encounter);
    const own = new Set(roster.fighters.map(({ id }) => id));
    const winner = report.participants.find(({ fighterIds }) => fighterIds.some((id) => own.has(id)) === isWon);
    return { ...report, winnerWarbandId: winner?.warbandId ?? null, loot: isWon ? report.loot : [], fighters: report.fighters.map((fighter) => ({ ...fighter, takenOut: falls && own.has(fighter.fighterId) ? { by: "the enemy" } : null })) };
  },
}));

describe("a campaign played by the simulator", () => {
  it("is played by the game's own rules, so its gold adds up from one homecoming to the next, and comes out the same with the same dice", async () => {
    const tale = await play(quickWorld);
    expect(tale.missions.length).toBeGreaterThan(3);
    for (const [at, { home, gold }] of tale.missions.entries()) {
      const next = tale.missions[at + 1];
      if (next) expect(next.home.funds).toBe(home.funds + sum(home.gold) + sum(gold));
    }
    expect(await play(quickWorld)).toEqual(tale);
    expect(await play(quickWorld, { seed: 4 })).not.toEqual(tale);
  });

  it("goes on for its time where every battle is won, the band growing and building with the gold it has", async () => {
    // Guards strong enough for more fighters to be worth their price.
    const { missions: gone, isStuck } = await play(decided(true, false), { missions: 20, changes: [readChange(`${band.id}.startingFunds=6000`)], practice: { ...PRACTICE, guards: guardedBy(6) } });
    expect([isStuck, gone.length]).toEqual([false, 20]);
    expect(gone.every(({ isWon, team }) => isWon && team.every(({ fell }) => !fell))).toBe(true);
    expect(gone.at(-1)?.home.fighters).toBeGreaterThan(gone[0]?.home.fighters ?? Infinity);
    expect(gone.flatMap(({ home }) => home.raised).length).toBeGreaterThan(0);
  });

  it("goes for a relic, which pays nothing, only where the way it opens leads to more gold", async () => {
    const [outskirts, dis] = context().theme.hell!;
    const relic = "relic-procession";
    const deeper = raidsOf([dis!]).map(({ id }) => id);
    const goneTo = async (below: number) => {
      const takes = Object.fromEntries(missions.map((id) => [id, { won: id === relic ? 0 : deeper.includes(id) ? below : 250, lost: 0 }]));
      const { missions: gone } = await play(decided(true, false), { missions: 20, changes: [readChange(`${band.id}.startingFunds=3000`)], practice: { ...PRACTICE, takes } });
      return gone.map(({ missionId }) => missionId);
    };
    const drawn = await goneTo(400);
    expect(drawn.filter((id) => id === relic)).toHaveLength(1);
    expect(drawn.slice(drawn.indexOf(relic) + 1).every((id) => deeper.includes(id))).toBe(true);
    const content = await goneTo(250);
    expect(content).not.toContain(relic);
    expect(content.some((id) => raidsOf([outskirts!]).some((raid) => raid.id === id))).toBe(true);
  });

  it("fetches what somebody in its camp waits for, though another raid pays as well, and builds what it is for", async () => {
    const fromTheFirstDay: WorldWith = (changes) => ({ ...decided(true, false)(changes), start: { ...SIX_START, campStands: false } });
    const { missions: gone } = await play(fromTheFirstDay, { missions: 20, changes: [readChange(`${band.id}.startingFunds=6000`)] });
    const growth = context().growthRulesFor(band.id);
    const wanting = growth.arrivals.flatMap((improvementId) => {
      const needs = growth.newcomerFor(improvementId)?.needs;
      return needs ? [{ improvementId, needs }] : [];
    });
    const raidsIn = (districtId: string) => raidsOf(context().theme.hell!.map((level) => ({ ...level, districts: level.districts.filter(({ id }) => id === districtId) }))).map(({ id }) => id);
    const raided = gone.map(({ missionId }) => missionId);
    const built = gone.flatMap(({ home }) => home.raised);
    expect(wanting.length).toBeGreaterThan(0);
    for (const { improvementId, needs: { districtId } } of wanting) {
      expect(raidsIn(districtId).some((id) => raided.includes(id)), districtId).toBe(true);
      expect(built).toContain(improvementId);
    }
  });

  it("ends broke where every battle is lost with everybody who went, once nobody can go and nothing is left to pay for it", async () => {
    const { missions: gone, isStuck } = await play(decided(false, true), { missions: 200, changes: [readChange(`${band.id}.startingFunds=1500`)] });
    expect(isStuck).toBe(true);
    expect(gone.length).toBeLessThan(200);
    expect(gone.every(({ isWon }) => !isWon)).toBe(true);
    expect(gone.some(({ home }) => (home.gold["heal"] ?? 0) < 0 || home.hired.length > 0)).toBe(true);
  });

  it("is played by the content's numbers as they were changed", async () => {
    const free = await play(quickWorld, { changes: [readChange(`${band.id}.startingFunds=9000`)] });
    expect(free.missions[0]?.home.funds).toBe(9000);
  });

  it("is played without a type of fighter from beginning to end, with the gold those of the first band would have cost", async () => {
    const changes = [readChange(`${band.id}.startingFunds=3000`)];
    const [starter] = BAND_OF_SIX.flatMap(({ recruitId }) => band.recruits.filter(({ id, hireable }) => hireable && id === recruitId));
    if (!starter) throw new Error("The band starts with nobody who can be hired");
    const isThem = ({ recruitId }: { readonly recruitId: string }) => recruitId === starter.id;
    const wants = { ...PRACTICE, strength: { [starter.id]: 5 } };
    const typesOf = ({ missions: gone }: CampaignTale) => gone.flatMap(({ home, team }) => [...home.hired, ...team.map(({ typeId }) => typeId)]);
    const [usual, without] = [await play(quickWorld, { changes, practice: wants }), await play(quickWorld, { changes, practice: wants, without: starter.id })];
    expect(typesOf(usual)).toContain(starter.id);
    expect(typesOf(without)).not.toContain(starter.id);
    expect(without.missions[0]?.home.funds).toBe(3000 + BAND_OF_SIX.filter(isThem).length * starter.cost);
  });

  it("is played more daringly by some than by others", async () => {
    const spentAtFirst = async (styleId: string) => sum((await play(quickWorld, { styleId, missions: 1 })).missions[0]?.home.gold ?? {});
    expect(await spentAtFirst("bold")).toBeLessThan(await spentAtFirst("careful"));
    await expect(play(quickWorld, { styleId: "asleep" })).rejects.toThrow(/asleep/);
  });
});
