import type { SoundId, Soundscape } from "../../domain/model/sound";

export interface SoundTiming {
  /** Seconds from now until it is heard. */
  readonly after?: number;
}

/** How loud each kind of sound comes out, from 0 (silent) to 1 (as made). */
export interface Volumes {
  readonly music: number;
  readonly effects: number;
}

/**
 * The presentation interface for everything heard. The game says what sounds and when; a provider plays it, or, as in
 * tests, plays nothing. A sound that can't be heard at its moment is dropped, never kept for later.
 */
export interface SoundPlayer {
  play(sound: SoundId, timing?: SoundTiming): void;
  /** Lets a sound that is still going die away at once. */
  hush(sound: SoundId): void;
  /** The music from now on: these pieces in turn, round and round, or only once. None is silence. */
  music(pieces: readonly SoundId[], times?: "round" | "once"): void;
  /** What is heard all the time from now on; null is nothing. */
  surround(place: Soundscape | null): void;
  /** Fetches sounds ahead that will soon be needed. */
  prepare(sounds: readonly SoundId[]): void;
  setVolumes(volumes: Volumes): void;
}

/** Plays nothing, and fetches nothing: for tests, and wherever nobody listens. */
export const SILENCE: SoundPlayer = {
  play: () => undefined,
  hush: () => undefined,
  music: () => undefined,
  surround: () => undefined,
  prepare: () => undefined,
  setVolumes: () => undefined,
};
