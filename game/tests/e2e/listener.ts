import type { Page } from "@playwright/test";

// What the sound tests listen with. The browser itself is mute (playwright.config.ts): they read what the game sends to its loudspeakers.

interface Ears {
  /** How many sound engines the page has started. */
  engines: number;
  /** What each of them sends to the loudspeakers. */
  readonly heard: AnalyserNode[];
}
declare global {
  interface Window {
    ears: Ears;
  }
}

/** A browser that says it is a person's, not one a program drives: the game is silent to any other. For `test.use`. */
export const PERSONS_BROWSER = { userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36" };

/** Runs in the page: counts the sound engines it starts, and hears whatever they send to the loudspeakers. */
function growEars(asPerson: boolean): void {
  if (asPerson) Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
  const ears: Ears = { engines: 0, heard: [] };
  window.ears = ears;
  window.AudioContext = new Proxy(window.AudioContext, {
    construct(engine, options) {
      ears.engines += 1;
      return Reflect.construct(engine, options) as AudioContext;
    },
  });
  const prototype = AudioNode.prototype as { connect: (to: AudioNode, ...ends: number[]) => unknown };
  prototype.connect = new Proxy(prototype.connect, {
    apply(connect, from: AudioNode, [to, ...ends]: [AudioNode, ...number[]]) {
      if (!(to instanceof AudioDestinationNode)) return Reflect.apply(connect, from, [to, ...ends]);
      const ear = from.context.createAnalyser();
      ears.heard.push(ear);
      Reflect.apply(connect, from, [ear]);
      return Reflect.apply(connect, ear, [to]);
    },
  });
}

/** Below this nothing is heard: what is left of a sound faded out. */
export const UNHEARD = 0.0001;

export interface Listener {
  /** The sounds fetched so far, by their file's name without its hash, such as `click-1`. */
  readonly files: ReadonlySet<string>;
  /** How many sound engines the page has started. */
  engines(): Promise<number>;
  /** The loudest moment heard right now, from 0 (silence) to 1. */
  loudness(): Promise<number>;
}

/** Listens to a page's sound, in a browser that passes for a person's when told so. */
export async function listenTo(page: Page, { asPerson }: { readonly asPerson: boolean }): Promise<Listener> {
  await page.addInitScript(growEars, asPerson);
  const files = new Set<string>();
  page.on("request", (request) => {
    const name = /\/([^/]+?)-[\w-]{8}\.ogg$/.exec(new URL(request.url()).pathname)?.[1];
    if (name) files.add(name);
  });
  return {
    files,
    engines: () => page.evaluate(() => window.ears.engines),
    loudness: () =>
      page.evaluate(() =>
        Math.max(
          0,
          ...window.ears.heard.map((ear) => {
            const wave = new Float32Array(ear.fftSize);
            ear.getFloatTimeDomainData(wave);
            return wave.reduce((most, now) => Math.max(most, Math.abs(now)), 0);
          }),
        )
      ),
  };
}
