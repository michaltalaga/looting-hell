import { ChoiceOption } from "../../../../src/application/options/choiceOption";
import { figureOf } from "../../../../src/application/presenters/figures";
import type { FindModel } from "../../../../src/application/view/findModel";
import type { MissionCardModel } from "../../../../src/application/view/missionCardModel";
import type { Choice } from "../../../../src/application/view/offeredOptions";
import type { RelicModel } from "../../../../src/application/view/relicModel";
import type { CampPictures, CampSceneMaker, CampSceneModel, SceneBuilding, SceneFighter, SheetMaker } from "../../../../src/presentation/camp/campScene";
import type { CampStyle } from "../../../../src/presentation/camp/campStyles";
import { CampStyles } from "../../../../src/presentation/camp/campStyles";
import type { CampFigure, CampLook, Likeness, Villager } from "../../../../src/presentation/camp/road/campLook";
import type { BuildingLife, CemeteryLife, Gathering } from "../../../../src/presentation/camp/road/gathering";
import type { Planks } from "../../../../src/presentation/camp/road/missionBoard";
import { allScenery } from "../../../../src/presentation/camp/road/sceneryNow";
import type { PictureRoom } from "../../../../src/presentation/ui/piece";
import { GATHERINGS, ROADSIDE } from "../../../../src/themes/lootingHell/camp";

// A small made-up camp for the camp's tests: two groups to sit in, a healer, a smithy and a shrine.

/** Where sheets are nailed to the board in it. */
export const PLANKS: Planks = { wide: 4, high: 1.38, middle: 1.68, out: 0.075 };

export const YARD: Gathering = {
  id: "yard",
  scenery: [{ model: "props/board", x: 4, z: 4, turn: 0, planks: PLANKS }, { model: "camp/table", x: -3, z: 0, turn: 0, scale: 2 }],
  lamp: { x: 2, z: 2, high: 3 },
  leader: { x: 0, z: 0, turn: 5, doing: "stand" },
  groups: { table: { x: -3, z: 0 }, dice: { x: 3, z: 0 } },
  seats: [
    { group: "table", x: -3, z: 1, doing: "talk", alone: "stand" },
    { group: "table", x: -3, z: -1, doing: "sit-talk", alone: "sit", turn: 180 },
    { group: "dice", x: 3, z: 1, doing: "crouch", alone: "drink" },
    { group: "dice", x: 4, z: 0, doing: "nod", alone: "lean" },
  ],
  beds: [{ x: -6, z: 0, turn: 0 }, { x: -7, z: 0, turn: 0 }],
  moreBeds: [{ x: -8, z: -4, turn: 0 }],
  villagers: [{ villager: "porter", x: 6, z: -2, turn: 10, doing: "fold-arms", round: [{ x: 8, z: -5, turn: 0, doing: "drink" }] }],
  hire: { x: 1, z: -3 },
};

const LIVES: Readonly<Record<string, BuildingLife>> = {
  healer: { keepers: [{ villager: "bonesetter", x: 1, out: 2, turn: 0, doing: "stand", tends: true, round: [{ x: -1.5, out: 2, turn: 30, doing: "talk" }] }], beds: [{ x: 1, out: 3, turn: 0 }, { x: 2.5, out: 3, turn: 0 }], posts: [{ x: 0, out: 2, turn: 0, doing: "stand", suits: ["hag"] }] },
  smithy: { keepers: [{ villager: "smith", x: 1, out: 2, turn: 180, doing: "hammer", levels: [1], round: [{ x: 2, out: 2, turn: 0, doing: "drink", levels: [2] }, { x: 3, out: 2, turn: 0, doing: "nod" }] }, { villager: "smith", x: 1, out: 3, turn: 180, doing: "hammer", levels: [2] }], posts: [{ x: 0, out: 2, turn: 180, doing: "hammer", suits: ["brute"], levels: [1] }, { x: 0, out: 3, turn: 180, doing: "hammer", suits: ["brute"], levels: [2] }] },
};

/** Where the camp's moves are. */
export const CAMP_CLIPS = "/clips.glb";
export const WOMAN: CampFigure = { body: "/figure.glb", show: ["body", "head"], tints: {}, held: [{ model: "/pan.glb", bone: "socket_hand_r", fit: null }], campClips: CAMP_CLIPS };

