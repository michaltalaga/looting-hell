import type { SoundPlayer } from "../../application/view/soundPlayer";
import type { CampListener } from "../camp/campMoments";

/** What is heard of all that a band brings home: it is thrown down before whoever buys it, and what is paid gets into somebody's hand. */
export function lootSounds(player: Pick<SoundPlayer, "play" | "prepare">): CampListener {
  return (moment) => {
    switch (moment.type) {
      case "lootBrought":
        player.prepare(["coins", "relic-lands", "timber-lands", "stamp"]);
        break;
      case "lootThrownDown":
        player.play(moment.isLarge ? "timber-lands" : "relic-lands");
        break;
      case "declarationStamped":
        player.play("stamp");
        break;
      case "lootPaid":
        player.play(moment.isCoin ? "coins" : "relic-lands");
    }
  };
}
