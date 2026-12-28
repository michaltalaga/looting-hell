import type { Unsubscribe } from "../../../domain/ports/eventBus";
import type { Box } from "../../space/spot";
import { Changes } from "../../ui/changes";
import type { HeldKeys } from "../../ui/heldKeys";
import type { Piece, PictureSize } from "../../ui/piece";
import { drawing } from "../../ui/pieces";
import type { Dragged, MoreUses } from "../../ui/steering";
import type { View, ViewAbout, ViewMaker } from "../../ui/view";
import { hearHeldKeys } from "../cameraKeys";
import { listenForDrags } from "../dragging";
import { el } from "../el";
import { OnPage } from "./kinds/drawing";
import { Marked } from "./marked";
import { PageLayer } from "./pageLayer";

/** A view on a page: a canvas that fills its part of the page, with whatever lies over the picture over that. */
export const pageView: ViewMaker = (about) => new PageView(about);

class PageView implements View {
  readonly piece: Piece;
  readonly canvas: HTMLCanvasElement;
  readonly layer = new PageLayer();
  private readonly element: HTMLElement;
  private readonly notice = el("p", { className: "camp-loading muted camp-curtain" });
  private readonly sizes = new Changes();
  private readonly measured = new ResizeObserver(this.sizes.tell);

  constructor({ press, ...about }: ViewAbout) {
    this.canvas = el("canvas", { className: "camp-canvas", attrs: { "aria-hidden": "true" }, ...(press && { onClick: press }) });
    this.element = el("div", {}, this.canvas, this.layer.element);
    new Marked(this.element).say(about);
    this.piece = drawing(new OnPage(this.element));
    this.measured.observe(this.element);
  }

  get size(): PictureSize {
    return { width: this.element.clientWidth, height: this.element.clientHeight };
  }

  get box(): Box {
    const { left, right, top, bottom } = this.element.getBoundingClientRect();
    return { left, right, top, bottom };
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

  hearKeys(keys: HeldKeys, holdable: () => readonly string[]): Unsubscribe {
    return hearHeldKeys(keys, { view: this.element.ownerDocument.defaultView ?? window, holdable });
  }

  remove(): void {
    this.measured.disconnect();
    this.element.remove();
  }
}
