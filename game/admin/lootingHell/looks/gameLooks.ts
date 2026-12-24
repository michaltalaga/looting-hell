import { PIXELS_FLAT, PIXELS_IN_PERSPECTIVE } from "../../../src/composition/boardLooks.ts";
import { PIXEL_SIZES } from "../../../src/composition/pixelSizes.ts";
import type { PixelDepth } from "../../../src/composition/boardLooks.ts";
import type { LiquidKind, PropKind } from "../../../src/domain/model/battlefield.ts";
import { FlatSurfaces } from "../../../src/presentation/battle/babylon/flatSurfaces.ts";
import { litForTheViewer } from "../../../src/presentation/battle/babylon/fighterLight.ts";
import { perspectiveFrom } from "../../../src/presentation/battle/babylon/pixel/pixelLens.ts";
import { TEXTURE_FOLDER } from "../../../src/presentation/battle/babylon/surfaceTextures.ts";
import { TexturedSurfaces } from "../../../src/presentation/battle/babylon/texturedSurfaces.ts";
import type { StageDressFactory } from "../../stage/smoothLook.ts";
import { smoothLook } from "../../stage/smoothLook.ts";
import type { Version, Versions } from "../../stage/versions.ts";
import { pixelLook } from "./pixelLook.ts";

/** Figures lit, and scenery textured, by the same code as in the battle's 3D look. */
const asInBattle: StageDressFactory = (scene, camera) => {
  const light = litForTheViewer(scene, camera);
  const surfaces = new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene));
  return {
    body: (mesh) => light.body(mesh),
    held: (mesh) => light.held(mesh),
    scenery: (mesh, kind) => surfaces.dress(mesh, kind as PropKind),
    surface: (name) => surfaces.liquid(name as LiquidKind),
    dispose: () => light.dispose(),
  };
};

/** The battle's perspective for a camera that comes far closer than over a battlefield, as to a knife in a hand: it sees from this many metres on. */
const CLOSE_UP: PixelDepth = { ...PIXELS_IN_PERSPECTIVE, lens: perspectiveFrom(0.1) };

/** One of the battle's pixel looks, under the id it has there. */
const inPixels = (size: number, { id, lens }: PixelDepth): Version => ({ id: `pixel-${size}${id}`, label: `Pixel ${size}`, pixelArt: true, look: pixelLook(size, lens) });

/** The versions every 3D view of the game's things is looked at in: the best there is, and the battle's pixel looks, in perspective unless that is turned off. */
export const GAME_VERSIONS: Versions = [
  { id: "full", label: "Full quality", pixelArt: false, look: smoothLook(asInBattle) },
  ...PIXEL_SIZES.map((size): Version => ({ ...inPixels(size, CLOSE_UP), flat: inPixels(size, PIXELS_FLAT) })),
];
