import type { SoundDefinition, SoundId } from "../../../domain/model/sound";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { rollBetween } from "../../../domain/ports/randomSource";
import { fadeTo } from "./fades";
import type { Takes } from "./takes";

const FADE_IN = 1.5;
/** A piece played once, such as a fanfare, starts at once. */
const FADE_IN_ONCE = 0.05;
const FADE_OUT = 1.5;
/** Seconds of quiet between two pieces. */
const BREATH = 4;
const MS = 1000;

export interface MusicDeckParts {
  readonly context: AudioContext;
  /** Where the music goes, whose volume is the player's. */
  readonly output: AudioNode;
  readonly sounds: Readonly<Record<SoundId, SoundDefinition>>;
  /** A piece is played as it comes in, not fetched whole first. */
  readonly makeElement: (address: string) => HTMLAudioElement;
  readonly takes: Takes;
  readonly random: RandomSource;
  readonly later: (task: () => void, ms: number) => number;
  readonly cancel: (timer: number) => void;
}

interface Playing {
  readonly element: HTMLAudioElement;
  readonly gain: GainNode;
}

/** Plays music: one piece at a time out of those wanted, each fading in, a breath of quiet between them. */
export class MusicDeck {
  private readonly parts: MusicDeckParts;
  private pieces: readonly SoundId[] = [];
  private round = true;
  private next = 0;
  private playing: Playing | null = null;
  private timer: number | null = null;

  constructor(parts: MusicDeckParts) {
    this.parts = parts;
  }

  play(pieces: readonly SoundId[], times: "round" | "once"): void {
    const same = pieces.length === this.pieces.length && pieces.every((piece, index) => piece === this.pieces[index]);
    if (same && times === "round" && this.round) return;
    this.stop();
    this.pieces = pieces;
    this.round = times === "round";
    this.next = this.round && pieces.length > 0 ? rollBetween(this.parts.random, 0, pieces.length - 1) : 0;
    this.wake();
  }

  /** Starts what should be playing and isn't, as when the browser lets the page be heard at last. */
  wake(): void {
    if (this.parts.context.state !== "running" || this.playing || this.timer !== null) return;
    this.start();
  }

  private start(): void {
    this.timer = null;
    const { context, output, sounds, takes, makeElement } = this.parts;
    const id = this.pieces[this.next] ?? "";
    const piece = sounds[id];
    const address = piece && takes.next(id, piece);
    if (!piece || !address) return;
    const element = makeElement(address);
    const gain = context.createGain();
    gain.gain.value = 0;
    context.createMediaElementSource(element).connect(gain).connect(output);
    fadeTo(gain.gain, piece.volume, this.round ? FADE_IN : FADE_IN_ONCE, context.currentTime);
    const playing = { element, gain };
    this.playing = playing;
    const over = () => {
      if (this.playing === playing) this.goOn();
    };
    element.addEventListener("ended", over, { once: true });
    element.play().catch(over);
  }

  /** The piece is over, or couldn't be played: the next one follows. */
  private goOn(): void {
    this.playing?.gain.disconnect();
    this.playing = null;
    this.next += 1;
    if (this.next >= this.pieces.length) {
      if (!this.round) return;
      this.next = 0;
    }
    this.timer = this.parts.later(() => this.start(), BREATH * MS);
  }

  private stop(): void {
    const { context, later, cancel } = this.parts;
    if (this.timer !== null) cancel(this.timer);
    this.timer = null;
    const { playing } = this;
    this.playing = null;
    if (!playing) return;
    fadeTo(playing.gain.gain, 0, FADE_OUT, context.currentTime);
    later(() => {
      playing.element.pause();
      playing.gain.disconnect();
    }, FADE_OUT * MS);
  }
}
