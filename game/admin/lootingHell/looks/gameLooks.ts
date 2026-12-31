import type { DrawnLook } from "../../../src/composition/gameLooks.ts";
import { GAME_LOOKS } from "../../../src/composition/gameLooks.ts";
import type { LiquidKind, PropKind } from "../../../src/domain/model/scenery.ts";
import { litForTheViewer } from "../../../src/presentation/battle/babylon/fighterLight.ts";
import { FlatSurfaces } from "../../../src/presentation/battle/babylon/flatSurfaces.ts";
import { perspectiveFrom } from "../../../src/presentation/battle/babylon/pixel/pixelLens.ts";
import { TexturedSurfaces } from "../../../src/presentation/battle/babylon/texturedSurfaces.ts";
import type { StageDressFactory } from "../../stage/smoothLook.ts";
import { smoothLook } from "../../stage/smoothLook.ts";
import type { Version, Versions } from "../../stage/versions.ts";
import { pixelLook } from "./pixelLook.ts";

/** Figures lit, and scenery textured, by the same code as in the battle's 3D look. */
const asInBattle: StageDressFactory = (scene, camera) => {
  const light = litForTheViewer(scene, camera);
  const surfaces = new TexturedSurfaces(scene, new FlatSurfaces(scene));
  return {
    body: (mesh) => light.body(mesh),
    held: (mesh) => light.held(mesh),
    scenery: (mesh, kind) => surfaces.dress(mesh, kind as PropKind),
    surface: (name) => surfaces.liquid(name as LiquidKind),
    dispose: () => light.dispose(),
  };
};

/** The battle's perspective for a camera that comes far closer than over a battlefield, as to a knife in a hand: it sees from this many metres on. */
const CLOSE_UP = perspectiveFrom(0.1);

/** Ordinary 3D, as fine as models come. What has models for this alone, such as those of the grids put away, is still looked at in it. */
export const FULL_QUALITY: Version = { id: "3d", label: "Full quality", shows: "smooth", look: smoothLook(asInBattle) };

/** How a look of the game is offered over the editor's 3D views: pixel art under the id the battle has for it. */
function versionOf(look: DrawnLook): Version {
  const { id, name: label, figures: shows } = look;
  return look.manner === "3d" ? FULL_QUALITY : { id, label, shows, look: pixelLook(look.squares, CLOSE_UP) };
}

const [FIRST, ...OTHERS] = GAME_LOOKS;

/** The versions every 3D view of the game's things is looked at in: each of the game's looks, of which a view offers those that its thing has models for. */
export const GAME_VERSIONS: Versions = [versionOf(FIRST), ...OTHERS.map(versionOf)];