const VILLAGERS: Readonly<Record<string, Villager>> = Object.fromEntries(["porter", "bonesetter", "smith", "priest", "undertaker", "stray"].map((id) => [id, { id, name: `Old ${id}`, trade: id, sayings: ["Hot today.", "Hotter tomorrow."], lendsAHand: id === "porter" }]));
/** Whose likeness it is: the fighter's type or the villager. */
export const whoIsIn = (likeness: Likeness): string => ("villagerId" in likeness ? likeness.villagerId : likeness.recruitId);

/** Where one of each kind of what marks graves stands ready, behind the cemetery. */
export const STOCK: CemeteryLife["stock"] = { cross: { x: -23, z: 7, turn: 0 }, stake: { x: -22, z: 7, turn: 0 }, board: { x: -21, z: 7, turn: 0 }, stone: { x: -20, z: 7, turn: 0 }, tomb: { x: -19, z: 7, turn: 0 } };

/** Who sees to the graves there, and where one of each kind of what marks them stands ready by the first ones, at the gate of Hell. */
const GRAVE_KEEPERS: Pick<CemeteryLife, "gate" | "graveside"> = {
  gate: [{ villager: "priest", x: -2, out: 1, turn: 0, doing: "stand", atFunerals: "bless", atGraves: { x: 0, out: 1.45, turn: 180, doing: "nod" } }],
  graveside: [{ villager: "undertaker", x: -1, out: 1.5, turn: 135, doing: "stand", atFunerals: "shovel" }],
};
export const FIRST_STOCK: CemeteryLife["stock"] = { cross: { x: 15, z: 53, turn: 0 }, stake: { x: 16, z: 53, turn: 0 }, board: { x: 17, z: 53, turn: 0 }, stone: { x: 18, z: 53, turn: 0 }, tomb: { x: 19, z: 53, turn: 0 } };

/** What the made-up camp is made of; fighters of the type "ghost" have no figure. */
export const LOOK: CampLook = {
  gathering: YARD,
  beforeCamp: { ...YARD, id: "before", villagers: [] },
  roadside: [{ model: "props/rock", x: 8, z: 20, turn: 0 }, { model: "camp/lid", x: 8, z: 4, turn: 0, opens: "tally", during: "counted" }],
  noticeAt: (id) => (id === "tolls" ? { model: "props/notice", x: 5, z: 45, turn: 0 } : null),
  models: { gate: "/gate.glb", bridge: "/bridge.glb", bed: "/bed.glb", stretcher: "/stretcher.glb", rope: "/rope.glb", emptyPlot: "/empty.glb", buildingSite: "/site.glb", peel: "/peel.glb", peelBoard: "/peel-board.glb" },
  pack: "/pack.glb",
  cemetery: { gate: "/lychgate.glb", fence: "/fence.glb", pit: "/pit.glb", heap: "/heap.glb", earth: "/earth.glb", cross: "/cross.glb", stake: "/stake.glb", board: "/board.glb", stone: "/stone.glb", tomb: "/tomb.glb" },
  anvilWork: { hot: ["/hot-blade.glb", "/hot-shoe.glb"], cold: ["/cold-blade.glb"] },
  markers: { cross: "/marker-cross.glb", stake: "/marker-stake.glb", board: "/marker-board.glb", stone: "/marker-stone.glb", tomb: "/marker-tomb.glb" },
  lootModel: (lootId) => (lootId === "gold" ? null : `/${lootId}.glb`),
  relicModel: (lootId) => `/${lootId}-on-cushion.glb`,
  weaponModel: (equipmentId) => (equipmentId === "bare hands" ? null : `/${equipmentId}.glb`),
  sceneryModel: (model) => `/${model}.glb`,
  propLook: () => null,
  buildingModel: (id, level) => (id === "shrine" ? null : `/${id}-${level}.glb`),
  lifeAt: (id) => LIVES[id] ?? {},
  waiting: { keeper: { x: 1.5, out: 3.3, turn: 0, doing: "fold-arms" }, thing: { x: 0, out: 3, turn: 0 }, stows: { x: -2, out: 3, turn: 0 }, buys: { wide: 1.6, beside: { x: 0, out: 3, turn: 0 } } },
  cemeteryLife: { ...GRAVE_KEEPERS, stock: STOCK, atFirst: { ...GRAVE_KEEPERS, stock: FIRST_STOCK } },
  villager: (id) => VILLAGERS[id] ?? null,
  lendAHand: ["porter"],
  figureOf: (likeness) => (whoIsIn(likeness) === "ghost" ? null : WOMAN),
};

