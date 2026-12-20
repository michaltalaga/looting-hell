import { Engine } from "@babylonjs/core";
import { composeTactics } from "./composition/composeTactics";
import type { BattleReadyRoster } from "./domain/contracts/battleReadyRoster";
import type { BattleReport } from "./domain/contracts/battleReport";
import type { RandomSource } from "./domain/ports/randomSource";
import type { SettingStore } from "./domain/ports/settingStore";
import { ART_STYLES, BATTLEFIELD_LOOK_SETTING, startingStyle } from "./presentation/battle/artStyles";
import { NightAtmosphere } from "./presentation/battle/babylon/atmosphere/nightAtmosphere";
import { deathClipsOnly } from "./presentation/battle/babylon/fallShow";
import { FlatSurfaces } from "./presentation/battle/babylon/flatSurfaces";
import { StageStyler } from "./presentation/battle/babylon/stageStyler";
import { TEXTURE_FOLDER } from "./presentation/battle/babylon/surfaceTextures";
import { TexturedSurfaces } from "./presentation/battle/babylon/texturedSurfaces";
import { modelCatalogue } from "./presentation/battle/modelCatalogue";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { TacticsScreen } from "./presentation/battle/tactics/tacticsScreen";

/**
 * The turn-based battle on the hex board, opened over the camp: loaded only when a player leads their
 * roster onto the board, since it brings the 3D engine. Resolves with the battle's report once the
 * player leaves the field.
 */
export async function fightOnBoard(roster: BattleReadyRoster, random: RandomSource, settings: SettingStore): Promise<BattleReport> {
  const files = siteModelFiles((url) => fetch(url));
  const catalogue = await modelCatalogue(files);
  const host = document.body.appendChild(document.createElement("div"));
  const screen = new TacticsScreen(host, (canvas) => new Engine(canvas, true, { stencil: true }, true), (url) => files.read(url), catalogue, {
    surfaces: (scene) => new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene)),
    falls: deathClipsOnly,
    atmosphere: (stage) => new NightAtmosphere(stage, { bloom: true }),
    styling: (scene) => new StageStyler(scene),
  });
  screen.stage.useStyle(startingStyle(ART_STYLES, new URLSearchParams(window.location.search).get("look"), settings.read(BATTLEFIELD_LOOK_SETTING)));
  return new Promise((resolve) => {
    const tactics = composeTactics({
      roster,
      view: screen,
      random,
      finish: (report) => {
        stop();
        screen.dispose();
        host.remove();
        resolve(report);
      },
    });
    screen.connect(tactics);
    const stop = tactics.battle.start();
  });
}
