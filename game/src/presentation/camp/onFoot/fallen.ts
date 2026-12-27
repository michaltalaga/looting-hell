import type { CampSceneModel } from "../campScene";
import type { Arrangement } from "../road/arrangeBand";
import { hasOwnGrave, inTurn, markerOf } from "../road/cemetery";
import type { Fallen, SeenBand } from "../road/whereabouts";
import type { Brought } from "./homecoming";

type Band = Pick<CampSceneModel, "band" | "dead">;

export const fallenOf = ({ band, dead }: Band): Fallen => ({
  dead: new Set(dead.map(({ id }) => id)),
  hurt: new Set(band.filter(({ recovering }) => recovering).map(({ id }) => id)),
});

/** What is remembered of a band the player has seen. */
export const seenNow = (model: Band & Pick<CampSceneModel, "lastBattle">): SeenBand => ({ fallen: fallenOf(model), battles: model.lastBattle.number });

/** Who comes home from a battle fought since: all who went, fallen or not. */
export const backSince = (before: Pick<SeenBand, "battles">, { lastBattle: { number, team } }: Pick<CampSceneModel, "lastBattle">): readonly string[] => (number > before.battles ? team : []);

/** Whoever fell since, and where each belongs now: the wounded, who can still be helped, before the dead, of whom only those are brought who have a grave of their own, in the order in which they are buried. */
export function fallenSince(before: Fallen, { band, dead }: Band, { fighters }: Pick<Arrangement, "fighters">): readonly Brought[] {
  const hurt = band.filter(({ id, recovering }) => recovering && !before.hurt.has(id));
  return [
    ...hurt.flatMap(({ id }) => fighters.filter((fighter) => fighter.id === id).map(({ x, z, turn }) => ({ id, bed: { x, z, turn } }))),
    ...dead.flatMap(({ id, figure, advances }, grave) => (!before.dead.has(id) && hasOwnGrave(grave) ? [{ id, grave, marker: markerOf({ id, led: figure.leader, advances }) }] : [])).toSorted((one, other) => inTurn(one.grave, other.grave)),
  ];
}

/** Whether somebody still belongs where they are brought. */
export function isStillBrought(brought: Brought, { dead }: Pick<Band, "dead">, { fighters }: Pick<Arrangement, "fighters">): boolean {
  if ("grave" in brought) return dead[brought.grave]?.id === brought.id;
  const { x, z } = brought.bed;
  return fighters.some((fighter) => fighter.id === brought.id && fighter.x === x && fighter.z === z);
}
