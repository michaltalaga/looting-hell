import type { MissionTale } from "../../../balance/play/job.ts";
import { chanceOf } from "../../../balance/numbers/logistic.ts";
import { pickFrom, rollBetween } from "../../../src/domain/ports/randomSource";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";

/** A made-up game whose truth is known: a brute does twice what a looter does, and the vault takes twice the team that the gate does. */
export const STRENGTH: Readonly<Record<string, number>> = { looter: 0.7, brute: 1.4 };
export const GUARDS: Readonly<Record<string, number>> = { gate: 3, vault: 6 };
export const PRIZES: Readonly<Record<string, number>> = { gate: 100, vault: 300 };
const STEEPNESS = 5;
export const PRICE = 60;

export function fights(count: number, seed = 1): readonly MissionTale[] {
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
    return { missionId, isWon, isDone: isWon, rounds: 5, team: told, gold: { wages: -20, ...(isWon ? { prize: PRIZES[missionId] ?? 0 } : {}) }, healing: 0 };
  });
}
