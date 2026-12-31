import type { Drollery } from "../../domain/model/drollery";
import type { Occasion } from "./occasions";

/** What is wrong with a theme's drolleries: two that can't be told apart, one that never turns up, or that is gone as it comes, one that waits for no occasion there is, and one that follows none, or one that itself has no chance. */
export function drolleryProblems(drolleries: readonly Drollery[], occasions: readonly Pick<Occasion, "id">[]): string[] {
  const known = new Set(occasions.map(({ id }) => id));
  const ids = drolleries.map(({ id }) => id);
  const byChance = new Set(drolleries.filter(({ chance }) => chance !== undefined).map(({ id }) => id));
  return drolleries.flatMap(({ id, chance, follows, lasts, needs, suits }, index) => [
    ...(ids.indexOf(id) < index ? [`drollery ${id}: there is another one of that id`] : []),
    ...(follows === undefined && !(chance !== undefined && chance > 0 && chance <= 1) ? [`drollery ${id}: a chance of ${chance} isn't one from 0 to 1`] : []),
    ...(follows !== undefined && chance !== undefined ? [`drollery ${id}: comes with another or by a chance of its own, not both`] : []),
    ...(follows !== undefined && !byChance.has(follows) ? [`drollery ${id}: follows "${follows}", which is none that turns up by chance`] : []),
    ...(lasts === undefined || lasts === "for-good" || lasts >= 1 ? [] : [`drollery ${id}: must last at least a battle`]),
    ...[needs, suits].filter((occasion) => occasion !== undefined && !known.has(occasion)).map((occasion) => `drollery ${id}: unknown occasion "${occasion}"`),
  ]);
}
