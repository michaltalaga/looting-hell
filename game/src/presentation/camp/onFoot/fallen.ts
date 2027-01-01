import type { CampSceneModel } from "../campScene";
import type { Arrangement } from "../road/arrangeBand";
import { markerOf } from "../road/cemetery";
import type { RoadPlan } from "../road/roadPlan";
import type { Fallen, SeenBand } from "../road/seenBand";
import { GraveWays } from "./graveWays";
import type { ToGrave } from "./home/burials";
import { isToGrave } from "./home/burials";
import type { ToBed } from "./home/sickbeds";
import { isToBed } from "./home/sickbeds";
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

/** The places people belong in now, alive or dead. */
type Places = Pick<Arrangement, "fighters"> & Pick<RoadPlan, "graveyard">;

/** One reason to bring somebody home, to one kind of place: who has come to belong there since, and whether somebody brought there still does. */
interface Belonging {
  since(before: Fallen, band: Band, places: Places): readonly Brought[];
  isStill(brought: Brought, band: Pick<Band, "dead">, places: Places): boolean;
  /** Whether they go there on their own feet if it befell them in the camp itself. */
  readonly walksInCamp: boolean;
}

/** The wounded, each to their bed. */
const HURT: Belonging = {
  walksInCamp: true,
  since: (before, { band }, { fighters }) => band.filter(({ id, recovering }) => recovering && !before.hurt.has(id)).flatMap(({ id }) => fighters.filter((fighter) => fighter.id === id).map(({ x, z, turn }): ToBed => ({ id, bed: { x, z, turn } }))),
  isStill: (brought, _band, { fighters }) => isToBed(brought) && fighters.some(({ id, x, z }) => id === brought.id && x === brought.bed.x && z === brought.bed.z),
};

/** The dead, of whom only those are brought who have a grave of their own, in the order in which they are buried. */
const DEAD: Belonging = {
  walksInCamp: false,
  since: (before, { dead }, { graveyard }) => {
    const brought = new Map(dead.flatMap(({ id, figure, advances }, grave): readonly (readonly [number, ToGrave])[] => (!before.dead.has(id) && graveyard.hasOwnGrave(grave) ? [[grave, { id, grave, marker: markerOf({ id, led: figure.leader, advances }) }]] : [])));
    return new GraveWays(graveyard).inTurn([...brought.keys()]).flatMap((grave) => brought.get(grave) ?? []);
  },
  isStill: (brought, { dead }) => isToGrave(brought) && dead[brought.grave]?.id === brought.id,
};

/** Every reason, those who can still be helped first. A new kind of place is one more here, and in `broughtHome.ts`. */
const BELONGINGS: readonly Belonging[] = [HURT, DEAD];

/** Whoever has to be carried since, and where each belongs now, whether they fell in battle or `inCamp`. */
export const fallenSince = (before: Fallen, band: Band, places: Places, inCamp = false): readonly Brought[] => BELONGINGS.flatMap((belonging) => (inCamp && belonging.walksInCamp ? [] : belonging.since(before, band, places)));

/** Whether somebody still belongs where they are brought. */
export const isStillBrought = (brought: Brought, band: Pick<Band, "dead">, places: Places): boolean => BELONGINGS.some((belonging) => belonging.isStill(brought, band, places));
