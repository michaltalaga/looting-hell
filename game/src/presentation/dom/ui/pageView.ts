import type { Unsubscribe } from "../../../domain/ports/eventBus";
import type { Box, Spot } from "../../space/spot";
import { Changes } from "../../ui/changes";
import type { HeldKeys } from "../../ui/heldKeys";
import type { Piece, PictureSize } from "../../ui/piece";
import { drawing } from "../../ui/pieces";
import type { Dragged, MoreUses } from "../../ui/steering";
import type { KeysHeard, View, ViewAbout, ViewMaker } from "../../ui/view";
import { hearHeldKeys, hearPressedKeys } from "../cameraKeys";
import { listenForClicks, restingMouse, RIGHT_BUTTON } from "../clicks";
import { listenForDrags } from "../dragging";
import { el } from "../el";
import { OnPage } from "./kinds/drawing";
import { Marked } from "./marked";
import { PageLayer } from "./pageLayer";
import "./view.css";

/** A view on a page: a canvas that fills its part of the page, with whatever lies over the picture over that. */
export const pageView: ViewMaker = (about) => new PageView(about);

class PageView implements View {
  readonly piece: Piece;
  readonly canvas = el("canvas", { className: "view-canvas", attrs: { "aria-hidden": "true" } });
  readonly layer = new PageLayer();
  private readonly element = el("div", {}, this.canvas, this.layer.element);
  private readonly notice = el("p", { className: "view-curtain muted" });
  private readonly sizes = new Changes();
  private readonly measured = new ResizeObserver(this.sizes.tell);
  private readonly mouse = restingMouse(this.canvas);

  constructor({ press, pressOther, takesKeys, ...about }: ViewAbout) {
    new Marked(this.element).say(about, { tabindex: takesKeys ? "0" : undefined });
    this.piece = drawing(new OnPage(this.element));
    this.measured.observe(this.element);
    if (press) listenForClicks(this.canvas, ({ offsetX: x, offsetY: y, shiftKey: shift }) => press({ x, y }, { shift }));
    if (pressOther) listenForClicks(this.canvas, pressOther, RIGHT_BUTTON);
  }

  get size(): PictureSize {
    return { width: this.element.clientWidth, height: this.element.clientHeight };
  }

  get box(): Box {
    const { left, right, top, bottom } = this.element.getBoundingClientRect();
    return { left, right, top, bottom };
  }

  get pointedAt(): Spot | null {
    return this.mouse();
  }

  listen(resized: () => void): Unsubscribe {
    return this.sizes.listen(resized);
  }

  mark(name: string, holds: boolean): void {
    this.element.classList.toggle(name, holds);
  }

  sayState(state: string): void {
    if (this.element.dataset["state"] !== state) this.element.dataset["state"] = state;
  }

  hideBehind(words: string | null): void {
    this.mark("curtained", words !== null);
    this.notice.textContent = words;
    if (words === null) this.notice.remove();
    else this.element.append(this.notice);
  }

  steer(dragged: Dragged, more?: MoreUses): Unsubscribe {
    return listenForDrags(this.element, dragged, more);
  }

  hearKeys(keys: HeldKeys, heard: KeysHeard): Unsubscribe {
    const { element, canvas } = this;
    const view = element.ownerDocument.defaultView ?? window;
    const from = heard.onlyThere ? element : view;
    const holdable = () => heard.holdable();
    // A click on the picture may give the keys to the canvas itself, as Babylon has it take them.
    const at = [element, canvas];
    // Whatever is done with a pressed key, it isn't held too.
    const stops = [
      ...(heard.pressed ? [hearPressedKeys({ at, from, holdable }, (press) => heard.pressed?.(press) ?? false)] : []),
      hearHeldKeys(keys, { view, from, holdable }),
    ];
    return () => stops.forEach((stop) => stop());
  }

  focus(): void {
    this.element.focus();
  }

  remove(): void {
    this.measured.disconnect();
    this.element.remove();
  }
}
