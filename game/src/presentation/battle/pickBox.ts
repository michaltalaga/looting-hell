import type { Box, Spot } from "../space/spot";
import type { LaidPiece } from "../ui/layer";
import { box } from "../ui/pieces";
import type { Boxing } from "../ui/steering";
import type { View } from "../ui/view";
import { TAG_ORDER } from "./tagOrder";
import "./pickBox.css";

/** What a box is drawn for. */
export interface BoxInput {
  /** Whether a box can be drawn now; where not, the drag moves the view as any other does. */
  canBox(): boolean;
  /** The box being drawn is round this part of the picture now. */
  boxed(box: Box): void;
  /** It is drawn no more: let go, or, where not `kept`, given up. */
  boxDone(kept: boolean): void;
}

/** The box a player draws round several fighters to pick them, shown while it is drawn. */
export class PickBox implements Boxing {
  private readonly view: Pick<View, "box" | "layer">;
  private readonly input: () => Partial<BoxInput> | null;
  private readonly laid: LaidPiece;

  constructor(view: Pick<View, "box" | "layer">, input: () => Partial<BoxInput> | null) {
    this.view = view;
    this.input = input;
    this.laid = view.layer.lay(box({ name: "pick-box", marks: { testid: "pick-box" } }));
    this.laid.put(null);
  }

  begins(): boolean {
    return this.input()?.canBox?.() ?? false;
  }

  draw(from: Spot, to: Spot): void {
    const drawn = this.between(from, to);
    const { left, top, right, bottom } = drawn;
    this.laid.put({ spot: { x: (left + right) / 2, y: bottom }, size: { width: right - left, height: bottom - top }, order: TAG_ORDER.box });
    this.input()?.boxed?.(drawn);
  }

  end(from: Spot, to: Spot): void {
    this.draw(from, to);
    this.done(true);
  }

  giveUp(): void {
    this.done(false);
  }

  private done(kept: boolean): void {
    this.laid.put(null);
    this.input()?.boxDone?.(kept);
  }

  private between(one: Spot, other: Spot): Box {
    const { left, top } = this.view.box;
    return { left: Math.min(one.x, other.x) - left, top: Math.min(one.y, other.y) - top, right: Math.max(one.x, other.x) - left, bottom: Math.max(one.y, other.y) - top };
  }
}
