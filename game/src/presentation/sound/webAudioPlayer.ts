import type { SoundPlayer, SoundTiming, Volumes } from "../../application/sound/soundPlayer";
import type { SoundDefinition, SoundId, SoundKind, Soundscape } from "../../domain/model/sound";
import type { RandomSource } from "../../domain/ports/randomSource";
import { rollBetween } from "../../domain/ports/randomSource";
import { fadeTo } from "./fades";
import { MusicDeck } from "./musicDeck";
import type { MusicDeckParts } from "./musicDeck";
import { SoundFiles } from "./soundFiles";
import type { FetchSound } from "./soundFiles";
import { Surroundings } from "./surroundings";

/** Seconds within which the same sound asked for again is the same one still: ten fighters set down at once are one thud. */
const SAME_MOMENT = 0.06;
/** A sound that comes in later than this, in seconds, as its file was still being fetched, isn't played: it would belong to nothing seen. */
const TOO_LATE = 0.3;
const HUSH = 0.4;
/** Seconds a volume takes to follow its slider, so that it doesn't crackle. */
const SLIDE = 0.1;
/** The kinds of sound that come over and over, each time a little higher or lower. */
const VARIED: ReadonlySet<SoundKind> = new Set(["steps", "blows"]);
const VARIES_BY = 0.06;

export interface WebAudioParts extends Pick<MusicDeckParts, "context" | "makeElement" | "random" | "later" | "cancel"> {
  readonly sounds: Readonly<Record<SoundId, SoundDefinition>>;
  readonly fetchSound: FetchSound;
}

interface Going {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

/**
 * Plays the game's sounds with the browser's Web Audio. Browsers keep a page silent until the player first clicks or
 * presses a key in it: until then sounds are dropped, and the music and surroundings wait and begin as soon as they may.
 */
export class WebAudioPlayer implements SoundPlayer {
  private readonly context: AudioContext;
  private readonly sounds: WebAudioParts["sounds"];
  private readonly random: RandomSource;
  private readonly files: SoundFiles;
  private readonly musicVolume: GainNode;
  private readonly effectsVolume: GainNode;
  private readonly deck: MusicDeck;
  private readonly surroundings: Surroundings;
  private readonly lastTakes = new Map<SoundId, string>();
  private readonly dueAt = new Map<SoundId, number>();
  private readonly going = new Map<SoundId, Set<Going>>();

  constructor({ context, sounds, fetchSound, makeElement, random, later, cancel }: WebAudioParts) {
    this.context = context;
    this.sounds = sounds;
    this.random = random;
    this.files = new SoundFiles(context, fetchSound);
    this.musicVolume = this.volumeNode();
    this.effectsVolume = this.volumeNode();
    const shared = { context, sounds, random, later, cancel };
    this.deck = new MusicDeck({ ...shared, output: this.musicVolume, makeElement });
    this.surroundings = new Surroundings({ ...shared, output: this.effectsVolume, files: this.files, play: (sound) => this.play(sound) });
    context.addEventListener("statechange", () => {
      this.deck.wake();
      this.surroundings.wake();
    });
  }

  /** Asks the browser to let the page be heard: it does once the player has clicked or pressed a key. */
  wake(): void {
    if (this.context.state !== "running") this.context.resume().catch(() => undefined);
  }

  play(sound: SoundId, { after = 0 }: SoundTiming = {}): void {
    const definition = this.sounds[sound];
    if (!definition || this.context.state !== "running") return;
    const due = this.context.currentTime + after;
    if (Math.abs(due - (this.dueAt.get(sound) ?? -Infinity)) < SAME_MOMENT) return;
    const take = this.takeOf(sound, definition);
    if (take === null) return;
    this.dueAt.set(sound, due);
    this.files.get(take).then((buffer) => {
      if (this.context.currentTime - due <= TOO_LATE) this.begin(sound, definition, buffer, Math.max(due, this.context.currentTime));
    }).catch((error: unknown) => console.warn(`The sound ${sound} couldn't be played`, error));
  }

  hush(sound: SoundId): void {
    const { currentTime } = this.context;
    for (const { source, gain } of this.going.get(sound) ?? []) {
      fadeTo(gain.gain, 0, HUSH, currentTime);
      source.stop(currentTime + HUSH);
    }
  }

  music(pieces: readonly SoundId[], times: "round" | "once" = "round"): void {
    this.deck.play(pieces, times);
  }

  surround(place: Soundscape | null): void {
    this.surroundings.set(place);
  }

  prepare(sounds: readonly SoundId[]): void {
    for (const take of sounds.flatMap((sound) => this.sounds[sound]?.takes ?? [])) this.files.get(take).catch(() => undefined);
  }

  setVolumes({ music, effects }: Volumes): void {
    fadeTo(this.musicVolume.gain, music, SLIDE, this.context.currentTime);
    fadeTo(this.effectsVolume.gain, effects, SLIDE, this.context.currentTime);
  }

  private volumeNode(): GainNode {
    const node = this.context.createGain();
    node.connect(this.context.destination);
    return node;
  }

  /** Any of the sound's takes but the one heard last. */
  private takeOf(sound: SoundId, { takes }: SoundDefinition): string | null {
    const others = takes.length > 1 ? takes.filter((take) => take !== this.lastTakes.get(sound)) : takes;
    const take = others[rollBetween(this.random, 0, others.length - 1)];
    if (take === undefined) return null;
    this.lastTakes.set(sound, take);
    return take;
  }

  private begin(sound: SoundId, { kind, volume }: SoundDefinition, buffer: AudioBuffer, at: number): void {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    if (VARIED.has(kind)) source.playbackRate.value = 1 + VARIES_BY * (this.random.next() * 2 - 1);
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(this.effectsVolume);
    const going = { source, gain };
    const sameSound = this.going.get(sound) ?? new Set();
    this.going.set(sound, sameSound.add(going));
    source.addEventListener("ended", () => sameSound.delete(going));
    source.start(at);
  }
}
