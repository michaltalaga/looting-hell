import { describe, expect, it } from "vitest";
import type { MissionTale } from "../../../balance/play/job.ts";
import { chanceOf } from "../../../balance/numbers/logistic.ts";
import { expects, practiceFrom, teamStrength } from "../../../balance/player/practice.ts";
import { studyFighters } from "../../../balance/studies/fighters.ts";
import type { RecruitType } from "../../../src/domain/model/warband";
import { pickFrom, rollBetween } from "../../../src/domain/ports/randomSource";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";

/** A made-up game whose truth is known: a brute does twice what a looter does, and the vault takes twice the team that the gate does. */
const STRENGTH: Readonly<Record<string, number>> = { looter: 0.7, brute: 1.4 };
const GUARDS: Readonly<Record<string, number>> = { gate: 3, vault: 6 };
const PRIZES: Readonly<Record<string, number>> = { gate: 100, vault: 300 };
const STEEPNESS = 5;
const PRICE = 60;

function fights(count: number, seed = 1): readonly MissionTale[] {
  const random = new SeededRandom(seed);
  return Array.from({ length: count }, () => {
    const missionId = pickFrom(random, Object.keys(GUARDS));
    const team = Array.from({ length: rollBetween(random, 1, 12) }, () => pickFrom(random, Object.keys(STRENGTH)));
    const ahead = Math.log(team.reduce((sum, id) => sum + (STRENGTH[id] ?? 0), 0) / (GUARDS[missionId] ?? 1));
    const isWon = random.next() < chanceOf(STEEPNESS * ahead);
    const told = team.map((typeId) => {
      const fell = random.next() < chanceOf(-1 - 2 * ahead);
      return { typeId, fell, died: fell && random.next() < 0.25, felled: 1 };
    });
    return { missionId, isWon, rounds: 5, team: told, gold: { wages: -20, ...(isWon ? { prize: PRIZES[missionId] ?? 0 } : {}) }, healing: 0 };
  });
}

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
