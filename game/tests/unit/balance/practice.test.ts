import { describe, expect, it } from "vitest";
import { expects, practiceFrom, teamStrength } from "../../../balance/player/practice.ts";
import { studyFighters } from "../../../balance/studies/fighters.ts";
import type { RecruitType } from "../../../src/domain/model/warband";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { fights, GUARDS, PRICE, PRIZES, STRENGTH } from "./madeUpGame";

const practice = practiceFrom(fights(1500), Object.keys(STRENGTH), Object.keys(GUARDS), () => PRICE);

describe("what a player learns from missions fought", () => {
  it("is how strong each fighter is beside the others, and how strong a team each mission takes", () => {
    const { strength, guards } = practice;
    expect((strength["brute"] ?? 0) / (strength["looter"] ?? 1)).toBeCloseTo(2, 0);
    expect((guards["vault"] ?? 0) / (guards["gate"] ?? 1)).toBeCloseTo(2, 0);
    const surely = teamStrength(Array.from({ length: 10 }, () => ({ typeId: "brute" })), strength);
    expect(expects(practice, "gate", surely).winning).toBeGreaterThan(0.9);
    expect(expects(practice, "vault", surely / 7).winning).toBeLessThan(0.1);
  });

  it("is what a mission brings, wages aside, and what a fall costs", () => {
    expect(practice.takes["vault"]).toEqual({ won: PRIZES["vault"], lost: 0 });
    expect(practice.fallCost).toBeGreaterThan(0.15);
    expect(practice.fallCost).toBeLessThan(0.35);
    const { guards } = practice;
    const [weak, strong] = [expects(practice, "gate", (guards["gate"] ?? 0) / 2), expects(practice, "gate", (guards["gate"] ?? 0) * 2)];
    expect(strong.take).toBeGreaterThan(weak.take);
    expect(strong.falling).toBeLessThan(weak.falling);
  });
});

describe("which fighters are worth their price", () => {
  const recruit = (id: string, cost: number, hireable = true): RecruitType => ({ id, name: id, cost, hireable, stats: {}, equipment: [], abilities: [], wage: { camp: 1, mission: cost / 5 } }) as unknown as RecruitType;
  const study = (looter: number, brute: number) => studyFighters(fights(1500), [recruit("looter", looter), recruit("brute", brute)], { camp: 1, mission: 10 }, Object.keys(GUARDS), new SeededRandom(2));

  it("is told by what they do for a team beside what all of the band cost", () => {
    const [looter, brute] = study(60, 120);
    expect([looter?.worth, brute?.worth]).toEqual(["fair", "fair"]);
    expect(looter?.fairCost.value).toBeCloseTo(60, -1);
    expect(study(90, 90).map(({ worth, wageWorth }) => [worth, wageWorth])).toEqual([["dear", "dear"], ["cheap", "cheap"]]);
  });
});
