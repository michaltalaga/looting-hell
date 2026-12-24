import type { RecruitType, WarbandType } from "../domain/model/warband";
import type { CampFigure, CampLook, CampLooks } from "../presentation/camp/road/campLook";
import type { BuildingLife, Gathering } from "../presentation/camp/road/gathering";
import { dressedFigures } from "../presentation/battle/dressedFigure";
import { firstOf, trialFiguresFor3D } from "../presentation/battle/trialFigure";
import { CAMP_BUILDINGS, GATHERINGS, ROADSIDE } from "../themes/lootingHell/camp";
import { FIGURE_BUILDS } from "../themes/lootingHell/figures";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";
import { DRESSED_MODELS } from "../themes/trialBattle/dressedModels";

/** Where the site serves models from, beside the page. */
const MODELS = "models";
const modelAt = (path: string) => `${MODELS}/${path}.glb`;
const campModel = (name: string) => modelAt(`camp/${name}`);

/** A building in the camp: how many of its levels have a model, and what goes on there. */
interface CampBuilding extends BuildingLife {
  readonly models: number;
}
// A JSON file's types are guessed loosely: a test checks what the camp's files hold.
const BUILDINGS = CAMP_BUILDINGS as Readonly<Record<string, CampBuilding>>;
const PLACES = GATHERINGS as Readonly<Record<string, Gathering>>;
/** Where a band gathers whose type doesn't say. */
const USUAL_PLACE = "street";
const FIGURES = firstOf(dressedFigures(DRESSED_MODELS.smooth), trialFiguresFor3D);
/** Who stands in for a fighter whose own figure isn't made yet, so that nobody of a band is missing from its camp. */
const STAND_IN = "masked-brute";
/** What is done in camp, for the wardrobe's bodies that have moves for it. A skeleton stands on a man's bones, so his are its own. */
const CAMP_CLIPS: Readonly<Record<string, string>> = { woman: "clips-woman", man: "clips-man", skeleton: "clips-man" };

/** What each warband's camp is made of: the theme's gathering places and buildings, and the figures its fighters are drawn as. */
export function campLooks(warbands: readonly WarbandType[] = LOOTING_HELL.warbandTypes): CampLooks {
  const looks = new Map(warbands.map((warband) => [warband.id, lookOf(warband)]));
  return {
    lookFor(warbandType) {
      const look = looks.get(warbandType);
      if (!look) throw new Error(`No camp for the warband ${warbandType}`);
      return look;
    },
  };
}

function lookOf(warband: WarbandType): CampLook {
  const { gathersAt = USUAL_PLACE } = warband;
  const gathering = PLACES[gathersAt];
  if (!gathering) throw new Error(`${warband.id} gathers at ${gathersAt}, which is no gathering place`);
  const recruits = new Map(warband.recruits.map((recruit) => [recruit.id, figureOf(recruit)]));
  return {
    gathering,
    roadside: ROADSIDE,
    models: { gate: campModel("gate-of-hell"), bridge: campModel("bridge"), bed: campModel("sickbed"), emptyPlot: campModel("empty-plot"), buildingSite: campModel("building-site") },
    sceneryModel: modelAt,
    buildingModel: (id, level) => ((BUILDINGS[id]?.models ?? 0) >= level ? campModel(`${id}-${level}`) : null),
    lifeAt: (id) => BUILDINGS[id] ?? {},
    figureOf: (recruitId) => recruits.get(recruitId) ?? null,
  };
}

function figureOf({ figure }: RecruitType): CampFigure | null {
  return (figure ? dressed(figure) : null) ?? dressed(STAND_IN);
}

function dressed(figureId: string): CampFigure | null {
  const figure = FIGURES(figureId);
  if (!figure) return null;
  const clips = CAMP_CLIPS[FIGURE_BUILDS.get(figureId) ?? ""];
  return { ...figure, campClips: clips ? campModel(clips) : null };
}
