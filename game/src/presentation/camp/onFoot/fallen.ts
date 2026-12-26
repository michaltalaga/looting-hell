import type { CampSceneModel } from "../campScene";
import type { Arrangement } from "../road/arrangeBand";
import { isCarriedTo } from "../road/cemetery";
import type { Fallen } from "../road/whereabouts";
import type { Brought } from "./homecoming";

type Band = Pick<CampSceneModel, "band" | "dead">;

export const fallenOf = ({ band, dead }: Band): Fallen => ({
  dead: new Set(dead.map(({ id }) => id)),
  hurt: new Set(band.filter(({ recovering }) => recovering).map(({ id }) => id)),
});

/** Whoever fell since, and where each belongs now: the wounded, who can still be helped, before the dead, of whom only those are brought whose graves a stretcher can be carried up to. */
export function fallenSince(before: Fallen, { band, dead }: Band, { fighters }: Pick<Arrangement, "fighters">): readonly Brought[] {
  const hurt = band.filter(({ id, recovering }) => recovering && !before.hurt.has(id));
  return [
    ...hurt.flatMap(({ id }) => fighters.filter((fighter) => fighter.id === id).map(({ x, z, turn }) => ({ id, bed: { x, z, turn } }))),
    ...dead.flatMap(({ id }, grave) => (!before.dead.has(id) && isCarriedTo(grave) ? [{ id, grave }] : [])),
  ];
}

/** Whether somebody still belongs where they are brought. */
export function isStillBrought(brought: Brought, { dead }: Pick<Band, "dead">, { fighters }: Pick<Arrangement, "fighters">): boolean {
  if ("grave" in brought) return dead[brought.grave]?.id === brought.id;
  const { x, z } = brought.bed;
  return fighters.some((fighter) => fighter.id === brought.id && fighter.x === x && fighter.z === z);
}
