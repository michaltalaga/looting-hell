import type { Box } from "../../space/spot";
import type { Place, Seen } from "../../ui/place";

/** Tells a part's place of the element that the part is drawn as. */
export class Placed implements Seen {
  private readonly element: Element;
  private sizes: ResizeObserver | null = null;
  private place: Place | undefined;

  constructor(element: Element) {
    this.element = element;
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
}
