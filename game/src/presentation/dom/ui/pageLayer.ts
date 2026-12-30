import type { Spot } from "../../space/spot";
import type { Covering, LaidAt, LaidPiece, Layer } from "../../ui/layer";
import type { Piece } from "../../ui/piece";
import { coverSpots } from "../coverings";
import { el } from "../elements";
import { drawnOnPage } from "./pageSurface";

interface Size {
  readonly width: number;
  readonly height: number;
}

/** How far from the picture's edge something stays that is to be whole in it, in pixels. */
const OFF_EDGE = 8;

/** What lies over a picture on a page: each piece an element of its own, moved with what it belongs to (`view.css`, `coverings.css`). */
export class PageLayer implements Layer {
  readonly element: HTMLElement;
  /** All that covers a thing, under everything laid and drawn as one: where two things are lit, one before the other, the light is no stronger. */
  private readonly coverings = el("div", { className: "coverings" });

  constructor() {
    this.element = el("div", { className: "view-overlay" }, this.coverings);
  }

  lay(piece: Piece): LaidPiece {
    const { element, show, take } = on(this.element, piece);
    let size: Size | null = null;
    return {
      put(at) {
        put(element, at);
        if (at?.within) moveInto(element, at.spot, size ??= { width: element.offsetWidth, height: element.offsetHeight }, at.within);
      },
      show(now) {
        show(now);
        size = null;
      },
      take,
    };
  }

  cover(piece: Piece): Covering {
    const { element, show, take } = on(this.coverings, piece);
    return {
      over(spots: readonly Spot[], light: number, order: number, lit?: readonly Spot[]) {
        if (!coverSpots(element, spots, lit)) return;
        element.style.setProperty("--light", light.toFixed(2));
        element.style.zIndex = String(order);
      },
      show,
      take,
    };
  }

  lightAll(isLit: boolean): void {
    this.element.classList.toggle("all-lit", isLit);
  }
}

function on(host: HTMLElement, piece: Piece): { readonly element: HTMLElement; readonly show: (piece: Piece) => void; readonly take: () => void } {
  const drawn = drawnOnPage(piece);
  const element = drawn.nodes[0] as HTMLElement;
  host.append(element);
  const take = () => {
    drawn.leave();
    element.remove();
  };
  return { element, show: (now) => drawn.show(now), take };
}

function put(element: HTMLElement, at: LaidAt | null): void {
  const { style } = element;
  style.display = at ? "" : "none";
  if (!at) return;
  const { spot: { x, y }, size, edge, order } = at;
  if (edge) element.dataset["edge"] = edge;
  if (size) {
    style.width = inPixels(size.width);
    style.height = inPixels(size.height);
  }
  style.transform = edge ? `translateY(${inPixels(y)})` : standingOn({ x, y });
  style.zIndex = String(order);
}

/** Has the middle of its foot on this spot. */
const standingOn = ({ x, y }: Spot): string => `translate(${inPixels(x)}, ${inPixels(y)}) translate(-50%, -100%)`;

/** Moves something of this size that stands on a spot aside, no further than it takes to have all of it in the picture. */
function moveInto(element: HTMLElement, { x, y }: Spot, { width, height }: Size, picture: Size): void {
  const [aside, down] = [width / 2 + OFF_EDGE, height + OFF_EDGE];
  element.style.transform = standingOn({ x: Math.max(aside, Math.min(picture.width - aside, x)), y: Math.max(down, y) });
}

const inPixels = (length: number): string => `${length.toFixed(1)}px`;
