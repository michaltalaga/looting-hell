import { eased, within } from "../../../domain/shares";
import type { CampDrawing, Spotlight } from "../../camp/babylon/campDrawing";
import { Vector3 } from "../../space/vector3";

/**
 * Where the light hangs from the middle of what it falls on, and how bright it is and how dark all else: over one whose fate is
 * awaited, over one found alive or dead, over all that is brought and paid, and over one who rises a level. It hangs right above them, or its light
 * would lie beside them on the ground; only so far before those who stand that their faces are lit. Over the loot it hangs clear of those who come there, or their heads would glare.
 */
export const LIGHTS = {
  awaited: { from: new Vector3(0, 1.9, 0), strength: 0.19, dark: 1 },
  alive: { from: new Vector3(0, 2.1, -0.6), strength: 0.26, dark: 0.7 },
  dead: { from: new Vector3(0, 1.9, 0), strength: 0.05, dark: 1 },
  loot: { from: new Vector3(0, 3.6, -1.4), strength: 0.62, dark: 0.45 },
  risen: { from: new Vector3(0, 2.2, -0.6), strength: 0.34, dark: 0.5 },
} as const;
/** How long the light takes to change, in seconds. */
const CHANGES = 0.8;
/** How much brighter it burns with each beat of the heart, and how long that lasts, in seconds. */
const BEAT = { brighter: 0.9, fades: 0.28 } as const;

/** The light over whomever all look at after a battle: it goes from one to the next, dies down and flares up, and beats with the heart. */
export class FieldLight {
  private readonly drawing: Pick<CampDrawing, "spotlight">;
  private from: Spotlight | null = null;
  private to: (() => Spotlight) | null = null;
  private held = 0;
  private changed = 1;
  private sinceBeat = Infinity;

  constructor(drawing: Pick<CampDrawing, "spotlight">) {
    this.drawing = drawing;
  }

  /** Holds the light over something, wherever its middle goes; null lets go of it. */
  over(middle: (() => Vector3) | null, light: keyof typeof LIGHTS = "awaited"): void {
    this.from = this.held > 0 ? this.now : null;
    this.to = middle && (() => ({ on: middle(), ...LIGHTS[light] }));
    this.changed = 0;
  }

  beat(): void {
    this.sinceBeat = 0;
  }

  update(seconds: number): void {
    const [change, lasting] = [seconds / CHANGES, this.to ? 1 : -1];
    this.changed = Math.min(1, this.changed + change);
    this.held = within(this.held + change * lasting);
    this.sinceBeat += seconds;
    const light = this.now;
    const beat = 1 + BEAT.brighter * Math.exp(-this.sinceBeat / BEAT.fades);
    this.drawing.spotlight(light && { ...light, strength: light.strength * beat }, eased(this.held));
  }

  /** The light on its way from what it was to what it will be. */
  private get now(): Spotlight | null {
    const { from } = this;
    const to = this.to?.() ?? null;
    if (!from || !to) return to ?? from;
    const share = eased(this.changed);
    const mix = (one: number, other: number) => one + (other - one) * share;
    return { on: Vector3.Lerp(from.on, to.on, share), from: Vector3.Lerp(from.from, to.from, share), strength: mix(from.strength, to.strength), dark: mix(from.dark, to.dark) };
  }
}
