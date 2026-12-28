import type { TacticalView } from "../application/battle/tactics/tacticalView";
import type { Pace } from "../domain/battle/pace";
import type { BattleReadyRoster } from "../domain/contracts/battleReadyRoster";
import type { TerrainType } from "../domain/model/battlefield";
import type { Theme } from "../domain/model/theme";
import type { RecruitType, WarbandType } from "../domain/model/warband";
import type { RepeatableRandom } from "../domain/ports/randomSource";
import type { HellLight } from "../presentation/battle/babylon/atmosphere/hellAtmosphere";
import { HELL_DAY, HELL_DUSK, HellAtmosphere } from "../presentation/battle/babylon/atmosphere/hellAtmosphere";
import { drawnForTheViewer } from "../presentation/battle/babylon/drawnFighters";
import { litForTheViewer } from "../presentation/battle/babylon/fighterLight";
import type { TilesOf } from "../presentation/battle/babylon/boardGround";
import { HELL_BEYOND } from "../presentation/battle/babylon/pixel/pixelBeyond";
import { PixelFires } from "../presentation/battle/babylon/pixel/pixelFires";
import { pixelSlab } from "../presentation/battle/babylon/pixel/pixelGround";
import { sunFor } from "../presentation/battle/babylon/pixel/pixelLight";
import type { PixelSetting } from "../presentation/battle/babylon/pixel/pixelSetting";
import { slabGround } from "../presentation/battle/babylon/slabGround";
import type { BoardLook } from "../presentation/battle/boardLook";
import type { OpeningSight } from "../presentation/battle/boardSight";
import { SightKeeper } from "../presentation/battle/boardSight";
import { portraitName } from "../presentation/battle/portraitName";
import type { MoodChoice } from "../presentation/battle/tactics/moodPicker";
import type { PlaceChoice } from "../presentation/battle/tactics/placePicker";
import { grimBoard } from "../presentation/battle/grimBoard";
import { grimScenery } from "../presentation/battle/grimScenery";
import { injured } from "../presentation/battle/injuredFigure";
import type { TrialFigures } from "../presentation/battle/trialFigure";
import { gridOf } from "./battlefieldProviders";
import type { LookChoices, LookSources, Setting3D } from "./boardLooks";
import { boardLooks } from "./boardLooks";
import type { ComposedTactics } from "./composeTactics";
import { composeTactics } from "./composeTactics";
import { GAME_LOOKS } from "./gameLooks";
import { lookPicture } from "./lookPictures";
import { DRAWN_SQUARES } from "./pixelSizes";
import { PORTRAITS, STAND_IN_FIGURE, THEME, TRIAL_BANDS, TRIAL_TERRAINS, TRIAL_WEAPONS } from "./theme";
import { TRIAL_FIGURES } from "./trialFigures";
import type { TrialMovement } from "./trialMovement";
import { FIELDS_FOR } from "./trialMovement";

/** How many fighters a side may bring: its dressed figures and hell's creatures once, or every figure there is, as many as two whole bands would. */
export const TRIAL_BAND_SIZES = [14, 20] as const;
/** The most a side may bring when the address asks for more than is on offer, as the performance check does. */
export const MOST_A_SIDE = 50;
/** The look the trial battle opens in, ordinary 3D: it is there to judge it. */
export const FIRST_TRIAL_LOOK = "3d";
/** What in the address picks the size of the bands, the place and its mood. */
export const TRIAL_CHOICES = { size: "fighters", place: "place", mood: "mood" } as const;

/** How the places can be shown: made grim at dusk, or bright, with every detail in plain sight. */
export type TrialMood = "grimdark" | "bright";
export const TRIAL_MOODS: readonly MoodChoice<TrialMood>[] = [{ id: "grimdark", name: "Grimdark" }, { id: "bright", name: "Bright" }];

/** The places on offer, each with its picture in this mood. */
export function trialPlaces(mood: TrialMood): readonly PlaceChoice[] {
  return TRIAL_TERRAINS.map(({ id, name }) => ({ id, name, picture: lookPicture(`places/${mood}/${id}`) }));
}

/** The trial battle's theme: the game's own scenery and weapons, with the figures on trial for its bands, in one of its places. */
const themeAt = (place: TerrainType): Theme => ({
  ...THEME,
  id: "trial-battle",
  name: "Trial battle",
  warbandTypes: TRIAL_BANDS,
  equipment: [...THEME.equipment, ...TRIAL_WEAPONS],
  battlefield: { props: THEME.battlefield?.props ?? [], terrains: [place] },
});

/** What only the host can give the trial battle: its size and place, how fighters move there, where the panels go, the dice, and what follows it. */
export interface TrialHost {
  readonly fightersASide: number;
  readonly place: TerrainType;
  /** On hexes, unless told otherwise. */
  readonly movement?: TrialMovement;
  readonly view: TacticalView;
  readonly random: RepeatableRandom;
  /** How fast fighters go their ways now. */
  readonly pace?: () => Pace;
  /** Whether the player may go back to earlier moments of the battle. */
  readonly goesBack?: boolean;
  readonly finish: () => void;
}

/** A battle between two bands of the figures on trial, by the game's own rules; nothing of it reaches a campaign. */
export function composeTrial({ fightersASide, place, movement = "hexes", ...host }: TrialHost): ComposedTactics {
  const theme = themeAt(place);
  return composeTactics({ roster: rosterOf(TRIAL_BANDS[0] as WarbandType, fightersASide), ...host, theme, fields: FIELDS_FOR[movement](theme), leaveLabel: "Fight again" });
}

