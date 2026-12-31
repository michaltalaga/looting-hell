import type { SoundPlayer } from "../../application/view/soundPlayer";
import type { MeasuringMoment } from "../muster/measuring/measuringMoment";

/** What is heard of The Undertaker as he measures those who go: his stick on the ground, his quill on the page. */
export function measuringSounds(player: Pick<SoundPlayer, "play" | "prepare">): (moment: MeasuringMoment) => void {
  return (moment) => {
    switch (moment) {
      case "comes":
        player.prepare(["stick-set-down", "quill"]);
        break;
      case "stick":
        player.play("stick-set-down");
        break;
      case "quill":
        player.play("quill");
    }
  };
}
