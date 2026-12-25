import type { SoundPlayer } from "../../application/sound/soundPlayer";
import type { AfterBattleListener } from "../afterBattle/afterBattleMoments";

/** When the heart beats while a fate is awaited, as parts of the wait: faster and faster. */
const HEARTBEATS = [0, 0.3, 0.55, 0.75, 0.9];
/** Seconds from the blow of a death told to its bell. */
const TOLLS_AFTER = 0.15;

/** What is heard on the screen after a battle: a heart beating while a fate is awaited, a blow as it is told, and a bell for the dead. */
export function afterBattleSounds(player: Pick<SoundPlayer, "play" | "hush" | "prepare">): AfterBattleListener {
  return (moment) => {
    switch (moment.type) {
      case "opened":
        player.prepare(["heartbeat", "fate-told", "bell"]);
        break;
      case "fateAwaited":
        for (const part of HEARTBEATS) player.play("heartbeat", { after: part * moment.seconds });
        break;
      // Told all at once, many fates are one blow: the player takes a sound asked for again at the same moment as one.
      case "fateRevealed":
        player.hush("heartbeat");
        player.play("fate-told");
        if (moment.fate === "dead") player.play("bell", { after: TOLLS_AFTER });
        break;
      case "closed":
        player.hush("heartbeat");
    }
  };
}
