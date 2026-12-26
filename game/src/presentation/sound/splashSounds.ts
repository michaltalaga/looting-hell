import type { SoundPlayer } from "../../application/sound/soundPlayer";
import type { SoundId } from "../../domain/model/sound";
import type { EndingMoment } from "../battle/ending/endingTimeline";
import type { OpeningMoment } from "../battle/opening/openingTimeline";

/** Seconds from the start of an ending's title until it has slammed down (`battleSplash.css`). */
const TITLE_SLAMS = 0.42;
const OPENING = ["opening-battle", "opening-deployment"] as const;

/**
 * What is heard as a battle opens and ends, its music with it: its edict is nailed up, the battle's music from the
 * deployment on, quiet as the last fighter falls, then the slam of the title and the music of whoever won.
 */
export function splashSounds(player: SoundPlayer, battleMusic: readonly SoundId[]): (moment: OpeningMoment | EndingMoment) => void {
  player.prepare([...OPENING, "slam"]);
  return ({ type }) => {
    switch (type) {
      case "battleBegins":
        player.play("opening-battle");
        break;
      case "deploymentBegins":
        player.play("opening-deployment");
        player.music(battleMusic);
        break;
      case "openingSkipped":
        for (const sound of OPENING) player.hush(sound);
        player.music(battleMusic);
        break;
      case "lastFall":
      case "leavingField":
        player.music([]);
        break;
      case "victory":
      case "defeat":
        player.play("slam", { after: TITLE_SLAMS });
        player.music([`music-${type}`], "once");
    }
  };
}
