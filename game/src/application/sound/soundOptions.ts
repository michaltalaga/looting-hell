import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { SettingStore } from "../../domain/ports/settingStore";
import type { Volumes } from "./soundPlayer";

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
const FIRST_LEVELS: SoundLevels = { master: 80, music: 80, effects: 80, quietInBackground: true };
const settingOf = (key: keyof SoundLevels) => `sound-${key}`;

/** The sound options: kept in the browser's settings, the same on every page, and told to whoever listens as they change. */
export class SoundOptions {
  private readonly settings: SettingStore;
  private readonly listeners = new Set<(levels: SoundLevels) => void>();
  private set: SoundLevels;

  constructor(settings: SettingStore) {
    this.settings = settings;
    const quiet = settings.read(settingOf("quietInBackground"));
    this.set = {
      master: this.kept("master"),
      music: this.kept("music"),
      effects: this.kept("effects"),
      quietInBackground: quiet === null ? FIRST_LEVELS.quietInBackground : quiet === String(true),
    };
  }

  get levels(): SoundLevels {
    return this.set;
  }

  change(changed: Partial<SoundLevels>): void {
    this.set = { ...this.set, ...changed };
    for (const [key, value] of Object.entries(changed)) this.settings.write(settingOf(key as keyof SoundLevels), String(value));
    for (const listener of [...this.listeners]) listener(this.set);
  }

  listen(listener: (levels: SoundLevels) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private kept(id: VolumeId): number {
    const kept = this.settings.read(settingOf(id));
    const volume = kept === null ? NaN : Number(kept);
    return volume >= 0 && volume <= LOUDEST ? volume : FIRST_LEVELS[id];
  }
}

/** The ear hears loudness, not power: a slider at half sounds half as loud when it lets through about a quarter of the signal. */
const EAR = 2;

/**
 * How loud music and effects come out: as in most games, each slider is multiplied by the master volume, so music at
 * 50 under a master volume at 50 is heard at 25. In the background nothing is, if the player wants it so.
 */
export function volumesOf(levels: SoundLevels, inBackground: boolean): Volumes {
  const heard = (part: number) => (inBackground && levels.quietInBackground ? 0 : ((levels.master / LOUDEST) * (part / LOUDEST)) ** EAR);
  return { music: heard(levels.music), effects: heard(levels.effects) };
}
