import type { SoundPlayer } from "../../application/view/soundPlayer";
import type { GameSound } from "../../domain/model/sound";
import type { CampListener, Direction, Way } from "../camp/campMoments";

/** What each kind of piece sounds like as it is put up; what is quiet, such as a candle set down, is left out. */
const PUT_UP: Readonly<Partial<Record<Way, GameSound>>> = { rise: "stone-lands", stand: "timber-lands", lower: "timber-lands", knock: "board-driven", hoist: "cloth-drawn", unroll: "cloth-drawn" };
/** And as it falls. */
const FALLS: typeof PUT_UP = { ...PUT_UP, knock: "timber-lands", set: "board-driven" };
const HEARD: Readonly<Record<Direction, typeof PUT_UP>> = { up: PUT_UP, down: FALLS };
/** Seconds until the same is heard again: far more pieces land in a second than anybody could tell apart. */
const APART: Readonly<Partial<Record<GameSound, number>>> = { "stone-lands": 0.35, "timber-lands": 0.24, "board-driven": 0.17, "cloth-drawn": 0.7 };

/** What is heard of the camp as a building goes up or is torn down: its stone, its timber and its cloth as each piece lands, and an anvil once it stands; and as something is picked there, which clicks as a button does. `now`: the time, in seconds. */
export function buildingSounds(player: Pick<SoundPlayer, "play" | "prepare">, now: () => number): CampListener {
  const last = new Map<GameSound, number>();
  return (moment) => {
    switch (moment.type) {
      case "picked":
        player.play("click");
        break;
      case "workBegins":
        player.prepare([...Object.keys(APART), "anvil"]);
        break;
      case "pieceStrikes": {
        const sound = HEARD[moment.direction][moment.way];
        const at = now();
        if (!sound || at - (last.get(sound) ?? -Infinity) < (APART[sound] ?? 0)) return;
        last.set(sound, at);
        player.play(sound);
        break;
      }
      case "buildingRaised":
        player.play("anvil");
    }
  };
}
