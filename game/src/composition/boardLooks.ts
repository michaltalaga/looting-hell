import { engineOf } from "../presentation/battle/babylon/babylonCanvas";
import { FlatSurfaces } from "../presentation/battle/babylon/flatSurfaces";
import type { ModelSource } from "../presentation/battle/babylon/modelLibrary";
import { PixelBoard } from "../presentation/battle/babylon/pixel/pixelBoard";
import type { PixelLens } from "../presentation/battle/babylon/pixel/pixelLens";
import { PERSPECTIVE } from "../presentation/battle/babylon/pixel/pixelLens";
import type { PixelSetting } from "../presentation/battle/babylon/pixel/pixelSetting";
import type { SmoothLooks } from "../presentation/battle/babylon/smoothBoard";
import { SmoothBoard } from "../presentation/battle/babylon/smoothBoard";
import { TexturedSurfaces } from "../presentation/battle/babylon/texturedSurfaces";
import type { BoardLook } from "../presentation/battle/boardLook";
import { SightKeeper } from "../presentation/battle/boardSight";
import { figureOf } from "../presentation/battle/fighterFigure";
import type { ModelUrl } from "../presentation/battle/modelCatalogue";
import { pixelFigureOf } from "../presentation/battle/pixelFigure";
import { BattleStage } from "../presentation/battle/stage/battleStage";
import { lookPicture } from "./lookPictures";
import { DRAWN_ID, DRAWN_SQUARES, PIXEL_SIZES, pixelStyleId } from "./pixelSizes";

/** What the looks are drawn with: the made models. */
export interface LookSources extends ModelSource {
  readonly modelUrl: ModelUrl;
}

/** What lies under and round the board in the smooth 3D look, and how the fighters on it are lit. */
export type Setting3D = Pick<SmoothLooks, "ground" | "atmosphere" | "fighterLight">;

/** What a page chooses for its looks. */
export interface LookChoices {
  readonly setting: Setting3D;
  /** What boards are set in in every pixel look. */
  readonly pixelSetting: PixelSetting;
  /** The setting of the look with fighters that an AI drew, which is offered only with one. */
  readonly drawnSetting?: Setting3D;
  /** How the pixel looks see depth: with perspective, as the camp always is, unless a page says otherwise. */
  readonly lens?: PixelLens | undefined;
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
export function boardLooks(sources: LookSources, { setting, pixelSetting, drawnSetting, sights = new SightKeeper(), lens = PERSPECTIVE, smoothModels = (same) => same }: LookChoices): readonly BoardLook[] {
  const { modelUrl } = sources;
  const in3D = (id: string, name: string, dressedAs: Setting3D): BoardLook => ({
    id,
    name,
    picture: lookPicture(`boards/${id}`),
    stage: (canvas) => new BattleStage(new SmoothBoard(engineOf(canvas), sources, { surfaces: (scene) => new TexturedSurfaces(scene, new FlatSurfaces(scene)), ...dressedAs }), smoothModels(modelUrl), sights),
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
      stage: (canvas) => new BattleStage(new PixelBoard(engineOf(canvas), sources, { ...pixelSetting, pixelSize, lens }), modelUrl, sights),
      figureOf: (order) => pixelFigureOf(order, modelUrl),
      propModel: (propId) => modelUrl("props", propId),
    })),
    ...(drawnSetting ? [{ ...in3D(DRAWN_ID, "Drawn", drawnSetting), squares: DRAWN_SQUARES }] : []),
  ];
}
