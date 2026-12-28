import type { EquipmentDefinition } from "../domain/model/equipment";
import type { WeaponIconTaker } from "../presentation/camp/keptPictures";
import { FIGURE_SETS } from "./figureSets";
import type { FigureSet } from "./figureSets";
import type { DrawnLook } from "./gameLooks";
import { GAME_LOOKS } from "./gameLooks";
import { partOf, weaponModels } from "./weaponModels";

/** An icon that a portrait in a battle may show of a weapon: what it is made from, the look it is drawn in, and how to have it taken. */
export interface WeaponIcon {
  readonly name: string;
  /** The addresses of the models it shows. */
  readonly models: readonly string[];
  /** What else it depends on, in words of its own: how it is drawn. */
  readonly posed: string;
  readonly look: DrawnLook;
  readonly take: (taker: WeaponIconTaker) => Promise<string | null>;
}

/** A weapon's icon shows its model made for pixel art in every look: a few large shapes in flat colours, which can still be told apart where the fine one is a thin dark line. */
const modelOf = weaponModels(FIGURE_SETS.pixel);

/** The name of a weapon's icon in the looks that draw these figures; null for a weapon with no model, such as teeth. */
export function weaponIconName(figures: FigureSet, weaponId: string): string | null {
  const model = modelOf(weaponId);
  return model && `${figures}/${partOf(model)}`;
}

/** Every icon that a battle's portraits may show, each once and in every look the game has: that of all of this equipment which has a model. */
export function everyWeaponIcon(equipment: readonly EquipmentDefinition[]): readonly WeaponIcon[] {
  const icons = GAME_LOOKS.flatMap((look) => equipment.filter(({ weapon }) => weapon).flatMap(({ id }) => iconOf(id, look)));
  // Looks that share their figures share the icons, as the first of them draws them.
  return [...new Map(icons.toReversed().map((icon) => [icon.name, icon])).values()].toReversed();
}

function iconOf(weaponId: string, look: DrawnLook): readonly WeaponIcon[] {
  const [model, name] = [modelOf(weaponId), weaponIconName(look.figures, weaponId)];
  if (model === null || name === null) return [];
  const squares = look.manner === "3d" ? null : look.squares;
  return [{ name, models: [model], posed: JSON.stringify([look.manner, squares]), look, take: (taker) => taker.weaponIcon(model) }];
}
