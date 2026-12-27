import type { Boxing, PointerPlace } from "../dom/dragging";
import { el } from "../dom/elements";
import "./pickBox.css";

/** A box on the canvas, in its pixels. */
export interface CanvasBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** What a box is drawn for. */
export interface BoxInput {
  /** Whether a box can be drawn now; where not, the drag moves the view as any other does. */
  canBox(): boolean;
  /** The box being drawn is round this part of the canvas now. */
  boxed(box: CanvasBox): void;
  /** It is drawn no more: let go, or, where not `kept`, given up. */
  boxDone(kept: boolean): void;
}

/** The box a player draws round several fighters to pick them, shown while it is drawn. */
export class PickBox implements Boxing {
  readonly element = el("div", { className: "pick-box", attrs: { "data-testid": "pick-box", hidden: "" } });
  private readonly canvas: HTMLCanvasElement;
  private readonly input: () => Partial<BoxInput> | null;

  constructor(canvas: HTMLCanvasElement, input: () => Partial<BoxInput> | null) {
    this.canvas = canvas;
    this.input = input;
  }

  begins(): boolean {
    return this.input()?.canBox?.() ?? false;
  }

  draw(from: PointerPlace, to: PointerPlace): void {
    const box = this.between(from, to);
    const { left, top, right, bottom } = box;
    this.element.hidden = false;
    Object.assign(this.element.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    this.input()?.boxed?.(box);
  }

  end(from: PointerPlace, to: PointerPlace): void {
    this.draw(from, to);
    this.done(true);
  }

  giveUp(): void {
    this.done(false);
  }

  private done(kept: boolean): void {
    this.element.hidden = true;
    this.input()?.boxDone?.(kept);
  }

  private between(one: PointerPlace, other: PointerPlace): CanvasBox {
    const { left, top } = this.canvas.getBoundingClientRect();
    return { left: Math.min(one.x, other.x) - left, top: Math.min(one.y, other.y) - top, right: Math.max(one.x, other.x) - left, bottom: Math.max(one.y, other.y) - top };
  }
}