/** The smooth 3D look's board, cut out along its cells and adrift in hell, as the pixel looks show theirs, its fighters lit so that the player sees them. */
const adriftInHell = (light: HellLight, tilesOf: TilesOf, fighterLight = litForTheViewer): Setting3D => ({ ground: slabGround(tilesOf), atmosphere: (stage) => new HellAtmosphere(stage, { bloom: true, light }), fighterLight });
/** The same in squares, for fighters that an AI drew. */
const drawnInHell = (light: HellLight, tilesOf: TilesOf): Setting3D => adriftInHell({ ...light, grade: { ...light.grade, squares: DRAWN_SQUARES } }, tilesOf, drawnForTheViewer);
/** And the board of the pixel looks, in the smoke of the same hell. */
const pixelsInHell = (tilesOf: TilesOf): PixelSetting => ({ beyond: HELL_BEYOND, sunFor, ground: pixelSlab(tilesOf), fires: (scene, materials) => new PixelFires(scene, materials) });

/** How a page has boards drawn, in every look, where not as the game's battles do. */
export interface BoardDrawing extends Pick<LookChoices, "lens"> {
  /** The cells that the ground is cut along: those a battle is fought on, unless told otherwise. */
  readonly tilesOf?: TilesOf | undefined;
}

/** What each of the game's looks draws the figures on trial as, by its id. */
const FIGURES_IN: ReadonlyMap<string, TrialFigures> = new Map(GAME_LOOKS.map(({ id, figures }) => [id, TRIAL_FIGURES[figures]]));

/** The props whose grim model pixel art draws too, where the land is cursed. Hell's own are grim as they are, and were made for pixel art, in which a model full of detail turns to mud. */
const GRIM_IN_PIXELS: ReadonlySet<string> = new Set(THEME.battlefield?.props.filter(({ grimInPixels }) => grimInPixels).map(({ id }) => id));

/** The trial's looks in each mood, the same ones in both, all opening on the same view and keeping it from one to another. In the grim one, the pixel looks show the ordinary scenery made grim too. */
export function trialLooks(sources: LookSources, opening: OpeningSight, how: BoardDrawing = {}): Readonly<Record<TrialMood, readonly BoardLook[]>> {
  const sights = new SightKeeper(opening);
  return {
    grimdark: looksIn(HELL_DUSK, { ...sources, modelUrl: grimScenery(sources.modelUrl, (id) => GRIM_IN_PIXELS.has(id)) }, sights, how).map((look) => ({ ...look, boardAs: grimBoard })),
    bright: looksIn(HELL_DAY, sources, sights, how),
  };
}

/** The hex battle's looks, each drawing the figures on trial as made for it. In ordinary 3D the scenery is the one made grim, as the figures are. */
function looksIn(light: HellLight, sources: LookSources, sights: SightKeeper, { lens, tilesOf = gridOf }: BoardDrawing): readonly BoardLook[] {
  return boardLooks(sources, { setting: adriftInHell(light, tilesOf), pixelSetting: pixelsInHell(tilesOf), drawnSetting: drawnInHell(light, tilesOf), sights, lens, smoothModels: grimScenery })
    .map((look) => drawing(look, FIGURES_IN.get(look.id) ?? TRIAL_FIGURES.pixel));
}

/** A look that draws its fighters as these figures, and those whose kind has none among them as it did; somebody stands in for one it can't draw either. */
function drawing(look: BoardLook, figures: TrialFigures): BoardLook {
  return {
    ...look,
    figureOf: (order) => {
      const figure = (order.figure ? figures(order.figure) : null) ?? look.figureOf(order) ?? figures(STAND_IN_FIGURE);
      return figure && injured(figure, order.fighter.lastingInjuries);
    },
    portraitOf: (figure) => PORTRAITS.get(portraitName(figure)) ?? null,
  };
}

/** The band size asked for in the address (`?fighters=12`), if a side may bring that many; else the smallest on offer. */
export function bandSizeFrom(search: string): number {
  const asked = Number(new URLSearchParams(search).get(TRIAL_CHOICES.size));
  return Number.isInteger(asked) && asked >= 1 && asked <= MOST_A_SIDE ? asked : TRIAL_BAND_SIZES[0];
}

/** The mood asked for in the address (`?mood=bright`), else the one last chosen, else the first. */
export function moodFrom(search: string, remembered: string | null): TrialMood {
  const asked = new URLSearchParams(search).get(TRIAL_CHOICES.mood);
  const offered = (wanted: string | null) => TRIAL_MOODS.find(({ id }) => id === wanted);
  return (offered(asked) ?? offered(remembered) ?? (TRIAL_MOODS[0] as MoodChoice<TrialMood>)).id;
}

/** The place asked for in the address (`?place=farm`), if it is one on offer; else the first. */
export function placeFrom(search: string): TerrainType {
  const asked = new URLSearchParams(search).get(TRIAL_CHOICES.place);
  return TRIAL_TERRAINS.find(({ id }) => id === asked) ?? (TRIAL_TERRAINS[0] as TerrainType);
}

/** A roster of this many fighters, the band's kinds in turn. */
function rosterOf(band: WarbandType, count: number): BattleReadyRoster {
  return {
    warbandId: band.id,
    warbandName: band.name,
    warbandTypeId: band.id,
    rating: 0,
    fighters: Array.from({ length: count }, (_, index) => {
      const kind = band.recruits[index % band.recruits.length] as RecruitType;
      return { id: `${band.id}-${index + 1}`, name: kind.name, recruitId: kind.id, stats: kind.stats, equipment: kind.equipment };
    }),
    abilities: [],
  };
}
