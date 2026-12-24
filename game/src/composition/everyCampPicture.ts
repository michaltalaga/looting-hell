import { homeForWarband } from "../domain/model/home";
import type { Theme } from "../domain/model/theme";
import type { WarbandType } from "../domain/model/warband";
import type { SceneBuilding } from "../presentation/camp/campScene";
import { modelOfBuilding } from "../presentation/camp/campScene";
import type { PictureTaker } from "../presentation/camp/keptPictures";
import { buildingPictureName, fighterPictureName } from "../presentation/camp/pictureNames";
import type { CampLook, CampLooks } from "../presentation/camp/road/campLook";

/** A picture the camp's screens may show: what it is made from, and how to have it taken. */
export interface CampPicture {
  readonly name: string;
  /** The addresses of the models it shows. */
  readonly models: readonly string[];
  /** What else it depends on, in words of its own: how a fighter holds what it carries. */
  readonly posed: string;
  readonly take: (taker: PictureTaker) => Promise<string | null>;
}

/** Every picture that any warband's camp may show, each once: its fighter types, whole and wounded, and its buildings in every state. */
export function everyCampPicture(theme: Theme, looks: CampLooks): readonly CampPicture[] {
  const pictures = theme.warbandTypes.flatMap((warband) => {
    const look = looks.lookFor(warband.id);
    return [...fightersOf(warband, look), ...buildingsOf(theme, warband, look)];
  });
  return [...new Map(pictures.map((picture) => [picture.name, picture])).values()];
}

function fightersOf({ recruits }: WarbandType, look: CampLook): readonly CampPicture[] {
  return recruits.flatMap(({ id }) =>
    [false, true].flatMap((wounded) => {
      const figure = look.figureOf(id);
      const name = fighterPictureName(look, id, wounded);
      if (!figure || name === null) return [];
      const { body, held, campClips } = figure;
      const models = [body, ...held.map(({ model }) => model), ...(wounded && campClips ? [campClips] : [])];
      return [{ name, models, posed: JSON.stringify(held), take: (taker: PictureTaker) => taker.fighter(look, id, wounded, null) }];
    })
  );
}

function buildingsOf({ home }: Theme, { id: warband }: WarbandType, look: CampLook): readonly CampPicture[] {
  return homeForWarband(home, warband).improvements.flatMap(({ id, levels }) => {
    const states: readonly Pick<SceneBuilding, "level" | "status">[] = [{ level: 0, status: "unbuilt" }, { level: 1, status: "building" }, ...levels.map((_, index) => ({ level: index + 1, status: "built" as const }))];
    return states.map((state) => {
      const building = { id, ...state };
      return { name: buildingPictureName(look, building), models: [modelOfBuilding(look, building)], posed: "", take: (taker: PictureTaker) => taker.building(look, building, null) };
    });
  });
}
