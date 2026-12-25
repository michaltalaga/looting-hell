import { BattleSounds } from "../application/sound/battleSounds";
import { CampSounds } from "../application/sound/campSounds";
import type { SoundOptions } from "../application/sound/soundOptions";
import { volumesOf } from "../application/sound/soundOptions";
import type { SoundPlayer } from "../application/sound/soundPlayer";
import { SILENCE } from "../application/sound/soundPlayer";
import { isAutomated } from "../presentation/sound/automatedBrowser";
import type { TacticsScreen } from "../presentation/battle/tactics/tacticsScreen";
import { clicksHeard, onBackground, onTouch } from "../presentation/sound/pageListeners";
import { splashSounds } from "../presentation/sound/splashSounds";
import { WebAudioPlayer } from "../presentation/sound/webAudioPlayer";
import { LOOTING_HELL_SOUNDS } from "../themes/lootingHell/sounds";
import type { ComposedTactics } from "./composeTactics";

/**
 * The sound's composition root: a page's player, which clicks as the page is used and follows the options. A browser that
 * a program drives, as in tests and previews, gets one that plays and fetches nothing, whoever wrote the program.
 */
export function composeSound(window: Window & typeof globalThis, options: SoundOptions): SoundPlayer {
  if (isAutomated(window.navigator) || !("AudioContext" in window)) return SILENCE;
  const player = new WebAudioPlayer({
    context: new window.AudioContext(),
    sounds: LOOTING_HELL_SOUNDS.sounds,
    fetchSound: (address) => window.fetch(address, { priority: "low" }).then((response) => response.arrayBuffer()),
    makeElement: (address) => new window.Audio(address),
    // Which take is heard changes nothing in the game, so it needs no dice of the game's.
    random: { next: () => Math.random() },
    later: (task, ms) => window.setTimeout(task, ms),
    cancel: (timer) => window.clearTimeout(timer),
  });
  let inBackground = false;
  const setVolumes = () => player.setVolumes(volumesOf(options.levels, inBackground));
  options.listen(setVolumes);
  onBackground(window, (now) => {
    inBackground = now;
    setVolumes();
  });
  onTouch(window.document, () => player.wake());
  clicksHeard(window.document, player);
  return player;
}

export const campSounds = (player: SoundPlayer): CampSounds => new CampSounds(player, LOOTING_HELL_SOUNDS);

/** What a battle's splashes, as it opens and as it ends, are heard by. */
export const battleSplashes = (player: SoundPlayer) => splashSounds(player, LOOTING_HELL_SOUNDS.music.battle);

/** Shows a battle on its screen, heard from here on. Returns what silences it, once it is over. */
export function hearBattle(screen: TacticsScreen, tactics: ComposedTactics, player: SoundPlayer): () => void {
  const sounds = new BattleSounds(player, LOOTING_HELL_SOUNDS, tactics.heard);
  screen.connect({ ...tactics, follow: (shown) => sounds.follow(shown) });
  return sounds.start();
}
