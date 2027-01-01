import type { FighterKind } from "../domain/model/fighterKind";
import { SOCKETS } from "../domain/model/look";
import type { WarbandType } from "../domain/model/warband";
import type { HeldPart } from "../presentation/battle/fighterFigure";
import { injured } from "../presentation/battle/injuredFigure";
import type { CampFigure, CampLook, CampLooks, Villager } from "../presentation/camp/road/campLook";
import type { BuildingLife, CemeteryLife, Gathering, Scenery, Spot } from "../presentation/camp/road/gathering";
import type { WaitingThere } from "../presentation/camp/road/waitingThere";
import { CLINGS } from "../presentation/camp/onFoot/stretcher";
import { POSES } from "../presentation/camp/road/poses";
import type { FigureSource } from "../presentation/battle/figureSource";
import { ANVIL_WORK, BEFORE_CAMP, bonesOf, CAMP_BUILDINGS, CAMP_TOOLS, CEMETERY_LIFE, CREATURES_IN_CAMP, FIND_MODELS, GATHERINGS, LOOT_MODELS, NOTICES, ROADSIDE, STAND_IN_FIGURE, THEME, VILLAGERS, VILLAGERS_FILED, WAITING } from "./theme";
import type { HandsFull } from "./theme";
import { FIGURE_SETS } from "./figureSets";
import { GAME_LOOKS } from "./gameLooks";
import { weaponModels } from "./weaponModels";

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
const WHO_LIVES_THERE = VILLAGERS as ReadonlyMap<string, Villager>;
const ALONG_THE_ROAD = ROADSIDE as readonly (Scenery | Spot)[];
/** What a piece of loot looks like, or what the camp's stray brings: made for the camp, or as it lies about in a battle, for coin the chest it lies in there. */
function lootModel(lootId: string): string | null {
  const made = LOOT_MODELS[lootId] ?? FIND_MODELS[lootId];
  return made ? campModel(made) : carriedModel(lootId);
}
/** What a piece of loot looks like as it is carried out of a battle, or null for what never is. */
function carriedModel(lootId: string): string | null {
  const carried = THEME.loot.find(({ id }) => id === lootId)?.carried;
  return carried ? modelAt(`props/${carried.prop}`) : null;
}
/** How one too large for the bed sleeps in it, as flat on their back their belly would hide the horns from the road; how they are carried there, as at full length they would reach into both bearers; and the straw behind that back, where it is as they lie so. */
const PROPPED_UP = { clip: "propped", holds: true };
const DRAWN_UP = { clip: "drawn-up", holds: true };
const BOLSTER: HeldPart = { model: campModel("bolster"), bone: SOCKETS.back, fit: { turn: { x: 49, y: 0, z: 0 }, offset: { x: 0, y: 0.18, z: -0.225 } } };
/** Where a band gathers whose type doesn't say. */
const USUAL_PLACE = "street";

/** What each warband's camp is made of: the theme's gathering places and buildings, and the `figures` its fighters are drawn as, those of the look the game opens in unless told otherwise. */
export function campLooks(figures: FigureSource = FIGURE_SETS[GAME_LOOKS[0].figures], warbands: readonly WarbandType[] = THEME.warbandTypes): CampLooks {
  const weaponModel = weaponModels(figures);
  const looks = new Map(warbands.map((warband) => [warband.id, lookOf(warband, figures, weaponModel)]));
  return {
    lookFor(warbandType) {
      const look = looks.get(warbandType);
      if (!look) throw new Error(`No camp for the warband ${warbandType}`);
      return look;
    },
  };
}

