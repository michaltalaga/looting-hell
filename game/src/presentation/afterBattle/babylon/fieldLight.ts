import { Vector3 } from "@babylonjs/core";
import type { CampDrawing, Spotlight } from "../../camp/babylon/campDrawing";

/** Where the light is held, from the foot of whom it falls on, and how bright it is and how dark all else: over one whose fate is awaited, over one found alive or dead, over the chest, and over one who rises a level. */
export const LIGHTS = {
  awaited: { over: new Vector3(0.5, 1.05, -0.35), strength: 0.075, dark: 1 },
  alive: { over: new Vector3(0.4, 2.7, -1.5), strength: 0.26, dark: 0.7 },
  dead: { over: new Vector3(0.5, 1.05, -0.35), strength: 0.02, dark: 1 },
  chest: { over: new Vector3(0, 2.1, -1.3), strength: 0.3, dark: 0.45 },
  risen: { over: new Vector3(0, 2.9, -1.5), strength: 0.34, dark: 0.5 },
} as const;
/** How long the light takes to change, in seconds. */
const CHANGES = 0.8;
/** How much brighter it burns with each beat of the heart, and how long that lasts, in seconds. */
const BEAT = { brighter: 0.9, fades: 0.28 } as const;

/** The light over whomever all look at after a battle: it goes from one to the next, dies down and flares up, and beats with the heart. */
export class FieldLight {
  private readonly drawing: Pick<CampDrawing, "spotlight">;
  private from: Spotlight | null = null;
  private to: Spotlight | null = null;
  private held = 0;
  private changed = 1;
  private sinceBeat = Infinity;

  constructor(drawing: Pick<CampDrawing, "spotlight">) {
    this.drawing = drawing;
  }

  /** Holds the light over a spot; null lets go of it. */
  over(foot: Vector3 | null, light: keyof typeof LIGHTS = "awaited"): void {
    const now = this.now;
    const { over, strength, dark } = LIGHTS[light];
    this.from = this.held > 0 ? now : null;
    this.to = foot && { at: foot.add(over), strength, dark };
    this.changed = 0;
  }

  beat(): void {
    this.sinceBeat = 0;
  }

  update(seconds: number): void {
    const [change, lasting] = [seconds / CHANGES, this.to ? 1 : -1];
    this.changed = Math.min(1, this.changed + change);
    this.held = Math.min(1, Math.max(0, this.held + change * lasting));
    this.sinceBeat += seconds;
    const light = this.now;
    const beat = 1 + BEAT.brighter * Math.exp(-this.sinceBeat / BEAT.fades);
    this.drawing.spotlight(light && { ...light, strength: light.strength * beat }, eased(this.held));
  }

  /** The light on its way from what it was to what it will be. */
  private get now(): Spotlight | null {
    const { from, to } = this;
    if (!from || !to) return to ?? from;
    const share = eased(this.changed);
    const mix = (one: number, other: number) => one + (other - one) * share;
    return { at: Vector3.Lerp(from.at, to.at, share), strength: mix(from.strength, to.strength), dark: mix(from.dark, to.dark) };
  }
}

const eased = (share: number) => share * share * (3 - 2 * share);
