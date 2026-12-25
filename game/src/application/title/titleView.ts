import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { TitleCue, TitleInput, TitleStage } from "./titleFlow";

/** What a menu entry does. */
export type TitleEntryId = "campaign" | "options" | "account" | "style";

export interface TitleEntryModel {
  readonly id: TitleEntryId;
  readonly label: string;
  /** A current setting shown beside the label, such as the title screen's name. */
  readonly value: string | null;
}

export interface TitleViewModel {
  /** Which title screen to draw. */
  readonly styleId: string;
  readonly stage: TitleStage;
  readonly selected: number;
  readonly entries: readonly TitleEntryModel[];
  /** Which release of the game this is, as the player reads it. */
  readonly release: string;
}

/** The game's options, opened over the screen the player is on. */
export interface OptionsView {
  open(): void;
}

/** The presentation interface for the game's title screen. */
export interface TitleView {
  render(model: TitleViewModel): void;
  /** Plays what just happened, such as a choice's flourish. */
  cue(cue: TitleCue): void;
  onInput(listener: (input: TitleInput) => void): Unsubscribe;
}
