import type { PlayerOptions } from "../application/options/playerOptions";
import { AgreedRecorder } from "../application/playRecord/agreedRecorder";
import { RECORDED } from "../application/view/recordingChoice";
import type { PlayFacts, PlayRecorder } from "../domain/ports/playRecorder";
import type { SettingStore } from "../domain/ports/settingStore";
import { onOwnComputer } from "../infrastructure/ownComputer";
import { keepPicturesReadable } from "../infrastructure/recording/readablePictures";
import { isAutomated } from "../presentation/dom/automatedBrowser";
import { askToRecord } from "../presentation/options/recordingQuestion";
import type { Surface } from "../presentation/ui/surface";
import { RECORDING_SETTING } from "./composeOptions";

const NOT_RECORDED_HERE: PlayRecorder = { about: () => undefined, note: () => undefined };

/** Whether anybody plays here whom it would tell something to watch: not a program, nor whoever is making the game. */
export const canBeRecorded = ({ navigator, location }: Pick<Window, "navigator" | "location">): boolean => !isAutomated(navigator) && !onOwnComputer(location);

/**
 * Records how the game is played on this page, for a player who agrees to it in the options, from then on and until they no
 * longer do. To be composed before anything is drawn. `about`: what holds of all that is recorded here.
 */
export function composePlayRecorder(window: Window & typeof globalThis, { recording }: Pick<PlayerOptions, "recording">, about: PlayFacts): PlayRecorder {
  if (!recording) return NOT_RECORDED_HERE;
  if (recording.chosen.id === RECORDED.id) keepPicturesReadable(window.HTMLCanvasElement.prototype);
  const recorder = new AgreedRecorder(recording, () => import("./recordedByPostHog").then(({ recordedByPostHog }) => recordedByPostHog()));
  recorder.about(about);
  return recorder;
}

/** Asks a player who hasn't said yet whether they may be recorded. */
export function askOnceToRecord(settings: SettingStore, { recording }: Pick<PlayerOptions, "recording">, page: Surface): void {
  if (recording && settings.read(RECORDING_SETTING) === null) askToRecord(page, recording);
}
