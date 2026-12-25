import type { SoundDefinition, SoundId } from "../../../src/domain/model/sound.ts";
import type { PanelView, RecordPanel } from "../../editor/schema.ts";
import { SOUNDS } from "./sounds.ts";

/** Listens to a sound: each of its takes, as loud as the game plays it at full volume. */
export function soundPanel(sounds: Readonly<Record<SoundId, SoundDefinition>>, muted: boolean): RecordPanel {
  return { collection: SOUNDS.id, mount: (host, { recordId }: PanelView) => mountTakes(host, sounds[recordId], muted) };
}

function mountTakes(host: HTMLElement, sound: SoundDefinition | undefined, muted: boolean): () => void {
  const document = host.ownerDocument;
  const takes = document.createElement("ol");
  takes.className = "sound-takes";
  const players = (sound?.takes ?? []).map((address, index) => {
    const player = document.createElement("audio");
    player.controls = true;
    player.preload = "metadata";
    player.src = address;
    player.volume = sound?.volume ?? 1;
    player.muted = muted;
    player.setAttribute("aria-label", `Take ${index + 1}`);
    return player;
  });
  // One is heard at a time.
  takes.addEventListener("play", ({ target }) => players.forEach((player) => player !== target && player.pause()), { capture: true });
  takes.append(...players.map((player) => {
    const take = document.createElement("li");
    take.append(player);
    return take;
  }));
  host.append(takes);
  return () => {
    for (const player of players) player.pause();
    takes.remove();
  };
}
