import type { Spot } from "../../space/spot";
import type { Covering, LaidAt, LaidPiece, Layer } from "../../ui/layer";
import type { Piece } from "../../ui/piece";
import type { Size } from "../../ui/wholeIn";
import { wholeIn } from "../../ui/wholeIn";
import { coverSpots } from "../coverings";
import { el } from "../elements";
import { drawnOnPage } from "./pageSurface";

/** What lies over a picture on a page: each piece an element of its own, moved with what it belongs to (`view.css`, `coverings.css`). */
export class PageLayer implements Layer {
  readonly element: HTMLElement;
  /** All that covers a thing, under everything laid and drawn as one: where two things are lit, one before the other, the light is no stronger. */
  private readonly coverings = el("div", { className: "coverings" });
  /** What becomes of the size a piece was measured at once it has another, as one that goes on changing by itself may. */
  private readonly measured = new Map<Element, () => void>();
  private readonly sizes = "ResizeObserver" in window ? new ResizeObserver((resized) => resized.forEach(({ target }) => this.measured.get(target)?.())) : null;

  constructor() {
    this.element = el("div", { className: "view-overlay" }, this.coverings);
  }

  lay(piece: Piece): LaidPiece {
    const { element, show, take } = on(this.element, piece);
    let size: Size | null = null;
    const measure = () => {
      this.measured.set(element, () => (size = null));
      this.sizes?.observe(element);
      return { width: element.offsetWidth, height: element.offsetHeight };
    };
    const takes = () => (size ??= measure());
    return {
      get takes() {
        return takes();
      },
      put(at) {
        put(element, at);
        if (at?.within) element.style.transform = standingOn(wholeIn(at.within, at.spot, takes()));
      },
      show(now) {
        show(now);
        size = null;
      },
      take: () => {
        this.measured.delete(element);
        this.sizes?.unobserve(element);
        take();
      },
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
  const { spot: { x, y }, size, edge, order, lift } = at;
  if (edge) element.dataset["edge"] = edge;
  if (size) {
    style.width = inPixels(size.width);
    style.height = inPixels(size.height);
  }
  style.transform = edge ? `translateY(${inPixels(y)})` : standingOn({ x, y });
  style.zIndex = String(order);
  // A property of its own, so that a style may have it go up smoothly while all of it follows what it is over at once.
  style.translate = lift ? `0 ${inPixels(-lift)}` : "";
}

/** Has the middle of its foot on this spot. */
const standingOn = ({ x, y }: Spot): string => `translate(${inPixels(x)}, ${inPixels(y)}) translate(-50%, -100%)`;

const inPixels = (length: number): string => `${length.toFixed(1)}px`;
