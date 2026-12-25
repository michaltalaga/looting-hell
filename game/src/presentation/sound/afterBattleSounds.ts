import type { SoundPlayer } from "../../application/sound/soundPlayer";
import type { AfterBattleListener } from "../afterBattle/afterBattleMoments";

/** Seconds from the blow of a death told to its bell. */
const TOLLS_AFTER = 0.15;

/**
 * What is heard on the screen after a battle: a heart while a fate is awaited, which stops dead as the fate befalls; the soul leaving the
 * dead; a blow as a fate is told, with a bell for the dead; what falls into the chest; a new level.
 */
export function afterBattleSounds(player: Pick<SoundPlayer, "play" | "hush" | "prepare">): AfterBattleListener {
  return (moment) => {
    switch (moment.type) {
      case "opened":
        player.prepare(["heartbeat", "soul-leaves", "slam", "bell", "coins", "relic-lands", "level-reached"]);
        break;
      case "heartBeats":
        player.play("heartbeat");
        break;
      case "fateBefalls":
        player.hush("heartbeat");
        if (moment.fate === "dead") player.play("soul-leaves");
        break;
      // Told all at once, many fates are one blow: the player takes a sound asked for again at the same moment as one.
      case "fateRevealed":
        player.hush("heartbeat");
        player.play("slam");
        if (moment.fate === "dead") player.play("bell", { after: TOLLS_AFTER });
        break;
      case "lootLands":
        player.play(moment.isCoin ? "coins" : "relic-lands");
        break;
      case "levelReached":
        player.play("level-reached");
        break;
      case "closed":
        player.hush("heartbeat");
    }
  };
}
