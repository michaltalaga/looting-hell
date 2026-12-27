import type { SoundPlayer } from "../../application/sound/soundPlayer";
import type { SoundTheme } from "../../domain/model/sound";
import type { RandomSource } from "../../domain/ports/randomSource";
import { rollBetween } from "../../domain/ports/randomSource";
import type { EndingMoment } from "../battle/ending/endingTimeline";
import type { OpeningMoment } from "../battle/opening/openingTimeline";

/** Seconds from the start of an ending's title until it has slammed down (`battleSplash.css`). */
const TITLE_SLAMS = 0.42;

export type SplashListener = (moment: OpeningMoment | EndingMoment) => void;

/**
 * What is heard as battles open, as fights begin in them and as they end, their music with it: one of the theme's openings,
 * the battle's music once the band comes in, quiet as the last fighter falls, then the slam of the title and the music of whoever won. Asked for
 * anew for each battle, as the openings take turns, beginning with any of them.
 */
export function splashSounds(player: SoundPlayer, { openings, music }: Pick<SoundTheme, "openings" | "music">, random: RandomSource): () => SplashListener {
  let turn = rollBetween(random, 0, openings.length - 1);
  return () => {
    const opening = openings[turn++ % openings.length];
    const heard = opening ? [opening.battle, opening.fight] : [];
    player.prepare([...heard, "slam"]);
    return ({ type }) => {
      switch (type) {
        case "battleOpens":
          if (opening) player.play(opening.battle);
          break;
        case "bandComesIn":
          player.music(music.battle);
          break;
        case "openingSkipped":
          if (opening) player.hush(opening.battle);
          player.music(music.battle);
          break;
        case "fightBegins":
          if (opening) player.play(opening.fight);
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
  };
}
