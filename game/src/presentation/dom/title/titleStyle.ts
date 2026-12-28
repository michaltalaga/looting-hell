import type { TitleCue } from "../../../application/view/titleView";
import type { RandomSource } from "../../../domain/ports/randomSource";
import type { ParticleField, ParticleRules } from "./particleField";

/** What the title screen lends a style to draw itself in. */
export interface TitleStyleHost {
  /** The whole screen; it carries data-style and data-stage for the style's CSS. */
  readonly screen: HTMLElement;
  /** Holds the picture and the menu; shaking it shakes everything the player reads. */
  readonly stage: HTMLElement;
  /** The picture's box, sized to the style's aspect ratio (CSS --ar). */
  readonly art: HTMLElement;
  /** Layers behind and in front of the stage, for grounds, light and grain. */
  readonly back: HTMLElement;
  readonly front: HTMLElement;
  readonly random: RandomSource;
  /** The player asked for less motion: draw the finished picture and keep it still. */
  readonly still: boolean;
  particles<P>(rules: ParticleRules<P>, depth: "back" | "front"): ParticleField<P>;
  /** Runs a task later, or every so often; never when still, and never after the style is replaced. */
  after(ms: number, task: () => void): void;
  every(ms: number, task: () => void): void;
}

/** What a mounted style does when something happens on the title screen. */
export interface TitleStyleCues {
  /** entry is the menu button the cue is about, if any. */
  cue(cue: TitleCue, entry: HTMLElement | null): void;
}

/** One look of the title screen, such as the woodcut or the cartoon. Each is a provider; the screen knows none by name. */
export interface TitleStyle {
  readonly id: string;
  readonly name: string;
  /** How long its opening plays before the prompt shows. */
  readonly introMs: number;
  /** Adds what the look needs to a button of the menu; called for each, those made anew when the menu changes too. */
  dressEntry?(entry: HTMLElement): void;
  mount(host: TitleStyleHost): TitleStyleCues;
}
