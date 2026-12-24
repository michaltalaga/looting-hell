import { PIXEL_SIZES } from "../../../src/composition/boardLooks.ts";
import type { PropKind } from "../../../src/domain/model/battlefield.ts";
import { FlatSurfaces } from "../../../src/presentation/battle/babylon/flatSurfaces.ts";
import { litForTheViewer } from "../../../src/presentation/battle/babylon/fighterLight.ts";
import { TEXTURE_FOLDER } from "../../../src/presentation/battle/babylon/surfaceTextures.ts";
import { TexturedSurfaces } from "../../../src/presentation/battle/babylon/texturedSurfaces.ts";
import type { StageDressFactory } from "../../stage/smoothLook.ts";
import { smoothLook } from "../../stage/smoothLook.ts";
import type { Version } from "../../stage/versions.ts";
import { pixelLook } from "./pixelLook.ts";

/** Figures lit, and scenery textured, by the same code as in the battle's 3D look. */
const asInBattle: StageDressFactory = (scene, camera) => {
  const light = litForTheViewer(scene, camera);
  const surfaces = new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene));
  return {
    body: (mesh) => light.body(mesh),
    held: (mesh) => light.held(mesh),
    scenery: (mesh, kind) => surfaces.dress(mesh, kind as PropKind),
    dispose: () => light.dispose(),
  };
};

/** The versions every 3D view of the game's things is looked at in: the best there is, and the battle's pixel looks, under the names and ids they have there. */
export const GAME_VERSIONS: readonly [Version, ...Version[]] = [
  { id: "full", label: "Full quality", pixelArt: false, look: smoothLook(asInBattle) },
  ...PIXEL_SIZES.map((size): Version => ({ id: `pixel-${size}`, label: `Pixel ${size}`, pixelArt: true, look: pixelLook(size) })),
];