function lookOf(warband: WarbandType, figures: FigureSource, weaponModel: CampLook["weaponModel"]): CampLook {
  const { gathersAt = USUAL_PLACE } = warband;
  const gathering = PLACES[gathersAt];
  if (!gathering) throw new Error(`${warband.id} gathers at ${gathersAt}, which is no gathering place`);
  const recruits = new Map([...warband.recruits.map((kind) => [kind.id, figureOf(kind, figures)] as const), ...takenForOneOfThem(figures)]);
  const standIn = dressed(STAND_IN_FIGURE, figures);
  return {
    gathering,
    beforeCamp: BEFORE_CAMP as Gathering,
    roadside: ALONG_THE_ROAD,
    noticeAt: (noticeId) => NOTICES[noticeId] ?? null,
    models: { gate: campModel("gate-of-hell"), bridge: campModel("bridge"), bed: campModel("sickbed"), stretcher: campModel("stretcher"), rope: campModel("rope"), emptyPlot: campModel("empty-plot"), buildingSite: campModel("building-site"), peel: campModel("peel"), peelBoard: campModel("peel-board") },
    pack: THEME.pack ? modelAt(`props/${THEME.pack}`) : null,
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
    weaponModel,
    sceneryModel: modelAt,
    propLook: (model) => THEME.battlefield?.props.find(({ id }) => `props/${id}` === model) ?? null,
    buildingModel: (id, level) => ((BUILDINGS[id]?.models ?? 0) >= level ? campModel(`${id}-${level}`) : null),
    lifeAt: (id) => BUILDINGS[id] ?? {},
    waiting: WAITING as WaitingThere,
    cemeteryLife: CEMETERY,
    villager: (id) => WHO_LIVES_THERE.get(id) ?? null,
    lendAHand: [...VILLAGERS.values()].filter(({ lendsAHand }) => lendsAHand).map(({ id }) => id),
    figureOf: (likeness) => {
      if ("villagerId" in likeness) return VILLAGERS.has(likeness.villagerId) ? dressed(VILLAGERS_FILED.get(likeness.villagerId) ?? likeness.villagerId, figures) ?? standIn : null;
      const figure = recruits.get(likeness.recruitId) ?? standIn;
      return figure && injured(figure, likeness.lastingInjuries);
    },
  };
}

/** How each of the foes looks that may lie in a fighter's bed by mistake, by their ids: all of them the same. */
function takenForOneOfThem(figures: FigureSource): readonly (readonly [string, CampFigure | null])[] {
  if (!THEME.mixUp) return [];
  const { foes, patient } = THEME.mixUp;
  const figure = figureOf(patient, figures);
  return foes.map((foe) => [foe, figure && { ...figure, size: patient.size, instead: { [CLINGS]: DRAWN_UP, [POSES.lie.clip]: PROPPED_UP }, tools: { ...figure.tools, [DRAWN_UP.clip]: [BOLSTER], [PROPPED_UP.clip]: [BOLSTER] } }]);
}

function figureOf({ figure }: Pick<FighterKind, "figure">, figures: FigureSource): CampFigure | null {
  return (figure ? dressed(figure, figures) : null) ?? dressed(STAND_IN_FIGURE, figures);
}

function dressed(figureId: string, figures: FigureSource): CampFigure | null {
  const figure = figures(figureId);
  if (!figure) return null;
  const creature = CREATURES_IN_CAMP[figureId];
  const clips = creature?.clips ?? bonesClips(figureId);
  // Nobody shoots in the camp, whose clips know of nothing to shoot.
  return { ...figure, held: figure.held.filter(({ loaded }) => !loaded), campClips: clips && campModel(clips), sex: bonesOf(figureId), ...(creature ? { creature } : { tools: toolsOf(figures) }) };
}

/** The model that holds what a body with these bones does in the camp; null for one of other bones. */
function bonesClips(figureId: string): string | null {
  const bones = bonesOf(figureId);
  return bones && `clips-${bones}`;
}

/** What everybody takes up for the moves that need a tool, whatever they hold otherwise. */
function toolsOf(figures: FigureSource): NonNullable<CampFigure["tools"]> {
  return Object.fromEntries(
    Object.entries(CAMP_TOOLS).flatMap(([clip, tool]) => {
      const held = typeof tool === "string" ? figures(tool)?.held : inEachHand(tool);
      return held ? [[clip, held]] : [];
    }),
  );
}

const inEachHand = ({ right, left }: HandsFull): readonly HeldPart[] => [
  { model: campModel(right), bone: SOCKETS.rightHand, fit: null },
  { model: campModel(left), bone: SOCKETS.leftHand, fit: null },
];
