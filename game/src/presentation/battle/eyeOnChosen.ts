import type { BattleFighter } from "../../domain/battle/battleState";
import { heightOf } from "../../domain/battle/point";
import type { Sight } from "./boardSight";
import type { BoardStage } from "./boardStage";
import { sweep } from "./splash/sweep";
import { wholeBoard } from "./tactics/openingView";

/** Somebody nearer the picture's edge than this share of it isn't well in view. */
const EDGE_SHARE = 0.16;
/** How much of the picture several who are looked at together take up at most, there: the rest is room for names over their heads and for what lies over the board. */
const TOGETHER_SHARE = 0.6;
/** How tall somebody stands in the picture, in metres. */
const TALL = 1.8;
/** How long the view takes to get there, in seconds. */
const GLIDE_SECONDS = 1;

/** The view's way to whoever was chosen: from where to where, for how long already, and how the board was looked at after its last step. */
interface Glide {
  readonly from: Sight;
  readonly to: Sight;
  passed: number;
  leftAt: Sight | null;
}

/** Brings whoever is chosen into view, all of them, from further off where it takes that, whatever draws the board: once, as they are chosen, and only where they stand near the picture's edge or past it, or whenever the player asks for somebody. A player who moves the view meanwhile has it. */
export class EyeOnChosen {
  private chosen: string | null = null;
  private glide: Glide | null = null;
  private asked: BattleFighter | null = null;

  /** Goes to this fighter in the next frame, wherever they are in the picture. */
  goTo(fighter: BattleFighter): void {
    this.asked = fighter;
  }

  /** One frame: `chosen` are those to look at now. Those chosen before the board is first seen leave the view it opens with. */
  frame(seconds: number, stage: BoardStage, chosen: readonly BattleFighter[], width: number, height: number): void {
    const { sight } = stage;
    const key = chosen.map(({ id }) => id).join(" ");
    const isNew = this.chosen !== null && key !== this.chosen;
    if (!sight || isNew || this.chosen === null) this.chosen = key;
    if (!sight) return;
    const goesTo = this.asked ? [this.asked] : isNew && chosen.length > 0 && !isWellInView(stage, sight, chosen, width, height) ? chosen : [];
    if (goesTo.length > 0) this.glide = { from: sight, to: showing(goesTo, sight, width / height), passed: 0, leftAt: sight };
    else if (isNew && chosen.length > 0) this.glide = null;
    this.asked = null;
    this.goOn(seconds, stage, sight);
  }

  private goOn(seconds: number, stage: BoardStage, sight: Sight): void {
    const { glide } = this;
    if (!glide) return;
    if (!glide.leftAt || !isSame(sight, glide.leftAt)) {
      this.glide = null;
      return;
    }
    glide.passed += seconds;
    stage.lookFrom(sweep(glide.from, glide.to, glide.passed / GLIDE_SECONDS));
    glide.leftAt = stage.sight;
    if (glide.passed >= GLIDE_SECONDS) this.glide = null;
  }
}

function isWellInView(stage: BoardStage, { aim, metresHigh }: Sight, fighters: readonly BattleFighter[], width: number, height: number): boolean {
  const within = (place: number, whole: number) => place > whole * EDGE_SHARE && place < whole * (1 - EDGE_SHARE);
  const isNear = fighters.every(({ at }) => Math.hypot(at.x - aim.x, at.z - aim.z) < metresHigh);
  return isNear && stage.screenSpots(fighters, width, height, "chest").every(({ x, y }) => within(x, width) && within(y, height));
}

/** The sight moved to where these stand, no nearer than it was and as far off as it takes for all of them, heads too, to be well in view. */
function showing(fighters: readonly BattleFighter[], sight: Sight, aspect: number): Sight {
  const [sin, cos] = [Math.sin(sight.yaw), Math.cos(sight.yaw)];
  const aside = fighters.map(({ at }) => cos * at.x - sin * at.z);
  // Seen from above, what is high up lies over the ground further back, by this much for each metre.
  const behind = 1 / Math.tan(sight.pitch);
  const ahead = fighters.map(({ at }) => sin * at.x + cos * at.z + heightOf(at) * behind);
  const [left, near] = [Math.min(...aside), Math.min(...ahead)];
  const across = Math.max(...aside) - left;
  const headBehind = TALL * behind;
  const { nearDepth, metresHigh } = wholeBoard({ across, along: Math.max(...ahead) + headBehind - near }, aspect, sight.pitch);
  const [right, forward] = [left + across / 2, near + nearDepth];
  return { ...sight, aim: { x: cos * right + sin * forward, z: cos * forward - sin * right }, metresHigh: Math.max(sight.metresHigh, metresHigh / TOGETHER_SHARE) };
}

function isSame(one: Sight, other: Sight): boolean {
  return one.aim.x === other.aim.x && one.aim.z === other.aim.z && one.yaw === other.yaw && one.pitch === other.pitch && one.metresHigh === other.metresHigh;
}
