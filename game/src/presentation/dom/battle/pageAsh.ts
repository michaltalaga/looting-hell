import type { RandomSource } from "../../../domain/ports/randomSource";
import type { Ash } from "../../battle/splash/battleSplash";
import type { FrameClock } from "../../title/particleField";
import { ParticleField } from "../../title/particleField";
import { el } from "../elements";
import { OnPage } from "../ui/kinds/drawing";
import type { Flake } from "./ash";
import { fallingAsh, shakenOff } from "./ash";

const IMPACT_FLAKES = 130;
const IMPACT_POWER = 620;
/** How much of the picture's width a title shakes ash off. */
const IMPACT_WIDTH = 0.5;

/** What ash on a page is drawn with. */
export interface AshBy {
  readonly random: RandomSource;
  readonly frames: FrameClock;
  /** The player asked for less motion: it hangs in the air. */
  readonly still: boolean;
}

/** Ash over a battle, on a canvas of its own. */
export class PageAsh implements Ash {
  private readonly canvas = el("canvas", { className: "splash-ash" });
  readonly drawn = new OnPage(this.canvas);
  private readonly random: RandomSource;
  private readonly field: ParticleField<Flake>;

  constructor({ random, frames, still }: AshBy) {
    this.random = random;
    this.field = new ParticleField(this.canvas, fallingAsh(random, this.canvas.ownerDocument.defaultView), frames, still);
  }

  burst(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    this.field.burst(shakenOff(this.random, { x: width / 2, y: height / 2 }, width * IMPACT_WIDTH, IMPACT_FLAKES, IMPACT_POWER));
  }

  stop(): void {
    this.field.stop();
  }
}
