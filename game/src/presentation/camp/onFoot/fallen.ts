import type { CampSceneModel } from "../campScene";
import type { Arrangement } from "../road/arrangeBand";
import { hasOwnGrave, inTurn, markerOf } from "../road/cemetery";
import type { Fallen, SeenBand } from "../road/seenBand";
import type { Brought } from "./home/trips";

type Band = Pick<CampSceneModel, "band" | "dead">;

export const fallenOf = ({ band, dead }: Band): Fallen => ({
  dead: new Set(dead.map(({ id }) => id)),
  hurt: new Set(band.filter(({ recovering }) => recovering).map(({ id }) => id)),
});

/** What is remembered of a band the player sees now, besides what they saw `before`. */
export const seenNow = (model: Band & Pick<CampSceneModel, "lastBattle">, before: SeenBand | null): SeenBand => ({
  fallen: fallenOf(model),
  battles: new Set([...before?.battles ?? [], ...(model.lastBattle.id === null ? [] : [model.lastBattle.id])]),
});

/** Who comes home from a battle the player hasn't seen them home from yet: all who went, fallen or not. */
export const backSince = ({ battles }: Pick<SeenBand, "battles">, { lastBattle: { id, team } }: Pick<CampSceneModel, "lastBattle">): readonly string[] => (id === null || battles.has(id) ? [] : team);

/** Who was dead or hurt already when this team set out: nobody of the team itself, as only who is well goes to a battle. */
export function fallenBefore(team: readonly string[], model: Band): Fallen {
  const { dead, hurt } = fallenOf(model);
  const others = (ids: ReadonlySet<string>) => new Set([...ids].filter((id) => !team.includes(id)));
  return { dead: others(dead), hurt: others(hurt) };
}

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
