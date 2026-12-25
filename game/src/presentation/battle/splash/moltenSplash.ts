import type { RandomSource } from "../../../domain/ports/randomSource";
import { el } from "../../dom/elements";
import type { FrameClock } from "../../title/particleField";
import { ParticleField } from "../../title/particleField";
import type { Ember } from "../../title/styles/embers";
import { eruption, risingEmbers } from "../../title/styles/embers";
import { centreOf, replay, TITLE_ART } from "../../title/styles/kit";
import "../../title/styles/moltenMotion.css";
import "./moltenSplash.css";

/** How long a title takes to slam down, in milliseconds: the flash, the shake and the thrown embers come as it lands (`moltenSplash.css`). */
const SLAM_LANDS_MS = 420;
const IMPACT_EMBERS = 90;
const IMPACT_POWER = 520;

/** What a splash needs from its surroundings, so tests can stand in for them. */
export interface SplashEnvironment {
  /** For the embers alone, never the battle's own dice. */
  readonly random: RandomSource;
  readonly frames: FrameClock;
  /** The player asked for less motion. */
  readonly still: boolean;
}

/** A title's lettering: a picture in molten gold, and the words it says. */
export interface Lettering {
  readonly file: string;
  readonly words: string;
  readonly width: number;
  readonly height: number;
}

export interface SplashParts {
  readonly testId: string;
  /** Its titles, of which one shows at a time. */
  readonly titles: readonly HTMLElement[];
  /** The share of the embers that are gold coins falling. */
  readonly coinShare?: number;
}

/**
 * Titles in the game's molten gold over a battle, among embers and in a frame of smoke and fire: each slams down, then
 * goes up out of the field's way. It covers the whole screen, so a click anywhere is a click on it.
 */
export class MoltenSplash {
  readonly element: HTMLElement;
  private readonly env: SplashEnvironment;
  private readonly titles: readonly HTMLElement[];
  private readonly flash: HTMLElement;
  private readonly embers: ParticleField<Ember>;
  private landing: ReturnType<typeof setTimeout> | null = null;

  constructor(env: SplashEnvironment, { testId, titles, coinShare = 0 }: SplashParts, clicked: () => void) {
    this.env = env;
    this.titles = titles;
    this.flash = el("div", { className: "splash-flash" });
    const canvas = el("canvas", { className: "splash-embers" });
    this.element = el(
      "div",
      { className: "battle-splash", attrs: { "data-testid": testId }, onClick: clicked },
      el("div", { className: "splash-glow" }),
      canvas,
      this.flash,
      ...titles,
      el("p", { className: "splash-skip" }, "Click to skip"),
    );
    this.embers = new ParticleField(canvas, risingEmbers(env.random, document.defaultView, coinShare), env.frames, env.still);
  }

  /** Has this title slam down in place of the one before; null for none. */
  turnTo(title: HTMLElement | null): void {
    this.forgetLanding();
    for (const one of this.titles) one.classList.toggle("shown", one === title);
    if (title) this.landing = setTimeout(() => this.land(title), SLAM_LANDS_MS);
  }

  dispose(): void {
    this.forgetLanding();
    this.embers.stop();
    this.element.remove();
  }

  /** The screen flashes and shakes, and embers fly from under the title. */
  private land(title: HTMLElement): void {
    if (this.env.still) return;
    replay(title, "landed");
    replay(this.flash, "landed");
    this.embers.burst(eruption(this.env.random, centreOf(title), IMPACT_EMBERS, IMPACT_POWER));
  }

  private forgetLanding(): void {
    if (this.landing !== null) clearTimeout(this.landing);
    this.landing = null;
  }
}

/** A title of a splash, from top to bottom. */
export function splashTitle(name: string, ...parts: readonly HTMLElement[]): HTMLElement {
  return el("div", { className: "splash-title", attrs: { "data-title": name } }, ...parts);
}

/** The lettering is asked for at once, so that it is there when its title's turn comes. */
export function lettering({ file, words, width, height }: Lettering): HTMLElement {
  return el("img", { className: "splash-lettering", attrs: { src: `${TITLE_ART}${file}`, alt: words, width: String(width), height: String(height), draggable: "false" } });
}

export function splashLine(words: string): HTMLElement {
  return el("p", { className: "splash-line" }, words);
}
