import { describe, expect, it } from "vitest";
import { missionsOffered } from "../../../src/application/queries";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { Fighter } from "../../../src/domain/model/fighter";
import type { FighterAftermath } from "../../../src/domain/model/aftermath";
import type { MissionDefinition } from "../../../src/domain/model/mission";
import { swappedIn } from "../../../src/domain/model/warband";
import type { PostBattleContext } from "../../../src/domain/rules/postBattle";
import { InjuryHealing } from "../../../src/rules/standard/healing";
import { MixUpStep } from "../../../src/rules/standard/postBattle/mixUpStep";
import { RescueStep } from "../../../src/rules/standard/postBattle/rescueStep";
import { StandardMuster } from "../../../src/rules/standard/standardMuster";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context, newCampaign, report, stepContext, updateFighter } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const [first, second, third] = camp.warband.fighters as readonly [Fighter, Fighter, Fighter];
const HORNED = LOOTING_HELL.missions.find(({ guards }) => guards.groups.some(({ foe }) => LOOTING_HELL.mixUp!.foes.includes(foe)))!;
const RESCUE = LOOTING_HELL.missions.find(({ rescue }) => rescue)!;
const BATTERED = { injuryId: "battered", condition: { kind: "recovering", injuryId: "battered", battlesToMiss: 1 } } as const;

/** A battle just won against horned devils that left the first two in bed, with what these tests change in it. */
function afterBattle(change: Partial<PostBattleContext> = {}, { hurt = [first, second], state = camp, winner = "us" as "us" | "them" } = {}): PostBattleContext {
  const laidUp = hurt.reduce((now, { id }) => updateFighter(now, id, { condition: BATTERED.condition }), state);
  const step = stepContext(ctx, laidUp, report(laidUp, { fighters: [first.id, second.id, third.id], winner }), ctx.random, HORNED);
  const fighters = step.aftermath.fighters.map((entry): FighterAftermath => (hurt.some(({ id }) => id === entry.fighterId) ? { ...entry, injuryId: BATTERED.injuryId } : entry));
  return { ...step, hasDrollery: () => true, aftermath: { ...step.aftermath, fighters }, ...change };
}

const mixUp = new MixUpStep(new StandardMuster());
const whoIsGone = ({ campaign }: PostBattleContext) => swappedIn(campaign.warband);
const without = (foe: string): MissionDefinition => ({ ...HORNED, guards: { name: "", groups: [{ foe, count: 3 }] } });

describe("the bearers taking one of the enemy for one of the band", () => {
  it("puts one of those guards to bed for one of the wounded, and says so in the aftermath", () => {
    const after = mixUp.apply(afterBattle());
    const gone = whoIsGone(after)!;
    expect([first.id, second.id]).toContain(gone.id);
    expect(HORNED.guards.groups.map(({ foe }) => foe)).toContain(gone.swappedFor);
    expect(after.events).toEqual([{ type: "fighterSwapped", fighterId: gone.id, foe: gone.swappedFor }]);
    expect(after.aftermath.fighters.filter(({ swappedFor }) => swappedFor).map(({ fighterId, swappedFor }) => [fighterId, swappedFor])).toEqual([[gone.id, gone.swappedFor]]);
  });

  it.each<[string, PostBattleContext]>([
    ["the drollery isn't there", afterBattle({ hasDrollery: () => false })],
    ["the battle was lost", afterBattle({}, { winner: "them" })],
    ["nobody was carried home", afterBattle({}, { hurt: [] })],
    ["none of the guards could be mistaken for anybody", afterBattle({ mission: without("imp") })],
    ["there was no mission", afterBattle({ mission: null })],
    ["somebody lies in hell already", afterBattle({}, { state: updateFighter(camp, third.id, { swappedFor: "fiend" }) })],
    ["nobody is left who could go and fetch them", afterBattle({}, { hurt: [first], state: { ...camp, warband: { ...camp.warband, fighters: [first] } } })],
  ])("leaves all as it is where %s", (_why, before) => {
    expect(mixUp.apply(before)).toBe(before);
  });

  it("takes nobody who was in bed before the battle", () => {
    const state = updateFighter(camp, camp.warband.fighters.at(-1)!.id, { condition: BATTERED.condition });
    expect(mixUp.apply(afterBattle({}, { hurt: [], state })).events).toEqual([]);
  });
});

describe("whoever lies in a bed in hell", () => {
  const away: Fighter = { ...first, swappedFor: "malebranche" };
  const swapped = updateFighter(camp, first.id, { swappedFor: "malebranche" });
  const offered = (state: CampaignState) => missionsOffered(ctx, state).filter(({ rescue }) => rescue);

  it("can't be sent anywhere, mended or not, nor healed for gold", () => {
    expect(new StandardMuster().isEligible(away)).toBe(false);
    const healing = new InjuryHealing(ctx.ruleset.injuries);
    expect(healing.baseCost({ ...first, condition: BATTERED.condition })).toBeGreaterThan(0);
    expect(healing.baseCost({ ...away, condition: BATTERED.condition })).toBeNull();
  });

  it("has a mission to bring them home on the board, by their name, for as long as they are there", () => {
    expect(offered(camp)).toEqual([]);
    const [mission] = offered(swapped);
    expect(mission).toMatchObject({ id: RESCUE.id, objective: { name: first.name } });
    expect(mission?.description).toContain(first.name);
    const once = { ...swapped, warband: { ...swapped.warband, missionsDone: [RESCUE.id] } };
    expect(offered(once)).toHaveLength(1);
  });

  it("is home once that mission is done, and still there when it isn't, or another is", () => {
    const back = (mission: MissionDefinition, objectiveMet: boolean, winner: "us" | "them" = "us") => {
      const step = stepContext(ctx, swapped, report(swapped, { fighters: [second.id], winner }), ctx.random, mission);
      return new RescueStep().apply({ ...step, aftermath: { ...step.aftermath, objectiveMet } });
    };
    const home = back(RESCUE, true);
    expect(home.events).toEqual([{ type: "fighterFetched", fighterId: first.id }]);
    expect(whoIsGone(home)).toBeUndefined();
    expect(home.aftermath.patient).toEqual({ fighterId: first.id, name: first.name });
    const failed = back(RESCUE, false, "them");
    expect(whoIsGone(failed)?.id).toBe(first.id);
    expect(failed.aftermath.patient?.fighterId).toBe(first.id);
    expect(back(HORNED, true).events).toEqual([]);
  });
});
