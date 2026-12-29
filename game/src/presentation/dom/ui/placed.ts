import type { Box } from "../../space/spot";
import type { Piece } from "../../ui/piece";
import type { Place, Seen } from "../../ui/place";
import type { Dragged, MoreUses } from "../../ui/steering";
import { listenForDrags } from "../dragging";
import type { DrawnWith } from "./drawn";

/** Tells a part's place of the element that the part is drawn as. */
export class Placed implements Seen {
  private readonly element: HTMLElement;
  private readonly draw: DrawnWith["draw"];
  private sizes: ResizeObserver | null = null;
  private place: Place | undefined;

  constructor(element: HTMLElement, draw: DrawnWith["draw"]) {
    this.element = element;
    this.draw = draw;
  }

  show(place: Place | undefined): void {
    if (place === this.place) return;
    this.leave();
    this.place = place;
    if (!place) return;
    place.drawnAs(this);
    this.sizes = new ResizeObserver(() => place.resized());
    this.sizes.observe(this.element);
  }

  leave(): void {
    this.sizes?.disconnect();
    this.place?.drawnAs(null);
    this.place = undefined;
  }

  box(): Box | null {
    const { left, right, top, bottom, width, height } = this.element.getBoundingClientRect();
    return width > 0 && height > 0 ? { left, right, top, bottom } : null;
  }

  hasKeys(): boolean {
    return this.element.contains(this.element.ownerDocument.activeElement);
  }

  steer(dragged: Dragged, more?: MoreUses): () => void {
    return listenForDrags(this.element, dragged, more);
  }

  layUnseen(piece: Piece): () => void {
    const { left, top, width, height } = this.element.getBoundingClientRect();
    const drawn = this.draw(piece);
    for (const node of drawn.nodes) {
      if (!(node instanceof HTMLElement)) continue;
      node.setAttribute("aria-hidden", "true");
      Object.assign(node.style, { position: "fixed", left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, visibility: "hidden", pointerEvents: "none" });
    }
    this.element.after(...(drawn.nodes as readonly ChildNode[]));
    return () => {
      drawn.leave();
      for (const node of drawn.nodes) (node as ChildNode).remove();
    };
  }
}
