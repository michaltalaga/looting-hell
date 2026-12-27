import type { RandomSource } from "../../../domain/ports/randomSource";
import { el } from "../../dom/elements";
import type { FrameClock } from "../../title/particleField";
import { ParticleField } from "../../title/particleField";
import { centreOf, replay } from "../../title/styles/kit";
import "../../title/styles/moltenMotion.css";
import type { Flake } from "./ash";
import { shakenOff, fallingAsh } from "./ash";
import "./battleSplash.css";

/** How long a title takes to slam down, in milliseconds: the shake and the ash shaken off it come as it lands (`battleSplash.css`). */
const SLAM_LANDS_MS = 420;
const IMPACT_FLAKES = 130;
const IMPACT_POWER = 620;

/** What a splash needs from its surroundings, so tests can stand in for them. */
export interface SplashEnvironment {
  /** For the ash alone, never the battle's own dice. */
  readonly random: RandomSource;
  readonly frames: FrameClock;
  /** The player asked for less motion. */
  readonly still: boolean;
}

/** A title's lettering: a picture of an empty parchment, and the words printed on it. */
export interface Lettering {
  /** The empty parchment the words are laid on. */
  readonly parchment: string;
  readonly words: string;
  readonly width: number;
  readonly height: number;
  /** How far down the parchment the middle of the words is, as a share of the picture's height: clear of the seal. */
  readonly middle: number;
  /** How large the letters are, as a share of the picture's width. */
  readonly letters: number;
}

export interface SplashParts {
  readonly testId: string;
  /** Its titles, of which one shows at a time. */
  readonly titles: readonly HTMLElement[];
}

/**
 * Titles on parchments nailed up over a battle, in falling ash and a frame of cold smoke: each slams down, then goes up out
 * of the field's way. It covers the whole screen, so a click anywhere is a click on it.
 */
export class BattleSplash {
  readonly element: HTMLElement;
  private readonly env: SplashEnvironment;
  private readonly titles: readonly HTMLElement[];
  private readonly dust: HTMLElement;
  private readonly ash: ParticleField<Flake>;
  private landing: ReturnType<typeof setTimeout> | null = null;

  constructor(env: SplashEnvironment, { testId, titles }: SplashParts, clicked: () => void) {
    this.env = env;
    this.titles = titles;
    this.dust = el("div", { className: "splash-dust" });
    const canvas = el("canvas", { className: "splash-ash" });
    this.element = el(
      "div",
      { className: "battle-splash", attrs: { "data-testid": testId }, onClick: clicked },
      el("div", { className: "splash-smoke" }),
      canvas,
      this.dust,
      ...titles,
      el("p", { className: "splash-skip" }, "Click to skip"),
    );
    this.ash = new ParticleField(canvas, fallingAsh(env.random, document.defaultView), env.frames, env.still);
  }

  /** Has this title slam down in place of the one before; null for none. */
  turnTo(title: HTMLElement | null): void {
    this.forgetLanding();
    for (const one of this.titles) one.classList.toggle("shown", one === title);
    if (title) this.landing = setTimeout(() => this.land(title), SLAM_LANDS_MS);
  }

  dispose(): void {
    this.forgetLanding();
    this.ash.stop();
    this.element.remove();
  }

  /** The screen shakes, and ash and dust fly off the parchment. */
  private land(title: HTMLElement): void {
    if (this.env.still) return;
    replay(title, "landed");
    replay(this.dust, "landed");
    this.ash.burst(shakenOff(this.env.random, centreOf(title), title.clientWidth / 2, IMPACT_FLAKES, IMPACT_POWER));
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

/** The parchment is asked for at once, so that it is there when its title's turn comes. */
export function lettering({ parchment, words, width, height, middle, letters }: Lettering): HTMLElement {
  const title = el(
    "div",
    { className: "splash-lettering" },
    el("img", { attrs: { src: parchment, alt: "", width: String(width), height: String(height) } }),
    el("div", { className: "splash-ink" }, el("p", { className: "splash-words" }, words)),
  );
  const set = { "--ratio": width / height, "--parchment": `url("${parchment}")`, "--middle": middle, "--letters": letters };
  for (const [name, value] of Object.entries(set)) title.style.setProperty(name, String(value));
  return title;
}

export function splashLine(words: string): HTMLElement {
  return el("p", { className: "splash-line" }, words);
}
