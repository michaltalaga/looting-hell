import { homeForWarband } from "../domain/model/home";
import type { Theme } from "../domain/model/theme";
import type { WarbandType } from "../domain/model/warband";
import type { PictureTaker } from "../presentation/camp/keptPictures";
import { fighterPictureName, relicPictureName, weaponPictureName } from "../presentation/camp/pictureNames";
import { villagersOf } from "../presentation/camp/road/arrangeVillagers";
import type { CampFigure, CampLook, CampLooks, Likeness } from "../presentation/camp/road/campLook";

/** A picture the camp's cards may show: what it is made from, and how to have it taken. */
export interface CampPicture {
  readonly name: string;
  /** The addresses of the models it shows. */
  readonly models: readonly string[];
  /** What else it depends on, in words of its own: how a fighter holds what it carries. */
  readonly posed: string;
  readonly take: (taker: PictureTaker) => Promise<string | null>;
}

/** Every picture that any warband's camp may show, each once: whoever lives there, and its fighter types, whole and wounded, and with each lasting injury that shows on them; each weapon there is, and each relic they may bring home. Several injuries at once are too many to make ahead, so they are taken live. */
export function everyCampPicture(theme: Theme, looks: CampLooks): readonly CampPicture[] {
  const drolleries = (theme.drolleries ?? []).map(({ id }) => id);
  const pictures = theme.warbandTypes.flatMap((warband) => {
    const look = looks.lookFor(warband.id);
    const buildings = homeForWarband(theme.home, warband.id).improvements.map(({ id }) => id);
    return [...fightersOf(warband, look), ...villagersOf(look, buildings, drolleries).flatMap((villagerId) => villagerIn(look, villagerId)), ...theme.equipment.flatMap(({ id }) => weaponIn(look, id)), ...theme.loot.flatMap(({ id, kind }) => (kind === "item" ? relicIn(look, id) : []))];
  });
  return [...new Map(pictures.map((picture) => [picture.name, picture])).values()];
}

function fightersOf({ recruits }: WarbandType, look: CampLook): readonly CampPicture[] {
  return recruits.flatMap(({ id: recruitId }) => {
    const figure = look.figureOf({ recruitId });
    if (!figure) return [];
    return [[], ...Object.keys(figure.marks ?? {}).map((injury) => [injury])].flatMap((lastingInjuries) => [false, true].flatMap((wounded) => pictureOf(look, figure, { recruitId, lastingInjuries }, wounded)));
  });
}

function villagerIn(look: CampLook, villagerId: string): readonly CampPicture[] {
  const figure = look.figureOf({ villagerId });
  return figure ? pictureOf(look, figure, { villagerId }, false) : [];
}

function relicIn(look: CampLook, lootId: string): readonly CampPicture[] {
  const [model, name] = [look.lootModel(lootId), relicPictureName(look, lootId)];
  return model === null || name === null ? [] : [{ name, models: [model], posed: "alone", take: (taker) => taker.relic(look, lootId, null) }];
}

function weaponIn(look: CampLook, equipmentId: string): readonly CampPicture[] {
  const [model, name] = [look.weaponModel(equipmentId), weaponPictureName(look, equipmentId)];
  return model === null || name === null ? [] : [{ name, models: [model], posed: "laid across", take: (taker) => taker.weapon(look, equipmentId, null) }];
}

function pictureOf(look: CampLook, { body, held, campClips }: CampFigure, fighter: Likeness, wounded: boolean): readonly CampPicture[] {
  const name = fighterPictureName(look, fighter, wounded);
  if (name === null) return [];
  const models = [body, ...held.map(({ model }) => model), ...(wounded && campClips ? [campClips] : [])];
  return [{ name, models, posed: JSON.stringify(held), take: (taker) => taker.fighter(look, fighter, wounded, null) }];
}
