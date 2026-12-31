import { fractionOf } from "../../../battle/fraction";
import type { CampBearers } from "../../components/bearers";
import { fallsOff } from "../mishaps/fallsOff";
import type { Distraction, MishapKind } from "../mishaps/mishap";
import type { Homecomer } from "./comers";

/** Whether there is anything of a drollery in the camp now, by its id. */
export type HasDrollery = (id: string) => boolean;

/** Somebody dead falls off their stretcher on the way, and nobody notices; the dead are tipped into their graves; and Hell's customs stop whoever comes home. */
export const DROLLERIES = { fallsOff: "falls-off-the-stretcher", tippedIn: "tipped-into-the-grave", stopped: "customs" } as const;

/**
 * What goes wrong with somebody's stretcher; null where all goes well. Those who carry the dead lose them as they stare at
 * something, for as long as there is that drollery: whoever is `distractible` is its target, whatever `distracts` its source.
 * Of the dead brought home together only the last one is lost, as whoever comes behind waits for all of it.
 */
export function whatGoesWrong(bearers: Pick<CampBearers, "with">, hasDrollery: HasDrollery): (comer: Pick<Homecomer, "brought">) => MishapKind | null {
  return ({ brought: { id } }) => {
    if (!hasDrollery(DROLLERIES.fallsOff)) return null;
    const isTarget = bearers.with("distractible").some((one) => one.id === id && one.says.carries === "the dead" && !one.says.isFollowed);
    return isTarget ? fallsOff(() => distractionsFor(id, bearers)) : null;
  };
}

/** All there is to stare at now, in the order in which it is looked for room there: another for each who is carried, so that it isn't always the same thing. */
function distractionsFor(id: string, bearers: Pick<CampBearers, "with">): readonly Distraction[] {
  const all = bearers.with("distracts").map(({ at: { x, z }, says: { from } }) => ({ x, z, from }));
  const first = Math.floor(fractionOf(id) * all.length);
  return [...all.slice(first), ...all.slice(0, first)];
}
