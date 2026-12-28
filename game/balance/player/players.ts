import type { RandomSource } from "../../src/domain/ports/randomSource.ts";
import { drawnAnew } from "../numbers/ranges.ts";
import type { MissionTale } from "../play/job.ts";
import type { Practice } from "./practice.ts";
import { practiceFrom, takesIn } from "./practice.ts";

/** Somebody who plays: what they have seen, and what they make of it. */
export interface Player {
  readonly seen: readonly MissionTale[];
  readonly practice: Practice;
}

/** What there is to know about in a warband's game. */
export interface Subjects {
  readonly typeIds: readonly string[];
  readonly missionIds: readonly string[];
  readonly priceOf: (typeId: string) => number;
}

/** So many players who learned the game from these fights, each from a share of them drawn by lot, as no two people have seen the same: what one of them has wrong, such as which mission pays best, the others have right. */
export function playersTaughtBy(fights: readonly MissionTale[], count: number, { typeIds, missionIds, priceOf }: Subjects, random: RandomSource): readonly Player[] {
  return Array.from({ length: count }, () => {
    const seen = drawnAnew(fights, random);
    return { seen, practice: practiceFrom(seen, typeIds, missionIds, priceOf) };
  });
}

/** The same players once they have seen these missions of campaigns too. Those say what a mission brings; how strong anybody is only the fights do, as teams of campaigns nearly always win, and their fighters have learned something meanwhile. */
export function whoHaveAlsoSeen(players: readonly Player[], missions: readonly MissionTale[], { missionIds }: Subjects, random: RandomSource): readonly Player[] {
  if (missions.length === 0) return players;
  return players.map(({ seen, practice }) => ({ seen, practice: { ...practice, takes: takesIn([...seen, ...drawnAnew(missions, random)], missionIds) } }));
}
