import type { CampDrawing, Shaft } from "../../camp/babylon/campDrawing";
import type { Vector3 } from "../../space/vector3";

/** How soon the light is seen whole, how long it stays so, and how long it takes to fade, in seconds. */
const TIMES = { comes: 0.3, stays: 0.9, fades: 1.3 } as const;
const LASTS = TIMES.comes + TIMES.stays + TIMES.fades;

/** The shafts of light that fall on whoever rises a level: one for each, which fades in its own time, whoever rises next. */
export class LevelShafts {
  private readonly drawing: Pick<CampDrawing, "shafts">;
  private falling: readonly { readonly at: Vector3; readonly since: number }[] = [];

  constructor(drawing: Pick<CampDrawing, "shafts">) {
    this.drawing = drawing;
  }

  fall(at: Vector3, now: number): void {
    this.falling = [...this.falling, { at, since: now }];
  }

  clear(): void {
    this.falling = [];
  }

  update(now: number): void {
    this.falling = this.falling.filter(({ since }) => now - since < LASTS);
    this.drawing.shafts(this.falling.map(({ at, since }): Shaft => ({ at, share: shareAfter(now - since), lasted: now - since })));
  }
}

/** How much of the light is there so long after it began to fall, from 0 to 1. */
function shareAfter(seconds: number): number {
  const share = Math.min(seconds / TIMES.comes, 1, (LASTS - seconds) / TIMES.fades);
  return share * share * (3 - 2 * share);
}
