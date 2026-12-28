import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import { plural } from "../../presenters/words";

/** Metres are told to so many parts of one. */
const TENTHS = 10;

/** So many steps as a player is told them: counted where they see the cells one steps to, such as "3 steps", and in metres where they see only ground, such as "3.6 m". */
export function lengthTold(steps: number, { isSeamless, metresAStep }: Pick<GridSpace, "isSeamless" | "metresAStep">): string {
  return isSeamless ? `${Math.round(steps * metresAStep * TENTHS) / TENTHS} m` : plural(steps, "step", "steps");
}
