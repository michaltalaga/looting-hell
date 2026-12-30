import type { WarbandType } from "../domain/model/warband";
import { villagersOf } from "../presentation/camp/road/arrangeVillagers";
import type { CampFigure, CampLook, CampLooks } from "../presentation/camp/road/campLook";
import { allScenery, isEverThereWith } from "../presentation/camp/road/sceneryNow";

/** The models that any camp of this warband shows, whatever was built there: the place itself, then its fighter types, then the villagers who are always about. None of a warband there is none of. */
export function campModelsAhead(warbands: readonly WarbandType[], looks: CampLooks, warbandTypeId: string): readonly string[] {
  const warband = warbands.find(({ id }) => id === warbandTypeId);
  if (!warband) return [];
  const look = looks.lookFor(warband.id);
  return [...new Set([...placeOf(look), ...warband.recruits.flatMap(({ id }) => modelsOf(look.figureOf({ recruitId: id }))), ...villagersOf(look, []).flatMap((villagerId) => modelsOf(look.figureOf({ villagerId })))])];
}

const placeOf = ({ models, cemetery, markers, sceneryModel, ...place }: CampLook) => [models.gate, models.bridge, cemetery.gate, cemetery.fence, ...Object.values(markers), ...allScenery(place).filter((thing) => isEverThereWith(thing, [])).map(({ model }) => sceneryModel(model))];

function modelsOf(figure: CampFigure | null): readonly string[] {
  return figure ? [figure.body, ...figure.held.map(({ model }) => model), ...(figure.campClips ? [figure.campClips] : [])] : [];
}
