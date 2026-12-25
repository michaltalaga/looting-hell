import type { RandomSource } from "../../../domain/ports/randomSource";
import { el } from "../../dom/elements";
import type { FrameClock } from "../../title/particleField";
import { ParticleField } from "../../title/particleField";
import type { Ember } from "../../title/styles/embers";
import { drawEmber, emberCount, eruption, moveEmber, risingEmber } from "../../title/styles/embers";
import { centreOf, replay, TITLE_ART } from "../../title/styles/kit";
import type { OpeningStage } from "./openingTimeline";
import "../../title/styles/moltenMotion.css";
import "./openingSplash.css";

/** How long the lettering takes to slam down, in milliseconds: the flash, the shake and the thrown embers come as it lands (`openingSplash.css`). */
const SLAM_LANDS_MS = 420;
const IMPACT_EMBERS = 90;
const IMPACT_POWER = 520;

/** A title of the opening: its lettering, a picture in molten gold, and the words it says. */
interface Lettering {
  readonly file: string;
  readonly words: string;
  readonly width: number;
  readonly height: number;
}
const BATTLE_BEGINS: Lettering = { file: "battle-begins.webp", words: "Battle begins", width: 1200, height: 555 };
const DEPLOYMENT: Lettering = { file: "deployment.webp", words: "Deployment", width: 1200, height: 429 };

/** What the splash needs from its surroundings, so tests can stand in for them. */
export interface SplashEnvironment {
  /** For the embers alone, never the battle's own dice. */
  readonly random: RandomSource;
  readonly frames: FrameClock;
  /** The player asked for less motion. */
  readonly still: boolean;
}

/**
 * The titles over a battle that opens, in the game's molten gold: hell's dark while the board loads, "Battle begins" over
 * the whole field, then "Deployment" as the camera comes down. It covers the whole screen, so a click anywhere skips it.
 */
export class OpeningSplash {
  readonly element: HTMLElement;
  private readonly env: SplashEnvironment;
  private readonly flash: HTMLElement;
  private readonly titles: Readonly<Record<"battle" | "deployment", HTMLElement>>;
  private readonly embers: ParticleField<Ember>;
  private stage: OpeningStage = "waiting";
  private landing: ReturnType<typeof setTimeout> | null = null;

  /** `place`: what the battle is called, such as its mission. */
  constructor(place: string, env: SplashEnvironment, skip: () => void) {
    this.env = env;
    this.flash = el("div", { className: "opening-flash" });
    this.titles = {
      battle: el("div", { className: "opening-title", attrs: { "data-title": "battle" } }, el("p", { className: "opening-place" }, place), picture(BATTLE_BEGINS)),
      deployment: el("div", { className: "opening-title", attrs: { "data-title": "deployment" } }, picture(DEPLOYMENT), el("p", { className: "opening-place" }, "Set your band down")),
    };
    const canvas = el("canvas", { className: "opening-embers" });
    this.element = el(
      "div",
      { className: "battle-opening", attrs: { "data-testid": "battle-opening", "data-stage": this.stage }, onClick: skip },
      el("div", { className: "opening-dark" }, el("p", { className: "opening-place" }, place)),
      el("div", { className: "opening-glow" }),
      canvas,
      this.flash,
      this.titles.battle,
      this.titles.deployment,
      el("p", { className: "opening-skip" }, "Click to skip"),
    );
    this.embers = new ParticleField(canvas, { count: emberCount(document.defaultView), spawn: (size, first) => risingEmber(env.random, size, first), step: moveEmber, draw: drawEmber }, env.frames, env.still);
  }

  /** Shows this stage of the opening. */
  show(stage: OpeningStage): void {
    if (stage === this.stage) return;
    this.stage = stage;
    this.element.setAttribute("data-stage", stage);
    this.forgetLanding();
    if (stage === "battle" || stage === "deployment") this.landing = setTimeout(() => this.land(this.titles[stage]), SLAM_LANDS_MS);
  }

  dispose(): void {
    this.forgetLanding();
    this.embers.stop();
    this.element.remove();
  }

  /** A title has slammed down: the screen flashes and shakes, and embers fly from under it. */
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

function picture({ file, words, width, height }: Lettering): HTMLElement {
  return el("img", { className: "opening-lettering", attrs: { src: `${TITLE_ART}${file}`, alt: words, width: String(width), height: String(height), draggable: "false" } });
}
