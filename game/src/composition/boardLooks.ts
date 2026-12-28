import type { StageLooks } from "../presentation/battle/babylon/battleStage";
import { FlatSurfaces } from "../presentation/battle/babylon/flatSurfaces";
import { GridBattleStage } from "../presentation/battle/babylon/gridBattleStage";
import type { ReadModel } from "../presentation/battle/babylon/modelLibrary";
import type { PixelLens } from "../presentation/battle/babylon/pixel/pixelLens";
import { PERSPECTIVE } from "../presentation/battle/babylon/pixel/pixelLens";
import type { TilesOf } from "../presentation/battle/babylon/pixel/pixelStage";
import { PixelStage } from "../presentation/battle/babylon/pixel/pixelStage";
import { TexturedSurfaces } from "../presentation/battle/babylon/texturedSurfaces";
import type { BoardLook } from "../presentation/battle/boardLook";
import { SightKeeper } from "../presentation/battle/boardSight";
import { figureOf } from "../presentation/battle/fighterFigure";
import type { ModelUrl } from "../presentation/battle/modelCatalogue";
import { pixelFigureOf } from "../presentation/battle/pixelFigure";
import { gridOf } from "./battlefieldProviders";
import { lookPicture } from "./lookPictures";
import { DRAWN_ID, DRAWN_SQUARES, PIXEL_SIZES, pixelStyleId } from "./pixelSizes";

/** What the looks are drawn with: the made models. */
export interface LookSources {
  readonly read: ReadModel;
  readonly modelUrl: ModelUrl;
}

/** What lies under and round the board in the smooth 3D look, and how the fighters on it are lit. */
export type Setting3D = Pick<StageLooks, "ground" | "atmosphere" | "fighterLight">;

/** How a page has boards drawn, in every look, where not as the game's battles do. */
export interface BoardDrawing {
  /** How the pixel looks see depth: with perspective, as the camp always is, unless a page says otherwise. */
  readonly lens?: PixelLens | undefined;
  /** The cells that the ground is cut along, as each is covered with one kind of it: those a battle is fought on, unless told otherwise. */
  readonly tilesOf?: TilesOf | undefined;
}

/** What a page chooses for its looks. */
export interface LookChoices extends BoardDrawing {
  readonly setting: Setting3D;
  /** The setting of the look with fighters that an AI drew, which is offered only with one. */
  readonly drawnSetting?: Setting3D;
  /** Shared by all the looks, so changing the look keeps the view. */
  readonly sights?: SightKeeper;
  /** Where the smooth 3D look finds its models, going by where the others find theirs, if it has some made for it alone. */
  readonly smoothModels?: (modelUrl: ModelUrl) => ModelUrl;
}

/** How a battle is drawn in the game's look. */
export function boardLookIn(looks: readonly BoardLook[], { id }: { readonly id: string }): BoardLook {
  const look = looks.find((each) => each.id === id);
  if (!look) throw new Error(`A battle can't be drawn in the look ${id}`);
  return look;
}

/** The ways the hex battle can be drawn: smooth 3D, pixel art in each pixel size, and smooth 3D with fighters that an AI drew. The first is the one for whoever chose none, or one there is no more. */
export function boardLooks({ read, modelUrl }: LookSources, { setting, drawnSetting, sights = new SightKeeper(), lens = PERSPECTIVE, tilesOf = gridOf, smoothModels = (same) => same }: LookChoices): readonly BoardLook[] {
  const in3D = (id: string, name: string, dressedAs: Setting3D): BoardLook => ({
    id,
    name,
    picture: lookPicture(`boards/${id}`),
    stage: (engine) =>
      new GridBattleStage(engine, read, smoothModels(modelUrl), {
        surfaces: (scene) => new TexturedSurfaces(scene, new FlatSurfaces(scene)),
        sights,
        ...dressedAs,
      }),
    figureOf: ({ look, fitOf }) => (look ? figureOf(look, modelUrl, fitOf) : null),
    propModel: (propId) => smoothModels(modelUrl)("props", propId),
  });
  return [
    in3D("3d", "3D", setting),
    ...PIXEL_SIZES.map((pixelSize): BoardLook => ({
      id: pixelStyleId(pixelSize),
      name: `Pixel ${pixelSize}`,
      picture: lookPicture(`boards/${pixelStyleId(pixelSize)}`),
      squares: pixelSize,
      stage: (engine) => new PixelStage(engine, read, modelUrl, { pixelSize, lens }, sights, tilesOf),
      figureOf: (order) => pixelFigureOf(order, modelUrl),
      propModel: (propId) => modelUrl("props", propId),
    })),
    ...(drawnSetting ? [{ ...in3D(DRAWN_ID, "Drawn", drawnSetting), squares: DRAWN_SQUARES }] : []),
  ];
}
