import type { Vector3 } from "@babylonjs/core";
import type { CampDrawing } from "../../camp/babylon/campDrawing";

/** How soon the light is seen whole, how long it stays so, and how long it takes to fade, in seconds. */
const TIMES = { comes: 0.14, stays: 0.8, fades: 1.5 } as const;

/** The shaft of light that falls on whoever rises a level: on the latest one alone. */
export class LevelShafts {
  private readonly drawing: Pick<CampDrawing, "shaft">;
  private on: { readonly at: Vector3; readonly since: number } | null = null;

  constructor(drawing: Pick<CampDrawing, "shaft">) {
    this.drawing = drawing;
  }

  fall(at: Vector3, now: number): void {
    this.on = { at, since: now };
  }

  clear(): void {
    this.on = null;
  }

  update(now: number): void {
    const { on } = this;
    const gone = now - (on?.since ?? now);
    const share = Math.min(gone / TIMES.comes, 1, 1 - (gone - TIMES.comes - TIMES.stays) / TIMES.fades);
    if (share <= 0 && gone > TIMES.comes) this.on = null;
    this.drawing.shaft(on && { at: on.at, share: Math.max(0, share) });
  }
}
