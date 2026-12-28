import type { RecruitType, WarbandType } from "../domain/model/warband";
import { injured } from "../presentation/battle/injuredFigure";
import type { CampFigure, CampLook, CampLooks } from "../presentation/camp/road/campLook";
import type { BuildingLife, CemeteryLife, Gathering } from "../presentation/camp/road/gathering";
import type { TrialFigures } from "../presentation/battle/trialFigure";
import { ANVIL_WORK, CAMP_BUILDINGS, CAMP_TOOLS, CEMETERY_LIFE, GATHERINGS, LOOT_MODELS, ROADSIDE } from "../themes/lootingHell/camp";
import { bonesOf, FIGURE_BUILDS } from "../themes/lootingHell/figures";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";
import { HELD_AS } from "../themes/lootingHell/parts";
import { VILLAGERS } from "../themes/lootingHell/villagers";
import { STAND_IN_FIGURE } from "../themes/trialBattle/dressedModels";
import { TRIAL_FIGURES } from "./trialFigures";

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
const CEMETERY = CEMETERY_LIFE as CemeteryLife;
/** What a piece of loot looks like: made for the camp, or as it lies about in a battle, for coin the chest it lies in there. */
function lootModel(lootId: string): string | null {
  const made = LOOT_MODELS[lootId];
  return made ? campModel(made) : carriedModel(lootId);
}
/** What a piece of loot looks like as it is carried out of a battle, or null for what never is. */
function carriedModel(lootId: string): string | null {
  const carried = LOOTING_HELL.loot.find(({ id }) => id === lootId)?.carried;
  return carried ? modelAt(`props/${carried.prop}`) : null;
}
/** Where a band gathers whose type doesn't say. */
const USUAL_PLACE = "street";

/** What each warband's camp is made of: the theme's gathering places and buildings, and the `figures` its fighters are drawn as. */
export function campLooks(figures: TrialFigures = TRIAL_FIGURES.smooth, warbands: readonly WarbandType[] = LOOTING_HELL.warbandTypes): CampLooks {
  const weapons = weaponsIn(figures);
  const looks = new Map(warbands.map((warband) => [warband.id, lookOf(warband, figures, weapons)]));
  return {
    lookFor(warbandType) {
      const look = looks.get(warbandType);
      if (!look) throw new Error(`No camp for the warband ${warbandType}`);
      return look;
    },
  };
}

function lookOf(warband: WarbandType, figures: TrialFigures, weapons: ReadonlyMap<string, string>): CampLook {
  const { gathersAt = USUAL_PLACE } = warband;
  const gathering = PLACES[gathersAt];
  if (!gathering) throw new Error(`${warband.id} gathers at ${gathersAt}, which is no gathering place`);
  const recruits = new Map(warband.recruits.map((recruit) => [recruit.id, figureOf(recruit, figures)]));
  const standIn = dressed(STAND_IN_FIGURE, figures);
  return {
    gathering,
    roadside: ROADSIDE,
    models: { gate: campModel("gate-of-hell"), bridge: campModel("bridge"), bed: campModel("sickbed"), stretcher: campModel("stretcher"), rope: campModel("rope"), emptyPlot: campModel("empty-plot"), buildingSite: campModel("building-site"), chest: campModel("war-chest") },
    pack: LOOTING_HELL.pack ? modelAt(`props/${LOOTING_HELL.pack}`) : null,
    cemetery: {
      gate: campModel("cemetery-gate"),
      fence: campModel("cemetery-fence"),
      pit: campModel("grave-pit"),
      heap: campModel("grave-heap"),
      earth: campModel("grave-earth"),
      cross: campModel("grave-cross"),
      stake: campModel("grave-stake"),
      board: campModel("grave-board"),
      stone: campModel("grave-stone"),
      tomb: campModel("grave-leader"),
    },
    anvilWork: { hot: Object.keys(ANVIL_WORK.hot).map(campModel), cold: Object.keys(ANVIL_WORK.cold).map(campModel) },
    markers: {
      cross: campModel("marker-cross"),
      stake: campModel("marker-stake"),
      board: campModel("marker-board"),
      stone: campModel("marker-stone"),
      tomb: campModel("marker-leader"),
    },
    lootModel,
    relicModel: (lootId) => carriedModel(lootId) ?? lootModel(lootId),
    weaponModel: (equipmentId) => weapons.get(HELD_AS.get(equipmentId) ?? "") ?? null,
    sceneryModel: modelAt,
    buildingModel: (id, level) => ((BUILDINGS[id]?.models ?? 0) >= level ? campModel(`${id}-${level}`) : null),
    lifeAt: (id) => BUILDINGS[id] ?? {},
    cemeteryLife: CEMETERY,
    villager: (id) => VILLAGERS.get(id) ?? null,
    lendAHand: [...VILLAGERS.values()].filter(({ lendsAHand }) => lendsAHand).map(({ id }) => id),
    figureOf: (likeness) => {
      if ("villagerId" in likeness) return VILLAGERS.has(likeness.villagerId) ? dressed(likeness.villagerId, figures) ?? standIn : null;
      const figure = recruits.get(likeness.recruitId) ?? standIn;
      return figure && injured(figure, likeness.lastingInjuries);
    },
  };
}

/** The model that these figures hold of each part, by the part's id, which its file is named for. */
function weaponsIn(figures: TrialFigures): ReadonlyMap<string, string> {
  const held = [...FIGURE_BUILDS.keys()].flatMap((id) => figures(id)?.held ?? []);
  return new Map(held.map(({ model }) => [model.replace(/^.*\//, "").replace(/\.glb$/, ""), model]));
}

function figureOf({ figure }: RecruitType, figures: TrialFigures): CampFigure | null {
  return (figure ? dressed(figure, figures) : null) ?? dressed(STAND_IN_FIGURE, figures);
}

function dressed(figureId: string, figures: TrialFigures): CampFigure | null {
  const figure = figures(figureId);
  if (!figure) return null;
  const bones = bonesOf(figureId);
  // Nobody shoots in the camp, whose clips know of nothing to shoot.
  return { ...figure, held: figure.held.filter(({ loaded }) => !loaded), campClips: bones && campModel(`clips-${bones}`), tools: toolsOf(figures) };
}

/** What everybody takes up for the moves that need a tool, whatever they hold otherwise. */
function toolsOf(figures: TrialFigures): NonNullable<CampFigure["tools"]> {
  return Object.fromEntries(
    Object.entries(CAMP_TOOLS).flatMap(([clip, whose]) => {
      const held = figures(whose)?.held;
      return held ? [[clip, held]] : [];
    }),
  );
}
