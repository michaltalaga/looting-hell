import type { Spot } from "../../space/spot";
import type { Covering, LaidAt, LaidPiece, Layer } from "../../ui/layer";
import type { Piece } from "../../ui/piece";
import { coverSpots } from "../coverings";
import { el } from "../elements";
import { drawnOnPage } from "./pageSurface";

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
    return { put: (at) => put(element, at), show, take };
  }

  cover(piece: Piece): Covering {
    const { element, show, take } = on(this.coverings, piece);
    return {
      over(spots: readonly Spot[], light: number, order: number) {
        if (!coverSpots(element, spots)) return;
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

  setShown(isShown: boolean): void {
    this.element.hidden = !isShown;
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
  style.transform = edge ? `translateY(${inPixels(y)})` : `translate(${inPixels(x)}, ${inPixels(y)}) translate(-50%, -100%)`;
  style.zIndex = String(order);
}

const inPixels = (length: number): string => `${length.toFixed(1)}px`;
