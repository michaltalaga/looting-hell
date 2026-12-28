import { describe, expect, it } from "vitest";
import { readOptions } from "../../../balance/options.ts";
import type { CampaignMission, CampaignTale, HomeTale } from "../../../balance/play/job.ts";
import { answer } from "../../../balance/report/answer.ts";
import { notUsed } from "../../../balance/report/notUsed.ts";
import { studyCampaigns } from "../../../balance/studies/campaigns.ts";
import { judged } from "../../../balance/targets.ts";
import { quickCrew, quickWorld } from "./quickWorld.ts";

const ask = (...words: string[]) => {
  const options = readOptions([...words, "--fights", "60", "--campaigns", "3", "--missions", "6"]);
  if (!options) throw new Error("It was only asked how to ask");
  return answer(quickCrew, quickWorld, options);
};

function mission(home: Partial<HomeTale> = {}): CampaignMission {
  return { missionId: "gate", isWon: true, rounds: 4, team: [{ typeId: "looter", fell: true, died: false, felled: 1 }], gold: { prize: 100, wages: -30 }, healing: 25, expected: 0.8, home: { funds: 200, owed: 0, fighters: 5, hurt: 1, hired: [], raised: [], gold: { heal: -20 }, stillToBuy: { price: 300, funds: 180 }, ...home } };
}
const tale = (missions: readonly CampaignMission[], isStuck = false): CampaignTale => ({ missions, isStuck });

describe("what is told of campaigns", () => {
  it("is how many went broke and when, and whether there was always something still too dear", () => {
    const rich = mission({ funds: 900, stillToBuy: { price: 300, funds: 880 } });
    const study = studyCampaigns("usual", [tale([mission(), mission()], true), tale([mission(), mission(), rich, mission({ stillToBuy: null })])], 4);
    expect(study).toMatchObject({ campaigns: 2, broke: { value: 0.5 }, brokeAfter: { first: 2, middle: 2 }, brokeIs: "unsure", teamSize: 1, fell: 1, died: 0 });
    expect(study.wanting.value).toBeCloseTo(4 / 6);
    expect(study.gold).toEqual({ heal: -20, prize: 100, wages: -30 });
    expect(study.homecomings[0]).toEqual({ mission: 0, going: 1, funds: { poor: 200, middle: 200, rich: 200 }, fighters: 5, hurt: 1 });
    expect(study.homecomings[2]).toMatchObject({ going: 0.5, funds: { middle: 900 } });
  });

  it("counts a band as broke that keeps owing its people their wages, not one that did so now and then", () => {
    const [paid, owing] = [mission(), mission({ owed: 20 })];
    const brokeAfter = (...missions: readonly CampaignMission[]) => studyCampaigns("usual", [tale(missions)], missions.length).brokeAfter?.first ?? null;
    expect(brokeAfter(paid, owing, owing, paid, owing, owing)).toBeNull();
    expect(brokeAfter(paid, paid, owing, owing, owing, paid)).toBe(4);
  });

  it("is held against what is wanted only as far as so few tries can tell", () => {
    const target = { least: 0.1, most: 0.3 };
    expect(judged({ value: 0.2, low: 0.05, high: 0.4 }, target)).toBe("within");
    expect(judged({ value: 0.35, low: 0.25, high: 0.5 }, target)).toBe("unsure");
    expect(judged({ value: 0.6, low: 0.5, high: 0.7 }, target)).toBe("above");
    expect(judged({ value: 0, low: 0, high: 0.05 }, target)).toBe("below");
  });
});

describe("what the simulator answers", () => {
  it("tells of every warband unless one is named, and of each fighter and mission of it", async () => {
    const text = await ask("--styles", "all");
    for (const { name, recruits } of quickWorld([]).context(quickWorld([]).dice(1)).theme.warbandTypes) {
      expect(text).toContain(name);
      for (const recruit of recruits) expect(text).toContain(recruit.name);
    }
    expect(text).toMatch(/careful[^]*bold/);
    expect(await ask("--band", "landsknechts")).not.toContain("Mad Meg");
    await expect(ask("--band", "nobody")).rejects.toThrow(/landsknechts/);
  });

  it("sets the game with a number changed beside the game as it is, the same way for whoever reads JSON", async () => {
    const change = ["--band", "landsknechts", "--set", "landsknechts.startingFunds=5000"];
    expect(await ask(...change)).toMatch(/startingFunds=5000[^]*as it is +changed/);
    const { found } = JSON.parse(await ask(...change, "--json"));
    const fundsAtFirst = (of: "before" | "after") => found[0][of].campaigns[0].homecomings[0].funds.middle;
    expect([fundsAtFirst("after"), fundsAtFirst("before") < 5000]).toEqual([5000, true]);
  });

  it("warns of anything the game lets a player do that the simulator's player never does", () => {
    expect(notUsed()).toEqual([]);
    expect(notUsed(["hire"]).join()).toContain("heal");
  });
});

describe("what it is asked for", () => {
  it("is read from the command line, and refused where it makes no sense", () => {
    expect(readOptions(["--help"])).toBeNull();
    expect(readOptions([])).toMatchObject({ warbandIds: [], changes: [], styleIds: ["usual"], asJson: false });
    expect(readOptions(["--styles", "bold, careful"])?.styleIds).toEqual(["bold", "careful"]);
    for (const wrong of [["--campaigns", "many"], ["--missions", "0"], ["--styles", "asleep"], ["--set", "nonsense"], ["--whatever"]]) expect(() => readOptions(wrong)).toThrow();
  });
});
