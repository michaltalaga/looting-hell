import type { StageLooks } from "../presentation/battle/babylon/battleStage";
import { FlatSurfaces } from "../presentation/battle/babylon/flatSurfaces";
import { GridBattleStage } from "../presentation/battle/babylon/gridBattleStage";
import type { ReadModel } from "../presentation/battle/babylon/modelLibrary";
import type { PixelLens } from "../presentation/battle/babylon/pixel/pixelLens";
import { FLAT, PERSPECTIVE } from "../presentation/battle/babylon/pixel/pixelLens";
import { PixelStage } from "../presentation/battle/babylon/pixel/pixelStage";
import { TEXTURE_FOLDER } from "../presentation/battle/babylon/surfaceTextures";
import { TexturedSurfaces } from "../presentation/battle/babylon/texturedSurfaces";
import type { BoardLook } from "../presentation/battle/boardLook";
import { SightKeeper } from "../presentation/battle/boardSight";
import { figureOf } from "../presentation/battle/fighterFigure";
import type { ModelUrl } from "../presentation/battle/modelCatalogue";
import { pixelFigureOf } from "../presentation/battle/pixelFigure";
import { DRAWN_ID, PIXEL_SIZES } from "./pixelSizes";

/** Where the looks' pictures are served from, beside the page. */
const PICTURE_FOLDER = "textures/boards";

/** What the looks are drawn with: the made models. */
export interface LookSources {
  readonly read: ReadModel;
  readonly modelUrl: ModelUrl;
}

/** What lies under and round the board in the smooth 3D look, and how the fighters on it are lit. */
export type Setting3D = Pick<StageLooks, "ground" | "atmosphere" | "fighterLight">;

/** A way the pixel looks see depth, and what it adds to their ids and names. */
export interface PixelDepth {
  readonly lens: PixelLens;
  readonly id: string;
  readonly name: string;
}
export const PIXELS_FLAT: PixelDepth = { lens: FLAT, id: "", name: "" };
export const PIXELS_IN_PERSPECTIVE: PixelDepth = { lens: PERSPECTIVE, id: "-perspective", name: " perspective" };

/** What a page chooses for its looks. */
export interface LookChoices {
  readonly setting: Setting3D;
  /** The setting of the look with fighters that an AI drew, which is offered only with one. */
  readonly drawnSetting?: Setting3D;
  /** Shared by all the looks, so changing the look keeps the view. */
  readonly sights?: SightKeeper;
  /** The ways each pixel size is offered. */
  readonly depths?: readonly PixelDepth[];
  /** Where the smooth 3D look finds its models, going by where the others find theirs, if it has some made for it alone. */
  readonly smoothModels?: (modelUrl: ModelUrl) => ModelUrl;
}

/** How a battle is drawn in the game's look: pixel art with perspective where there is a choice, as the camp's always is. */
export function boardLookIn(looks: readonly BoardLook[], { id }: { readonly id: string }): BoardLook {
  const look = looks.find((each) => each.id === `${id}${PIXELS_IN_PERSPECTIVE.id}`) ?? looks.find((each) => each.id === id);
  if (!look) throw new Error(`A battle can't be drawn in the look ${id}`);
  return look;
}

/** The ways the hex battle can be drawn: pixel art in each pixel size, smooth 3D, and that with fighters that an AI drew. */
export function boardLooks({ read, modelUrl }: LookSources, { setting, drawnSetting, sights = new SightKeeper(), depths = [PIXELS_FLAT], smoothModels = (same) => same }: LookChoices): readonly BoardLook[] {
  const pixels = PIXEL_SIZES.flatMap((pixelSize) => depths.map((depth) => ({ pixelSize, ...depth })));
  const in3D = (id: string, name: string, dressedAs: Setting3D): BoardLook => ({
    id,
    name,
    picture: `${PICTURE_FOLDER}/${id}.webp`,
    stage: (engine) =>
      new GridBattleStage(engine, read, smoothModels(modelUrl), {
        surfaces: (scene) => new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene)),
        sights,
        ...dressedAs,
      }),
    figureOf: ({ look, fitOf }) => (look ? figureOf(look, modelUrl, fitOf) : null),
  });
  return [
    ...pixels.map(({ pixelSize, lens, id, name }): BoardLook => ({
      id: `pixel-${pixelSize}${id}`,
      name: `Pixel ${pixelSize}${name}`,
      picture: `${PICTURE_FOLDER}/pixel-${pixelSize}${id}.webp`,
      stage: (engine) => new PixelStage(engine, read, modelUrl, { pixelSize, lens }, sights),
      figureOf: (order) => pixelFigureOf(order, modelUrl),
    })),
    in3D("3d", "3D", setting),
    ...(drawnSetting ? [in3D(DRAWN_ID, "Drawn", drawnSetting)] : []),
  ];
}
