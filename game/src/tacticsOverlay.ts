import { Engine } from "@babylonjs/core";
import { composeTactics } from "./composition/composeTactics";
import type { BattleReadyRoster } from "./domain/contracts/battleReadyRoster";
import type { BattleReport } from "./domain/contracts/battleReport";
import type { RandomSource } from "./domain/ports/randomSource";
import type { SettingStore } from "./domain/ports/settingStore";
import { boardLooks, BOARD_LOOK_SETTING, FIRST_BOARD_LOOK } from "./composition/boardLooks";
import { modelCatalogue } from "./presentation/battle/modelCatalogue";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { startingStyle } from "./presentation/battle/stylePicker";
import { TacticsScreen } from "./presentation/battle/tactics/tacticsScreen";

/**
 * The turn-based battle on the hex board, opened over the camp: loaded only when a player leads their
 * roster onto the board, since it brings the 3D engine. Resolves with the battle's report once the
 * player leaves the field.
 */
export async function fightOnBoard(roster: BattleReadyRoster, random: RandomSource, settings: SettingStore): Promise<BattleReport> {
  const files = siteModelFiles((url) => fetch(url));
  const looks = boardLooks({ read: (url) => files.read(url), modelUrl: await modelCatalogue(files), settings });
  const host = document.body.appendChild(document.createElement("div"));
  const look = startingStyle(looks, new URLSearchParams(window.location.search).get("look"), settings.read(BOARD_LOOK_SETTING) ?? FIRST_BOARD_LOOK);
  const screen = new TacticsScreen(host, (canvas) => new Engine(canvas, true, { stencil: true }, true), look);
  screen.offerLooks(looks, (id) => settings.write(BOARD_LOOK_SETTING, id));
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
