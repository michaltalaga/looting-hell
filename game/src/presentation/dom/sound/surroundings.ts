import type { SoundDefinition, SoundId, Soundscape } from "../../../domain/model/sound";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { fadeTo } from "./fades";
import type { SoundFiles } from "./soundFiles";

const FADE = 2;
const MS = 1000;

export interface SurroundingsParts {
  readonly context: AudioContext;
  readonly output: AudioNode;
  readonly sounds: Readonly<Record<SoundId, SoundDefinition>>;
  readonly files: SoundFiles;
  readonly play: (sound: SoundId) => void;
  readonly random: RandomSource;
  readonly later: (task: () => void, ms: number) => number;
  readonly cancel: (timer: number) => void;
}

interface Bed {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

/** What is heard all the time somewhere: sounds going round, faded in and out as the place changes, and strays now and then. */
export class Surroundings {
  private readonly parts: SurroundingsParts;
  private place: Soundscape | null = null;
  private readonly beds = new Map<SoundId, Bed>();
  private readonly strays = new Map<SoundId, number>();

  constructor(parts: SurroundingsParts) {
    this.parts = parts;
  }

  set(place: Soundscape | null): void {
    this.place = place;
    this.wake();
  }

  /** Brings what is heard to what should be, as when the browser lets the page be heard at last. */
  wake(): void {
    if (this.parts.context.state !== "running") return;
    const wanted = this.place?.beds ?? {};
    for (const [sound, bed] of [...this.beds]) if (!(sound in wanted)) this.end(sound, bed);
    for (const sound of Object.keys(wanted)) this.lay(sound);
    this.scatter();
  }

  /** How loud a sound that goes round should be here now; null where it isn't heard. */
  private loudness(sound: SoundId): number | null {
    const loud = this.place?.beds[sound];
    const definition = this.parts.sounds[sound];
    return loud === undefined || !definition ? null : loud * definition.volume;
  }

  private lay(sound: SoundId): void {
    const { context, sounds, files, output } = this.parts;
    const level = this.loudness(sound);
    const laid = this.beds.get(sound);
    if (laid && level !== null) fadeTo(laid.gain.gain, level, FADE, context.currentTime);
    const address = sounds[sound]?.takes[0];
    if (laid || !address) return;
    files.get(address).then((buffer) => {
      // The place may have changed while the sound was fetched.
      const loud = this.loudness(sound);
      if (loud === null || this.beds.has(sound)) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(output);
      source.start();
      fadeTo(gain.gain, loud, FADE, context.currentTime);
      this.beds.set(sound, { source, gain });
    }).catch((error: unknown) => console.warn(`The sound ${sound} couldn't be played`, error));
  }

  private end(sound: SoundId, { source, gain }: Bed): void {
    const { currentTime } = this.parts.context;
    this.beds.delete(sound);
    fadeTo(gain.gain, 0, FADE, currentTime);
    source.stop(currentTime + FADE);
  }

  /** Lets each stray sound come in its own time; those going on already keep theirs. */
  private scatter(): void {
    const wanted = new Map((this.place?.strays ?? []).map((stray) => [stray.sound, stray.every]));
    for (const [sound, timer] of [...this.strays]) {
      if (wanted.has(sound)) continue;
      this.parts.cancel(timer);
      this.strays.delete(sound);
    }
    for (const [sound, every] of wanted) if (!this.strays.has(sound)) this.wait(sound, every);
  }

  private wait(sound: SoundId, every: { readonly min: number; readonly max: number }): void {
    const { random, later, play } = this.parts;
    const seconds = every.min + (every.max - every.min) * random.next();
    this.strays.set(
      sound,
      later(() => {
        play(sound);
        this.wait(sound, every);
      }, seconds * MS),
    );
  }
}
