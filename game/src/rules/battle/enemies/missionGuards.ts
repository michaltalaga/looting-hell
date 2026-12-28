import type { EnemyKind } from "../../../domain/battle/ports/enemy";
import { FOES } from "../../../domain/battle/ports/enemy";
import { armed } from "./arming";

/** On a mission, its guards. It pays its own prize for success, in the aftermath, and nothing for each of them. */
export const missionGuards: EnemyKind = ({ encounter, theme }) => {
  if (!encounter) return null;
  const { name, rating, fighters } = encounter.opposition;
  return { name, kindsId: FOES, rating, fighters: armed(fighters, theme.equipment), paidForEach: 0 };
};
