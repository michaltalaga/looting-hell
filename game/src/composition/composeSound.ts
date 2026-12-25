import { BattleSounds } from "../application/sound/battleSounds";
import { CampSounds } from "../application/sound/campSounds";
import { SoundOptions, volumesOf } from "../application/sound/soundOptions";
import type { SoundPlayer } from "../application/sound/soundPlayer";
import { SILENCE } from "../application/sound/soundPlayer";
import type { SettingStore } from "../domain/ports/settingStore";
import { isAutomated } from "../presentation/sound/automatedBrowser";
import type { TacticsScreen } from "../presentation/battle/tactics/tacticsScreen";
import { clicksHeard, onBackground, onTouch } from "../presentation/sound/pageListeners";
import { SoundTray } from "../presentation/sound/soundTray";
import { splashSounds } from "../presentation/sound/splashSounds";
import { WebAudioPlayer } from "../presentation/sound/webAudioPlayer";
import { LOOTING_HELL_SOUNDS } from "../themes/lootingHell/sounds";
import type { ComposedTactics } from "./composeTactics";

/** A page's sound: what plays it, and what the player sets. */
export interface GameSounds {
  readonly player: SoundPlayer;
  readonly options: SoundOptions;
}

/**
 * The sound's composition root: a page's player, which clicks as the page is used and follows the options. A browser that
 * a program drives, as in tests and previews, gets one that plays and fetches nothing, whoever wrote the program.
 */
export function composeSound(window: Window & typeof globalThis, settings: SettingStore): GameSounds {
  const options = new SoundOptions(settings);
  if (isAutomated(window.navigator) || !("AudioContext" in window)) return { player: SILENCE, options };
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
  return { player, options };
}

export const campSounds = (player: SoundPlayer): CampSounds => new CampSounds(player, LOOTING_HELL_SOUNDS);

/** What a battle's splashes, as it opens and as it ends, are heard by. */
export const battleSplashes = ({ player }: GameSounds) => splashSounds(player, LOOTING_HELL_SOUNDS.music.battle);

/** Shows a battle on its screen, heard from here on, with the sound options in its bar. Returns what silences it, once it is over. */
export function hearBattle(screen: TacticsScreen, tactics: ComposedTactics, { player, options }: GameSounds): () => void {
  const sounds = new BattleSounds(player, LOOTING_HELL_SOUNDS, tactics.heard);
  const tray = new SoundTray(options);
  screen.offerOptions(tray.element);
  screen.connect({ ...tactics, follow: (shown) => sounds.follow(shown) });
  const stop = sounds.start();
  return () => {
    stop();
    tray.dispose();
  };
}
