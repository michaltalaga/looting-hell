import type { Unsubscribe } from "../../domain/ports/eventBus";

/** What the player sets, each volume from 0 to 100. Music and effects are parts of the master volume. */
export interface SoundLevels {
  readonly master: number;
  readonly music: number;
  readonly effects: number;
  /** Whether the game falls silent while the player looks at something else. */
  readonly quietInBackground: boolean;
}

/** One of the sliders. */
export type VolumeId = "master" | "music" | "effects";

export const LOUDEST = 100;

/** How loud the game is, and the way to change it, of which whoever listens is told. */
export interface SoundSetting {
  readonly levels: SoundLevels;
  change(changed: Partial<SoundLevels>): void;
  listen(listener: (levels: SoundLevels) => void): Unsubscribe;
}
