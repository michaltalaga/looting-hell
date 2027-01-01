import { describe, expect, it } from "vitest";
import { readOptions } from "../../../balance/options.ts";
import type { CampaignMission, CampaignTale, HomeTale } from "../../../balance/play/job.ts";
import { answer } from "../../../balance/report/answer.ts";
import { notUsed } from "../../../balance/report/notUsed.ts";
import { studyCampaigns } from "../../../balance/studies/campaigns.ts";
import { studyWithout } from "../../../balance/studies/without.ts";
import { judged } from "../../../balance/targets.ts";
import { quickCrew, quickWorld } from "./quickWorld.ts";

const ask = (...words: string[]) => {
  const options = readOptions([...words, "--fights", "60", "--campaigns", "3", "--missions", "6"]);
  if (!options) throw new Error("It was only asked how to ask");
  return answer(quickCrew, quickWorld, options);
};

function mission(home: Partial<HomeTale> = {}): CampaignMission {
  return { missionId: "gate", isWon: true, isDone: true, rounds: 4, team: [{ typeId: "looter", fell: true, died: false, felled: 1 }], gold: { prize: 100, wages: -30 }, healing: 25, expected: 0.8, home: { funds: 200, owed: 0, fighters: 5, hurt: 1, hired: [], raised: [], gold: { heal: -20 }, stillToBuy: { price: 300, funds: 180 }, ...home } };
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

describe("what is told of playing without a type of fighter", () => {
  const { dice } = quickWorld([]);
  /** Campaigns whose missions leave the band so much each, of the hundred gold they bring in. */
  const leaving = (...each: readonly number[]) => each.map((left) => tale([mission(), mission()].map((one) => ({ ...one, gold: { prize: 100, wages: left - 100 }, home: { ...one.home, gold: {} } }))));
  const usual = leaving(60, 70, 50, 60);
  const without = (tales: readonly CampaignTale[]) => studyWithout({ typeId: "looter", name: "Looter" }, usual, tales, dice(1));

  it("is how much less a mission leaves the band, and so whether they are missed, a must, or of no use", () => {
    expect(without(leaving(50, 60, 38, 48))).toMatchObject({ goes: 1, lost: { value: 0.11 }, missed: "missed" });
    expect(without(leaving(10, 20, 10, 20))).toMatchObject({ lost: { value: 0.45 }, missed: "a must" });
    expect(without(leaving(65, 70, 49, 61))).toMatchObject({ missed: "not missed" });
    expect(without(leaving(90, 30, 80, 10))).toMatchObject({ missed: "can't tell yet" });
  });

  it("is that they are a must where bands go broke only without them, however little gold that takes", () => {
    const many = Array.from({ length: 5 }, () => usual).flat();
    const [holds, falls] = [many, many.map(({ missions }) => tale(missions, true))];
    const missed = (one: readonly CampaignTale[], other: readonly CampaignTale[]) => studyWithout({ typeId: "looter", name: "Looter" }, one, other, dice(1)).missed;
    expect(missed(holds, falls)).toBe("a must");
    expect(missed(falls, falls)).toBe("not missed");
  });

  it("counts wages still owed as spent, and gold put into buildings as neither spent nor earned", () => {
    const ending = (home: Partial<HomeTale>) => usual.map((one) => tale([...one.missions.slice(0, -1), ...one.missions.slice(-1).map((last) => ({ ...last, home: { ...last.home, ...home } }))]));
    expect(without(ending({ owed: 40 })).lost.value).toBeCloseTo(0.2);
    expect(without(ending({ gold: { raise: -300 } })).lost.value).toBe(0);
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

  it("plays without each type of fighter asked for, or without everybody who can be hired in turn", async () => {
    const studied = async (ids: string) => JSON.parse(await ask("--band", "landsknechts", "--without", ids, "--json")).found[0].after.without.map(({ typeId }: { typeId: string }) => typeId);
    const { recruits } = quickWorld([]).context(quickWorld([]).dice(1)).theme.warbandTypes.find(({ id }) => id === "landsknechts") ?? { recruits: [] };
    const hired = recruits.filter(({ hireable }) => hireable).map(({ id }) => id);
    expect(await studied("all")).toEqual(hired);
    expect(await studied(hired[1] ?? "")).toEqual([hired[1]]);
    expect(await ask("--band", "landsknechts", "--without", hired[0] ?? "")).toMatch(/Without them/);
    await expect(ask("--without", "nobody")).rejects.toThrow(/nobody/);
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
    expect([readOptions([])?.without, readOptions(["--without", "archer, brute"])?.without]).toEqual([[], ["archer", "brute"]]);
    expect([readOptions([])?.threads, readOptions(["--threads", "4"])?.threads]).toEqual([null, 4]);
    for (const wrong of [["--campaigns", "many"], ["--threads", "0"], ["--missions", "0"], ["--styles", "asleep"], ["--set", "nonsense"], ["--whatever"]]) expect(() => readOptions(wrong)).toThrow();
  });
});
