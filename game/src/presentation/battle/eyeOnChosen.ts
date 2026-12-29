import type { FighterShown } from "../../application/view/battle/battlePicture";
import { heightOf } from "../../domain/battle/point";
import type { Sight } from "./boardSight";
import type { BoardStage } from "./boardStage";
import type { Picture } from "./clearPart";
import type { CanvasBox } from "./pickBox";
import { sweep } from "./splash/sweep";
import { wholeBoard } from "./tactics/openingView";

/** Somebody nearer to the edge of the picture's clear part than this share of it isn't well in view. */
const EDGE_SHARE = 0.1;
/** How much of the picture's clear part several who are looked at together take up at most: the rest is room for names over their heads. */
const TOGETHER_SHARE = 0.75;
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

/** Brings whoever is chosen into view, all of them, clear of what lies over the board, from further off where it takes that, whatever draws the board: once, as they are chosen, and only where they stand near the edge of the clear part or past it, or whenever the player asks for somebody. A player who moves the view meanwhile has it. */
export class EyeOnChosen {
  private chosen: string | null = null;
  private glide: Glide | null = null;
  private asked: FighterShown | null = null;

  /** Goes to this fighter in the next frame, wherever they are in the picture. */
  goTo(fighter: FighterShown): void {
    this.asked = fighter;
  }

  /** One frame: `chosen` are those to look at now. Those chosen before the board is first seen leave the view it opens with. */
  frame(seconds: number, stage: BoardStage, chosen: readonly FighterShown[], picture: Picture): void {
    const { sight } = stage;
    const key = chosen.map(({ id }) => id).join(" ");
    const isNew = this.chosen !== null && key !== this.chosen;
    if (!sight || isNew || this.chosen === null) this.chosen = key;
    if (!sight) return;
    const goesTo = this.asked ? [this.asked] : isNew && chosen.length > 0 && !isWellInView(stage, sight, chosen, picture) ? chosen : [];
    if (goesTo.length > 0) this.glide = { from: sight, to: showing(goesTo, sight, picture), passed: 0, leftAt: sight };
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

function isWellInView(stage: BoardStage, { aim, metresHigh }: Sight, fighters: readonly FighterShown[], { width, height, clear }: Picture): boolean {
  const { left, top, right, bottom } = clear();
  const within = (place: number, from: number, to: number) => Math.min(place - from, to - place) > (to - from) * EDGE_SHARE;
  const isNear = fighters.every(({ at }) => Math.hypot(at.x - aim.x, at.z - aim.z) < metresHigh);
  return isNear && stage.screenSpots(fighters, width, height, "chest").every(({ x, y }) => within(x, left, right) && within(y, top, bottom));
}

/** The sight moved to where these stand, no nearer than it was and as far off as it takes for all of them, heads too, to be well in view, in the middle of what is clear. */
function showing(fighters: readonly FighterShown[], sight: Sight, picture: Picture): Sight {
  const clear = picture.clear();
  const [clearWidth, clearHeight] = [clear.right - clear.left, clear.bottom - clear.top];
  const [sin, cos] = [Math.sin(sight.yaw), Math.cos(sight.yaw)];
  const aside = fighters.map(({ at }) => cos * at.x - sin * at.z);
  // Seen from above, what is high up lies over the ground further back, by this much for each metre.
  const behind = 1 / Math.tan(sight.pitch);
  const ahead = fighters.map(({ at }) => sin * at.x + cos * at.z + heightOf(at) * behind);
  const [left, near] = [Math.min(...aside), Math.min(...ahead)];
  const across = Math.max(...aside) - left;
  const headBehind = TALL * behind;
  const seen = wholeBoard({ across, along: Math.max(...ahead) + headBehind - near }, clearWidth / clearHeight, sight.pitch);
  const metresHigh = Math.max(sight.metresHigh, (seen.metresHigh * picture.height) / clearHeight / TOGETHER_SHARE);
  const besides = fromMiddle(clear, picture);
  const metres = metresHigh / picture.height;
  const [right, forward] = [left + across / 2 - besides.x * metres, near + seen.nearDepth + (besides.y * metres) / Math.sin(sight.pitch)];
  return { ...sight, aim: { x: cos * right + sin * forward, z: cos * forward - sin * right }, metresHigh };
}

/** How far the middle of a part of the picture lies to the right of the picture's own and below it, in pixels. */
function fromMiddle({ left, top, right, bottom }: CanvasBox, { width, height }: Picture): { readonly x: number; readonly y: number } {
  return { x: (left + right - width) / 2, y: (top + bottom - height) / 2 };
}

function isSame(one: Sight, other: Sight): boolean {
  return one.aim.x === other.aim.x && one.aim.z === other.aim.z && one.yaw === other.yaw && one.pitch === other.pitch && one.metresHigh === other.metresHigh;
}
