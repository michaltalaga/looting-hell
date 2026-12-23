import type { SettingStore } from "../domain/ports/settingStore";
import { ART_STYLES, BATTLEFIELD_LOOK_SETTING } from "../presentation/battle/artStyles";
import { NightAtmosphere } from "../presentation/battle/babylon/atmosphere/nightAtmosphere";
import { deathClipsOnly } from "../presentation/battle/babylon/fallShow";
import { FlatSurfaces } from "../presentation/battle/babylon/flatSurfaces";
import type { GridStageLooks } from "../presentation/battle/babylon/gridBattleStage";
import { GridBattleStage } from "../presentation/battle/babylon/gridBattleStage";
import type { ReadModel } from "../presentation/battle/babylon/modelLibrary";
import type { PixelLens } from "../presentation/battle/babylon/pixel/pixelLens";
import { FLAT, PERSPECTIVE } from "../presentation/battle/babylon/pixel/pixelLens";
import { PixelStage } from "../presentation/battle/babylon/pixel/pixelStage";
import { StageStyler } from "../presentation/battle/babylon/stageStyler";
import { TEXTURE_FOLDER } from "../presentation/battle/babylon/surfaceTextures";
import { TexturedSurfaces } from "../presentation/battle/babylon/texturedSurfaces";
import type { BoardLook } from "../presentation/battle/boardLook";
import { SightKeeper } from "../presentation/battle/boardSight";
import { figureOf } from "../presentation/battle/fighterFigure";
import type { ModelUrl } from "../presentation/battle/modelCatalogue";
import { pixelFigureOf } from "../presentation/battle/pixelFigure";
import { startingStyle } from "../presentation/battle/stylePicker";

/** The setting that keeps how the hex battle was last drawn; `?look=` in the address asks for a look. */
export const BOARD_LOOK_SETTING = "hex-battle-look";
/** The look a player who has chosen none starts with. */
export const FIRST_BOARD_LOOK = "pixel-3";
/** The sizes an art pixel comes in, in page pixels. */
const PIXEL_SIZES = [2, 3, 4] as const;
/** Where the looks' pictures are served from, beside the page. */
const PICTURE_FOLDER = "textures/boards";

/** What the looks are drawn with: the made models, and the player's settings. */
export interface LookSources {
  readonly read: ReadModel;
  readonly modelUrl: ModelUrl;
  readonly settings: SettingStore;
}

/** What lies under and round the board in the smooth 3D look, how the fighters on it are lit, and whether it wears the art style chosen in the skirmish. */
export type Setting3D = Pick<GridStageLooks, "ground" | "atmosphere" | "lines" | "fighterLight" | "styling">;
/** The skirmish's: flat ground running on into the night, in its art style. */
const NIGHT: Setting3D = { atmosphere: (stage) => new NightAtmosphere(stage, { bloom: true }), styling: (scene) => new StageStyler(scene) };

/** A way the pixel looks see depth, and what it adds to their ids and names. */
export interface PixelDepth {
  readonly lens: PixelLens;
  readonly id: string;
  readonly name: string;
}
export const PIXELS_FLAT: PixelDepth = { lens: FLAT, id: "", name: "" };
export const PIXELS_IN_PERSPECTIVE: PixelDepth = { lens: PERSPECTIVE, id: "-perspective", name: " perspective" };

/** What a page may choose for its looks; the hex battle's own where it doesn't. */
export interface LookChoices {
  readonly setting?: Setting3D;
  /** Shared by all the looks, so changing the look keeps the view. */
  readonly sights?: SightKeeper;
  /** The ways each pixel size is offered. */
  readonly depths?: readonly PixelDepth[];
  /** Where the smooth 3D look finds its models, going by where the others find theirs, if it has some made for it alone. */
  readonly smoothModels?: (modelUrl: ModelUrl) => ModelUrl;
}

/** The ways the hex battle can be drawn: pixel art in each pixel size, and the smooth 3D it began with, in the skirmish's look. */
export function boardLooks({ read, modelUrl, settings }: LookSources, { setting = NIGHT, sights = new SightKeeper(), depths = [PIXELS_FLAT], smoothModels = (same) => same }: LookChoices = {}): readonly BoardLook[] {
  const pixels = PIXEL_SIZES.flatMap((pixelSize) => depths.map((depth) => ({ pixelSize, ...depth })));
  return [
    ...pixels.map(({ pixelSize, lens, id, name }): BoardLook => ({
      id: `pixel-${pixelSize}${id}`,
      name: `Pixel ${pixelSize}${name}`,
      picture: `${PICTURE_FOLDER}/pixel-${pixelSize}${id}.webp`,
      stage: (engine) => new PixelStage(engine, read, modelUrl, { pixelSize, lens }, sights),
      figureOf: (order) => pixelFigureOf(order, modelUrl),
    })),
    {
      id: "3d",
      name: "3D",
      picture: `${PICTURE_FOLDER}/3d.webp`,
      stage: (engine) => {
        const stage = new GridBattleStage(engine, read, smoothModels(modelUrl), {
          surfaces: (scene) => new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene)),
          falls: deathClipsOnly,
          sights,
          ...setting,
        });
        stage.useStyle(startingStyle(ART_STYLES, null, settings.read(BATTLEFIELD_LOOK_SETTING)));
        return stage;
      },
      figureOf: ({ look, fitOf }) => (look ? figureOf(look, modelUrl, fitOf) : null),
    },
  ];
}