/** Something the camp's stray may bring, as the camp is told of it. */
export const find = (kind: string): FindModel => ({ id: kind, kind, name: `The ${kind}`, story: `The story of the ${kind}`, opens: "", whose: null, isWanted: true });

/** What a stray may steal in the made-up camp: this at its table, and these from every grave. */
const [AT_THE_TABLE, IN_GRAVES] = [["ham", "goose", "undrawn"], ["boot"]];

/** The made-up camp with a stray dog about, who has three places for what he steals. */
export const LOOK_WITH_STRAY: CampLook = {
  ...LOOK,
  gathering: {
    ...YARD,
    scenery: [
      ...YARD.scenery,
      { x: -3, z: -1.5, turn: 0, components: { robbed: { finds: AT_THE_TABLE, doing: "steal" } } },
      { x: 12, z: 0, turn: 0, components: { hoards: [0, 2, 4].map((x) => ({ beside: { x, out: 0, turn: 0 } })) } },
    ],
    villagers: [...YARD.villagers, { villager: "stray", x: 9, z: 0, turn: 0, doing: "doze" }],
  },
  cemeteryLife: { ...LOOK.cemeteryLife, graves: { robbed: { beside: { x: -1.1, out: 0.2, turn: 90 }, finds: IN_GRAVES, doing: "paws-dig", whenAlone: true } } },
  villager: (id) => {
    const villager = LOOK.villager(id);
    return villager && { ...villager, ...(id === "stray" && { components: { robs: { atHome: "gnaw" } } }) };
  },
};

/** A relic a band keeps, as the camp is told of it. */
export const relic = (lootId: string): RelicModel => ({ lootId, name: `The ${lootId}`, story: `The story of ${lootId}`, opens: `What ${lootId} opens` });

export const building = (id: string, level: number, more: Partial<SceneBuilding> = {}): SceneBuilding => ({
  id,
  name: `The ${id}`,
  kindName: "Hut",
  status: level > 0 ? "built" : "unbuilt",
  level,
  maxLevel: 2,
  raised: 1,
  levelLabel: level > 0 ? `Level ${level} of 2` : "Not built",
  relics: [],
  waiting: null,
  comer: null,
  ...more,
});

export const fighter = (id: string, more: Partial<SceneFighter> & { readonly leader?: boolean } = {}): SceneFighter => {
  const { leader = false, ...rest } = more;
  return { id, recruitId: "rioter", lastingInjuries: [], figure: { ...figureOf(`Fighter ${id}`, { name: "Rioter" }), leader }, recovering: false, owed: false, level: "Level 1", advances: 0, wounds: [], ...rest };
};

export const mission = (id: string): MissionCardModel => ({ missionId: id, name: `Raid the ${id}`, description: "", reward: ["10 gold"], guards: "imps, a handful", guardGroups: null, intel: { text: "Rough word", tone: "muted" }, client: null, opens: null });

/** The last battle of a band that has fought none. */
export const YET_TO_FIGHT: CampSceneModel["lastBattle"] = { id: null, team: [], relic: null, haul: null };

/** Buildings of a warband's camp raised to a level, or as far as each goes. */
export const buildingsAt = (improvements: readonly { readonly id: string; readonly levels: readonly unknown[] }[], level: number): SceneBuilding[] => improvements.map(({ id, levels }) => building(id, Math.min(level, levels.length)));

/** So many fighters, of these types in turn: `f0` leads them, and the first so many after them are hurt. */
export const bandOf = (recruits: readonly { readonly id: string }[], size: number, hurt = 0): SceneFighter[] => Array.from({ length: size }, (_, index) => fighter(`f${index}`, { recruitId: recruits[index % recruits.length]!.id, leader: index === 0, recovering: index > 0 && index <= hurt }));

