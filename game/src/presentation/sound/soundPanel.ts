import type { SoundSetting, VolumeId } from "../../application/view/soundSetting";
import { LOUDEST } from "../../application/view/soundSetting";
import type { PieceOf } from "../ui/piece";
import { box, checkbox, field, line, live, slider } from "../ui/pieces";
import "./soundPanel.css";

const VOLUMES: readonly { readonly id: VolumeId; readonly name: string }[] = [
  { id: "master", name: "Master volume" },
  { id: "music", name: "Music" },
  { id: "effects", name: "Sound effects" },
];

/** The sound options themselves: a tally for each volume and what happens in the background, wherever they are opened. */
export const soundPanel = (options: SoundSetting): PieceOf<"live"> =>
  live(options.listen.bind(options), () =>
    box(
      { name: "sound-panel" },
      ...VOLUMES.map(({ id, name }) =>
        field(
          { name: `sound-row sound-${id}`, key: id },
          line({ name: "sound-name" }, name),
          slider({ value: options.levels[id], most: LOUDEST, marks: { volume: id }, change: (volume) => options.change({ [id]: volume }) }),
          line({ name: "sound-value" }, String(options.levels[id])),
        )
      ),
      field({ name: "sound-quiet" }, checkbox({ isOn: options.levels.quietInBackground, turn: (quietInBackground) => options.change({ quietInBackground }) }), line({}, "Mute when the game is in the background")),
    ), "sound");
