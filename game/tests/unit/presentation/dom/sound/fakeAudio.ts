import type { SoundDefinition } from "../../../../../src/domain/model/sound";
import type { WebAudioParts } from "../../../../../src/presentation/dom/sound/webAudioPlayer";

// A browser's Web Audio that makes no sound: it keeps what was played, when, and how loud it comes out.

const MS = 1000;

class FakeParam {
  value: number;
  constructor(value: number) {
    this.value = value;
  }
  cancelScheduledValues(): void {}
  setValueAtTime(value: number): void {
    this.value = value;
  }
  /** Gets there at once: a fade's end is what matters here. */
  linearRampToValueAtTime(value: number): void {
    this.value = value;
  }
}

class FakeNode {
  to: FakeNode | null = null;
  readonly gain = new FakeParam(1);
  connect(node: FakeNode): FakeNode {
    this.to = node;
    return node;
  }
  disconnect(): void {
    this.to = null;
  }
}

/** Something that plays: a sound's buffer, or a piece of music as it comes in. */
export class FakeSource extends FakeNode {
  readonly playbackRate = new FakeParam(1);
  readonly address: () => string;
  buffer: { readonly address: string } | null = null;
  loop = false;
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  private ended: () => void = () => {};

  constructor(address?: string) {
    super();
    this.address = () => address ?? this.buffer?.address ?? "";
  }
  addEventListener(_type: "ended", listener: () => void): void {
    this.ended = listener;
  }
  start(at = 0): void {
    this.startedAt = at;
  }
  stop(at = 0): void {
    this.stoppedAt = at;
  }
  end(): void {
    this.ended();
  }
}

/** A page's sound with the time, the network and the browser's leave to be heard in the test's hands. */
export class FakeAudio {
  readonly sources: FakeSource[] = [];
  readonly elements: { readonly address: string; paused: boolean; plays: boolean; readonly end: () => void }[] = [];
  readonly fetched: string[] = [];
  readonly missing = new Set<string>();
  /** Holds every fetch back until it is let go. */
  slow: Promise<void> = Promise.resolve();
  private readonly speakers = new FakeNode();
  private readonly timers = new Map<number, { readonly task: () => void; readonly due: number }>();
  private readonly listeners = new Set<() => void>();
  private lastTimer = 0;
  state: "suspended" | "running" = "running";
  now = 0;
  /** What every roll comes to, from 0 to 1. */
  roll = 0;

  parts(sounds: Readonly<Record<string, SoundDefinition>>): WebAudioParts {
    return {
      context: this.context(),
      sounds,
      fetchSound: async (address) => {
        this.fetched.push(address);
        await this.slow;
        if (this.missing.has(address)) throw new Error("not found");
        return { address } as unknown as ArrayBuffer;
      },
      makeElement: (address) => this.element(address),
      random: { next: () => this.roll },
      later: (task, ms) => {
        this.timers.set(++this.lastTimer, { task, due: this.now + ms / MS });
        return this.lastTimer;
      },
      cancel: (timer) => void this.timers.delete(timer),
    };
  }

  /** The browser lets the page be heard. */
  allow(): void {
    this.state = "running";
    for (const listener of this.listeners) listener();
  }

  /** Lets what was fetched come in, then so many seconds pass, with whatever is due in them. */
  async pass(seconds: number): Promise<void> {
    const until = this.now + seconds;
    await settle();
    for (;;) {
      const next = [...this.timers].filter(([, { due }]) => due <= until).sort(([, a], [, b]) => a.due - b.due)[0];
      if (!next) break;
      const [timer, { task, due }] = next;
      this.timers.delete(timer);
      this.now = Math.max(this.now, due);
      task();
      await settle();
    }
    this.now = until;
    await settle();
  }

  /** The files heard now or to come, with how loud each comes out of the loudspeakers. */
  heard(): readonly { readonly file: string; readonly loud: number }[] {
    return this.sources.filter(({ startedAt, stoppedAt }) => startedAt !== null && stoppedAt === null).map((source) => ({ file: source.address(), loud: this.loudnessOf(source) }));
  }

  private loudnessOf(source: FakeNode): number {
    let loud = 1;
    let node: FakeNode | null = source;
    while (node && node !== this.speakers) {
      if (node !== source) loud *= node.gain.value;
      node = node.to;
    }
    return node ? loud : 0;
  }

  private context(): AudioContext {
    const source = (address?: string) => {
      const made = new FakeSource(address);
      this.sources.push(made);
      return made;
    };
    const context = {
      destination: this.speakers,
      resume: () => {
        this.allow();
        return Promise.resolve();
      },
      addEventListener: (_type: string, listener: () => void) => this.listeners.add(listener),
      createGain: () => new FakeNode(),
      createBufferSource: () => source(),
      createMediaElementSource: (element: { readonly address: string }) => {
        const made = source(element.address);
        made.start();
        return made;
      },
      decodeAudioData: (bytes: unknown) => Promise.resolve(bytes),
    };
    return Object.defineProperties(context, { state: { get: () => this.state }, currentTime: { get: () => this.now } }) as unknown as AudioContext;
  }

  private element(address: string): HTMLAudioElement {
    let over: () => void = () => {};
    const made = {
      address,
      paused: true,
      plays: !this.missing.has(address),
      end: () => over(),
      addEventListener: (_type: string, listener: () => void) => void (over = listener),
      play: () => {
        made.paused = false;
        return made.plays ? Promise.resolve() : Promise.reject(new Error("not found"));
      },
      pause: () => void (made.paused = true),
    };
    this.elements.push(made);
    return made as unknown as HTMLAudioElement;
  }
}

/** Lets promises already settled run what waits on them. */
export const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
