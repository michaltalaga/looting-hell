import type { WarbandType } from "../domain/model/warband";
import type { CampLook, CampLooks } from "../presentation/camp/road/campLook";

/** The models that any camp of this warband shows, whatever was built there: the place itself, then its fighter types. None of a warband there is none of. */
export function campModelsAhead(warbands: readonly WarbandType[], looks: CampLooks, warbandTypeId: string): readonly string[] {
  const warband = warbands.find(({ id }) => id === warbandTypeId);
  if (!warband) return [];
  const look = looks.lookFor(warband.id);
  return [...new Set([...placeOf(look), ...warband.recruits.flatMap(({ id }) => fighterOf(look, id))])];
}

const placeOf = ({ models, cemetery, gathering, roadside, sceneryModel }: CampLook) => [models.gate, models.bridge, cemetery.gate, cemetery.fence, cemetery.open, ...[...gathering.scenery, ...roadside].map(({ model }) => sceneryModel(model))];

function fighterOf(look: CampLook, recruitId: string): readonly string[] {
  const figure = look.figureOf({ recruitId });
  return figure ? [figure.body, ...figure.held.map(({ model }) => model), ...(figure.campClips ? [figure.campClips] : [])] : [];
}
