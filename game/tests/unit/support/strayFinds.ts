import type { FindModel } from "../../../src/application/view/findModel";
import type { Components } from "../../../src/presentation/camp/components/components";
import type { BuildingLife } from "../../../src/presentation/camp/road/gathering";
import { isThere } from "../../../src/presentation/camp/road/gathering";
import buildings from "../../../src/themes/lootingHell/content/campBuildings.json";
import finds from "../../../src/themes/lootingHell/content/finds.json";

/** The one whose grave is dug at. */
export const DEAD = "dead";

const FINDS: readonly FindModel[] = finds.map(({ id, name, story, ofTheDead = false }) => ({ id, kind: id, name, story, opens: "", whose: ofTheDead ? DEAD : null, isWanted: true }));

/** What the game's stray may bring, by its id. */
export function strayFind(id: string): FindModel {
  const find = FINDS.find((one) => one.id === id);
  if (!find) throw new Error(`No such find: ${id}`);
  return find;
}

/** What can be stolen from whatever has these components, at a level of it. */
export const robbedOf = ({ robbed = [] }: Components, level = 1): readonly string[] => [robbed].flat().filter((place) => isThere(place, level)).flatMap((place) => place.finds);

const BUILDINGS = Object.values(buildings as unknown as Readonly<Record<string, BuildingLife>>).map(({ components = {} }) => components);

/** What is stolen from buildings at this level. */
export const findsRobbedAt = (level: number): readonly FindModel[] => BUILDINGS.flatMap((building) => robbedOf(building, level)).map(strayFind);

const FROM_BUILDINGS = new Set([1, 2, 3].flatMap(findsRobbedAt));
/** What is had from everywhere else: the graves, Hell and the table. */
export const FINDS_ELSEWHERE: readonly FindModel[] = FINDS.filter((find) => !FROM_BUILDINGS.has(find));
