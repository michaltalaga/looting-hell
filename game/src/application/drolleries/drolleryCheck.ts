import type { Drollery } from "../../domain/model/drollery";
import type { Occasion } from "./occasions";

/** What is wrong with a theme's drolleries: two that can't be told apart, one that never turns up, or that is gone as it comes, and one that waits for no occasion there is. */
export function drolleryProblems(drolleries: readonly Drollery[], occasions: readonly Pick<Occasion, "id">[]): string[] {
  const known = new Set(occasions.map(({ id }) => id));
  const ids = drolleries.map(({ id }) => id);
  return drolleries.flatMap(({ id, chance, lasts, needs, suits }, index) => [
    ...(ids.indexOf(id) < index ? [`drollery ${id}: there is another one of that id`] : []),
    ...(chance > 0 && chance <= 1 ? [] : [`drollery ${id}: a chance of ${chance} isn't one from 0 to 1`]),
    ...(lasts === undefined || lasts === "for-good" || lasts >= 1 ? [] : [`drollery ${id}: must last at least a battle`]),
    ...[needs, suits].filter((occasion) => occasion !== undefined && !known.has(occasion)).map((occasion) => `drollery ${id}: unknown occasion "${occasion}"`),
  ]);
}
