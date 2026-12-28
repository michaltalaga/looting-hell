import type { Point } from "../../domain/battle/point";
import type { Spot } from "../space/spot";
import type { PictureSize } from "../ui/piece";
import type { Dragged } from "../ui/steering";
import type { View } from "../ui/view";
import { draggedBy, holding, turnedBy } from "./boardSight";
import type { BoardStage } from "./boardStage";

/** How much nearer one notch of the wheel goes (see BoardStage.zoom). */
const STEPS_PER_NOTCH = 0.15;
/** The wheel moves the view smoothly: this share of the way is left after a second; so few steps from the end, it is there. */
const LEFT_AFTER_A_SECOND = 0.00001;
const THERE = 0.002;

/** The player's hand on a board's camera, in the game's one way for all its 3D views (`View.steer`): a drag takes the ground along, the wheel, or the wheel with Ctrl where alone it climbs from floor to floor, goes nearer to what is pointed at, and the other buttons look at the same spot from the side or from higher. */
export class BoardHand implements Dragged {
  private readonly view: Pick<View, "box" | "size">;
  private readonly stage: () => BoardStage;
  private readonly nears: () => void;
  /** How many steps nearer the wheel still has to go, and the spot of the board it goes to. */
  private left = 0;
  private spot: Point | null = null;

  /** `nears` is told each time the player goes nearer or further. */
  constructor(view: Pick<View, "box" | "size">, stage: () => BoardStage, nears: () => void = () => {}) {
    this.view = view;
    this.stage = stage;
    this.nears = nears;
  }

  drag(right: number, down: number, from: Spot): void {
    const stage = this.stage();
    if (!stage.sight) return;
    const { x, y, width, height } = this.inPicture(from);
    const ways = { right, down, height, from: stage.groundAt(x, y, width, height), to: stage.groundAt(x + right, y + down, width, height) };
    stage.lookFrom(draggedBy(stage.sight, ways));
  }

  look(turn: number, tilt: number): void {
    const stage = this.stage();
    if (stage.sight) stage.lookFrom(turnedBy(stage.sight, turn, tilt));
  }

  nearer(notches: number, to: Spot): void {
    const { x, y, width, height } = this.inPicture(to);
    this.left += notches * STEPS_PER_NOTCH;
    this.spot = this.stage().groundPoint(x, y, width, height);
    this.nears();
  }

  /** Goes on with what the wheel asked for, once there is a view to change: a stage put up a moment ago has none before its first frame. */
  tick(seconds: number): void {
    const stage = this.stage();
    const before = stage.sight;
    if (this.left === 0 || !before) return;
    const step = Math.abs(this.left) < THERE ? this.left : this.left * (1 - LEFT_AFTER_A_SECOND ** seconds);
    this.left -= step;
    stage.zoom(step);
    if (stage.sight && this.spot) stage.lookFrom(holding(this.spot, before, stage.sight));
  }

  private inPicture({ x, y }: Spot): Spot & PictureSize {
    const { box: { left, top }, size } = this.view;
    return { x: x - left, y: y - top, ...size };
  }
}
