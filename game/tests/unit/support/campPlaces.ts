import type { CampPlaceModel } from "../../../src/application/view/campGrowthModel";
import type { ImprovementDefinition } from "../../../src/domain/model/home";
import { homeForWarband } from "../../../src/domain/model/home";
import { CAMPSITES } from "../../../src/presentation/camp/road/roadPlan";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { PLAYED_WARBANDS } from "./warbands";

/** Every place a camp is in as it moves down the road, the last by the stream with the cemetery there, where nobody of the dead lies by the gate. */
export const CAMP_PLACES: readonly CampPlaceModel[] = CAMPSITES.map((_, site) => ({ site, hasCamp: true, leftAtGate: 0, hasCemetery: site === CAMPSITES.length - 1 }));

/** Right before the gate of Hell, where a band stands that has no camp yet, as nobody has turned up. */
export const BEFORE_ANY_CAMP: CampPlaceModel = { site: 0, hasCamp: false, leftAtGate: 0, hasCemetery: false };

/** How many of all that may be in a camp are there at most while it is in a place, by that place's number. */
export const mostAt = ({ site }: Pick<CampPlaceModel, "site">): number => LOOTING_HELL.home.growth?.sites[site]?.holds ?? Number.POSITIVE_INFINITY;

/** All that a warband may build, in the order that it is wanted, as the plots are taken; and where its camp is once all of it is there. */
export function wholeCampOf(warbandId: string): { readonly improvements: readonly ImprovementDefinition[]; readonly place: CampPlaceModel | null } {
  const home = homeForWarband(LOOTING_HELL.home, warbandId);
  if (!home.growth) return { improvements: home.improvements, place: null };
  const { newcomers } = home.growth;
  const turnOf = ({ id }: ImprovementDefinition) => newcomers.findIndex(({ improvementId }) => improvementId === id);
  return { improvements: home.improvements.toSorted((one, other) => turnOf(one) - turnOf(other)), place: CAMP_PLACES.at(-1) ?? null };
}

/** The camps that scenes are played in: every warband's as it is in the end, and the one that grows in each of its places before too, as full there as it gets, and before there is any. */
export const PLAYED_CAMPS = [
  ...PLAYED_WARBANDS.map(({ id, recruits }) => ({ id, recruits, where: "once it is whole", grown: undefined })),
  ...PLAYED_WARBANDS.filter(({ id }) => wholeCampOf(id).place).flatMap(({ id, recruits }) => [
    { id, recruits, where: "before there is any", grown: { place: BEFORE_ANY_CAMP, here: 0 } },
    ...CAMP_PLACES.slice(0, -1).map((place) => ({ id, recruits, where: `in place ${place.site} on its way down the road`, grown: { place, here: mostAt(place) } })),
  ]),
];
