import { PIXELS_FLAT, PIXELS_IN_PERSPECTIVE } from "../../../src/composition/boardLooks.ts";
import type { PixelDepth } from "../../../src/composition/boardLooks.ts";
import { GAME_LOOKS } from "../../../src/composition/gameLooks.ts";
import type { DrawnLook } from "../../../src/composition/gameLooks.ts";
import type { FigureSet } from "../../../src/composition/trialFigures.ts";
import type { LiquidKind, PropKind } from "../../../src/domain/model/battlefield.ts";
import { FlatSurfaces } from "../../../src/presentation/battle/babylon/flatSurfaces.ts";
import { inSquares } from "../../../src/presentation/battle/babylon/atmosphere/inSquares.ts";
import { drawnForTheViewer } from "../../../src/presentation/battle/babylon/drawnFighters.ts";
import { litForTheViewer } from "../../../src/presentation/battle/babylon/fighterLight.ts";
import type { FighterLightFactory } from "../../../src/presentation/battle/babylon/fighterLight.ts";
import { perspectiveFrom } from "../../../src/presentation/battle/babylon/pixel/pixelLens.ts";
import { TEXTURE_FOLDER } from "../../../src/presentation/battle/babylon/surfaceTextures.ts";
import { TexturedSurfaces } from "../../../src/presentation/battle/babylon/texturedSurfaces.ts";
import type { StageDressFactory } from "../../stage/smoothLook.ts";
import { smoothLook } from "../../stage/smoothLook.ts";
import type { Version, Versions } from "../../stage/versions.ts";
import { pixelLook } from "./pixelLook.ts";

/** Figures lit, and scenery textured, by the same code as in the battle's 3D look. */
const litBy = (fighterLight: FighterLightFactory): StageDressFactory => (scene, camera) => {
  const light = fighterLight(scene, camera);
  const surfaces = new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene));
  return {
    body: (mesh) => light.body(mesh),
    held: (mesh) => light.held(mesh),
    scenery: (mesh, kind) => surfaces.dress(mesh, kind as PropKind),
    surface: (name) => surfaces.liquid(name as LiquidKind),
    dispose: () => light.dispose(),
  };
};

/** Figures as an AI drew them, in squares this many page pixels wide as in the game. */
const drawnIn = (wide: number): StageDressFactory => (scene, camera) => {
  const dress = litBy(drawnForTheViewer)(scene, camera);
  const squares = inSquares(camera, wide);
  return {
    ...dress,
    dispose() {
      squares.dispose();
      dress.dispose();
    },
  };
};

/** The battle's perspective for a camera that comes far closer than over a battlefield, as to a knife in a hand: it sees from this many metres on. */
const CLOSE_UP: PixelDepth = { ...PIXELS_IN_PERSPECTIVE, lens: perspectiveFrom(0.1) };

/** How a look of the game is offered over the editor's 3D views: pixel art under the id the battle has for it, in perspective unless that is turned off, and ordinary 3D as the best there is. */
function versionOf(look: DrawnLook): Version {
  const { id, name: label, figures: shows } = look;
  if (look.manner === "3d") return { id: "full", label: "Full quality", shows, look: smoothLook(litBy(litForTheViewer)) };
  if (look.manner === "drawn") return { id, label, shows, look: smoothLook(drawnIn(look.squares)) };
  const seen = (depth: PixelDepth): Version => ({ id: `${id}${depth.id}`, label, shows, look: pixelLook(look.squares, depth.lens) });
  return { ...seen(CLOSE_UP), flat: seen(PIXELS_FLAT) };
}

const [BEST, ...OTHERS] = GAME_LOOKS;

/** The versions every 3D view of the game's things is looked at in: each of the game's looks, of which a view offers those that its thing has models for. */
export const GAME_VERSIONS: Versions = [versionOf(BEST), ...OTHERS.map(versionOf)];

/** The models that places with nobody in them are drawn from. A look that differs only in its figures would show such a place the same once more. */
const OF_PLACES: readonly FigureSet[] = ["smooth", "pixel"];
/** The versions such a place is looked at in. */
export const PLACE_VERSIONS: Versions = [versionOf(BEST), ...OTHERS.filter(({ figures }) => OF_PLACES.includes(figures)).map(versionOf)];
