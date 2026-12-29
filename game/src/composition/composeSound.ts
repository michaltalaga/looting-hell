import { BattleSounds } from "../application/sound/battleSounds";
import { CampSounds } from "../application/sound/campSounds";
import type { SoundOptions } from "../application/sound/soundOptions";
import { volumesOf } from "../application/sound/soundOptions";
import type { SoundPlayer } from "../application/view/soundPlayer";
import { SILENCE } from "../application/view/soundPlayer";
import type { TacticsScreen } from "../presentation/battle/tactics/tacticsScreen";
import { isAutomated } from "../presentation/dom/automatedBrowser";
import { clicksHeard, onBackground, onTouch } from "../presentation/dom/sound/pageListeners";
import { WebAudioPlayer } from "../presentation/dom/sound/webAudioPlayer";
import { splashSounds } from "../presentation/sound/splashSounds";
import type { ComposedTactics } from "./composeTactics";
import { SHOW_DICE } from "./showDice";
import { SOUNDS } from "./theme";

/**
 * The sound's composition root: a page's player, which clicks as the page is used and follows the options. A browser that
 * a program drives, as in tests and previews, gets one that plays and fetches nothing, whoever wrote the program.
 */
export function composeSound(window: Window & typeof globalThis, options: SoundOptions): SoundPlayer {
  if (isAutomated(window.navigator) || !("AudioContext" in window)) return SILENCE;
  const player = new WebAudioPlayer({
    context: new window.AudioContext(),
    sounds: SOUNDS.sounds,
    fetchSound: (address) => window.fetch(address, { priority: "low" }).then((response) => response.arrayBuffer()),
    makeElement: (address) => new window.Audio(address),
    random: SHOW_DICE,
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

export const campSounds = (player: SoundPlayer): CampSounds => new CampSounds(player, SOUNDS);

/** Gives each battle, as it is asked for, what its splashes are heard by, as it opens and as it ends. */
export const battleSplashes = (player: SoundPlayer) => splashSounds(player, SOUNDS, SHOW_DICE);

/** Shows a battle on its screen, heard from here on, or from when it `opens`. Returns what silences it, once it is over. */
export function hearBattle(screen: TacticsScreen, tactics: ComposedTactics, player: SoundPlayer, opens?: Promise<void>): () => void {
  const sounds = new BattleSounds(player, SOUNDS, tactics.heard);
  screen.connect({ ...tactics.shown, follow: () => sounds.follow(tactics.heard.battle.shown) });
  if (!opens) return sounds.start();
  let isOver = false;
  let silence = () => {};
  void opens.then(() => {
    if (!isOver) silence = sounds.start();
  });
  return () => {
    isOver = true;
    silence();
  };
}
