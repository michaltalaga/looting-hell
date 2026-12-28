import type { TilesOf } from "../presentation/battle/babylon/boardGround";
import type { HellLight } from "../presentation/battle/babylon/atmosphere/hellAtmosphere";
import { HELL_DAY, HELL_DUSK, HellAtmosphere } from "../presentation/battle/babylon/atmosphere/hellAtmosphere";
import { drawnForTheViewer } from "../presentation/battle/babylon/drawnFighters";
import { litForTheViewer } from "../presentation/battle/babylon/fighterLight";
import { HELL_BEYOND } from "../presentation/battle/babylon/pixel/pixelBeyond";
import { PixelFires } from "../presentation/battle/babylon/pixel/pixelFires";
import { pixelSlab } from "../presentation/battle/babylon/pixel/pixelGround";
import { sunFor } from "../presentation/battle/babylon/pixel/pixelLight";
import type { PixelSetting } from "../presentation/battle/babylon/pixel/pixelSetting";
import { slabGround } from "../presentation/battle/babylon/slabGround";
import type { BoardLook } from "../presentation/battle/boardLook";
import type { OpeningSight } from "../presentation/battle/boardSight";
import { SightKeeper } from "../presentation/battle/boardSight";
import { grimBoard } from "../presentation/battle/grimBoard";
import { grimScenery } from "../presentation/battle/grimScenery";
import { injured } from "../presentation/battle/injuredFigure";
import { portraitName } from "../presentation/battle/portraitName";
import { gridOf } from "./battlefieldProviders";
import type { LookChoices, LookSources, Setting3D } from "./boardLooks";
import { boardLooks } from "./boardLooks";
import { FIGURE_SETS } from "./figureSets";
import type { FigureSet } from "./figureSets";
import { GAME_LOOKS } from "./gameLooks";
import { DRAWN_SQUARES } from "./pixelSizes";
import { PORTRAITS, STAND_IN_FIGURE, THEME, WEAPON_ICONS } from "./theme";
import { weaponIconName } from "./weaponIcons";

/** How a battle's land can be shown: made grim at dusk, or bright, with every detail in plain sight. */
export type Mood = "grimdark" | "bright";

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

/** Which figures each of the game's looks draws, by its id. */
const FIGURES_IN: ReadonlyMap<string, FigureSet> = new Map(GAME_LOOKS.map(({ id, figures }) => [id, figures]));

/** The props whose grim model pixel art draws too, where the land is cursed. Hell's own are grim as they are, and were made for pixel art, in which a model full of detail turns to mud. */
const GRIM_IN_PIXELS: ReadonlySet<string> = new Set(THEME.battlefield?.props.filter(({ grimInPixels }) => grimInPixels).map(({ id }) => id));

/** The game's looks in each mood, the same ones in both, all opening on the same view and keeping it from one to another. In the grim one, the pixel looks show the ordinary scenery made grim too. */
export function looksByMood(sources: LookSources, opening: OpeningSight, how: BoardDrawing = {}): Readonly<Record<Mood, readonly BoardLook[]>> {
  const sights = new SightKeeper(opening);
  return {
    grimdark: looksIn(HELL_DUSK, { ...sources, modelUrl: grimScenery(sources.modelUrl, (id) => GRIM_IN_PIXELS.has(id)) }, sights, how).map((look) => ({ ...look, boardAs: grimBoard })),
    bright: looksIn(HELL_DAY, sources, sights, how),
  };
}

/** The looks of a battle, each drawing the figures made for it. In ordinary 3D the scenery is the one made grim, as the figures are. */
function looksIn(light: HellLight, sources: LookSources, sights: SightKeeper, { lens, tilesOf = gridOf }: BoardDrawing): readonly BoardLook[] {
  return boardLooks(sources, { setting: adriftInHell(light, tilesOf), pixelSetting: pixelsInHell(tilesOf), drawnSetting: drawnInHell(light, tilesOf), sights, lens, smoothModels: grimScenery })
    .map((look) => drawing(look, FIGURES_IN.get(look.id) ?? "pixel"));
}

/** A look that draws its fighters as these figures, and those whose kind has none among them as it did; somebody stands in for one it can't draw either. */
function drawing(look: BoardLook, set: FigureSet): BoardLook {
  const figures = FIGURE_SETS[set];
  return {
    ...look,
    figureOf: (order) => {
      const figure = (order.figure ? figures(order.figure) : null) ?? look.figureOf(order) ?? figures(STAND_IN_FIGURE);
      return figure && injured(figure, order.fighter.lastingInjuries);
    },
    portraitOf: (figure) => PORTRAITS.get(portraitName(figure)) ?? null,
    weaponIconOf: (weaponId) => WEAPON_ICONS.get(weaponIconName(set, weaponId) ?? "") ?? null,
  };
}