/** Those drolleries that put something down in a camp of the game with nobody to it, for people to keep clear of. A scene with drolleries of its own has these besides. */
const PUT_DOWN = [...new Set(Object.values(GATHERINGS as Readonly<Record<string, Gathering>>).flatMap((gathering) => allScenery({ gathering, roadside: ROADSIDE as CampLook["roadside"] })).flatMap(({ during, keepers }) => (during === undefined || keepers ? [] : [during])))];

/** A camp whose band has nobody dead, has yet to fight and has no missions on offer, unless told otherwise. All that may stand there by chance, with nobody to it, does. */
export const quietCamp = (about: Pick<CampSceneModel, "buildings" | "band"> & Partial<CampSceneModel>): CampSceneModel => ({ place: null, dead: [], lastBattle: YET_TO_FIGHT, missions: [], gate: null, tally: null, drolleries: PUT_DOWN, notices: [], finds: [], stowed: [], selected: null, ...about });

export const CAMP: CampSceneModel = quietCamp({
  buildings: [building("smithy", 1), building("healer", 1), building("shrine", 0)],
  band: [fighter("a", { leader: true }), fighter("b", { recovering: true, wounds: ["broken arm", "one ear"] }), fighter("c")],
  missions: [mission("mill"), mission("vault"), mission("crypt")],
});

/** Pictures named for whom they show; none of a "ghost". */
export const PICTURES: CampPictures = {
  fighter: (_look, likeness, wounded) => Promise.resolve(whoIsIn(likeness) === "ghost" ? null : `${whoIsIn(likeness)}${wounded ? "-hurt" : ""}.png`),
  turntable: () => Promise.resolve(null),
  relic: (look, lootId) => Promise.resolve(look.lootModel(lootId) && `${lootId}.png`),
  weapon: (look, equipmentId) => Promise.resolve(look.weaponModel(equipmentId) && `${equipmentId}.png`),
};

/** A place on the page for a picture, laid out at a size and wanted for as long as it is said to be. */
export const placeFor = (isWanted: () => boolean = () => true, width = 300, height = 200, sharpness = 1): PictureRoom => ({ isWanted, sizeNow: () => ({ width, height }), laidOut: () => Promise.resolve({ width, height }), sharpness: () => sharpness });

const notDrawnHere = () => Promise.reject(new Error("not drawn here"));
/** The made-up camp's look for each of the game's, ordinary 3D's being `LOOK` itself. */
const LOOKS = new Map([["3d", LOOK]]);
const lookOf = (id: string): CampLook => {
  const look = LOOKS.get(id) ?? { ...LOOK };
  LOOKS.set(id, look);
  return look;
};
/** A way to draw the made-up camp, its pictures as above and the camp itself not drawn unless told otherwise. */
export const style = (id: string, pictures = PICTURES, camp: (styleId: string) => Promise<CampSceneMaker> = notDrawnHere): CampStyle => ({ id, looks: { lookFor: () => lookOf(id) }, pictures, camp: () => camp(id), muster: notDrawnHere, afterBattle: notDrawnHere, ahead: () => undefined });
/** The same pictures in pixel art. */
export const PIXEL_PICTURES: CampPictures = {
  fighter: (...asked) => PICTURES.fighter(...asked).then((picture) => picture && `pixels/${picture}`),
  turntable: (...asked) => PICTURES.turntable(...asked),
  relic: (...asked) => PICTURES.relic(...asked).then((picture) => picture && `pixels/${picture}`),
  weapon: (...asked) => PICTURES.weapon(...asked).then((picture) => picture && `pixels/${picture}`),
};
/** A choice between 3D, had at first, and pixel art, which nobody remembers. */
export const twoLooks = () => new ChoiceOption({ read: () => null, write: () => undefined }, "look", [{ id: "3d" }, { id: "pixel" }]);
/** The made-up camp in 3D and in pixel art, whichever is the look now. */
export const campStyles = ({ look = twoLooks(), camp }: { readonly look?: ChoiceOption<Choice>; readonly camp?: (styleId: string) => Promise<CampSceneMaker> } = {}) => new CampStyles([style("3d", PICTURES, camp), style("pixel", PIXEL_PICTURES, camp)], look);

/** The missions' sheets on a blank canvas, each hanging straight. */
export const SHEETS: SheetMaker = (missions) => Promise.resolve({ picture: document.createElement("canvas"), hangs: missions.map(() => ({ tilt: 0, drop: 0 })) });

/** Lets loads finish. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
