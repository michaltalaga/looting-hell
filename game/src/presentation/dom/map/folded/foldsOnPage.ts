import type { FoldArt, Parcel, Wax } from "./foldArt";

/** The parts of a map on the page that folds are laid on. */
export interface FoldingSheet {
  readonly sheet: HTMLElement;
  /** What of it lies open. */
  readonly open: HTMLElement;
  /** Where the traces of folds that are undone go, right over its picture. */
  readonly creases: HTMLElement;
  /** What is clicked to undo the fold it lies folded at, with the seal in it; null at the bottom of hell. */
  readonly seal: HTMLElement | null;
}

/** So many times as large as a seal is the relic that is pressed to it. */
const RELIC = 1.85;

/** Puts what is folded on the page, where it lies on a map. What `FoldArt` made is only copied, as the next map shows the same. */
export class FoldsOnPage {
  private readonly on: FoldingSheet;
  private readonly makeCanvas: (wide: number, high: number) => HTMLCanvasElement;
  /** What lies over the sheet now. */
  private over: HTMLElement | null = null;

  constructor(on: FoldingSheet, makeCanvas: (wide: number, high: number) => HTMLCanvasElement) {
    [this.on, this.makeCanvas] = [on, makeCanvas];
  }

  /** The sheet lies there folded at this fold, and with none folded any more it lies open to its end. */
  lieFolded(art: FoldArt, at: number, parcel: Parcel | null): void {
    const { lines } = art;
    const fold = lines.fold(at);
    this.opens(art, fold ? fold.foot - lines.rounded : lines.high);
    this.putOver(fold && parcel && this.laid(this.copyOf(parcel.lying), "parcel", art, -parcel.beside, fold.top - parcel.above));
    if (this.on.seal && fold) this.placed(this.on.seal, art, { x: 0, y: fold.top - lines.wax.over, wide: lines.wide, high: fold.foot - fold.top + lines.wax.over });
    this.on.creases.replaceChildren(...Array.from({ length: at }, (_, each) => this.traceOf(art, each)));
  }

  /** A picture of the panel lies over the sheet that hangs by this fold, which is `fold` down in it and `beside` from its side. */
  swings(art: FoldArt, at: number, { element, beside, fold }: { readonly element: HTMLCanvasElement; readonly beside: number; readonly fold: number }): void {
    const foot = art.lines.foot(at);
    this.opens(art, foot);
    this.putOver(this.laid(element, "swinging", art, -beside, foot - fold));
  }

  /** The seal of the fold it lies at, and beside it, not to be seen yet, the relic that breaks it: its picture is taken as large as it is to be, and that takes a while. */
  pour(art: FoldArt, { lying, round }: Wax, relic: HTMLElement | null): void {
    const { seal } = this.on;
    if (relic && !relic.isConnected) seal?.append(relic);
    const large = `${Math.round(art.lines.wax.size * RELIC) * art.grain.size}px`;
    if (relic) Object.assign(relic.style, { width: large, height: large });
    seal?.querySelector(".hell-map-wax")?.remove();
    seal?.append(this.laid(this.copyOf(lying), "wax", art, Math.round((art.lines.wide - art.lines.wax.size) / 2) - round, -round));
  }

  private traceOf(art: FoldArt, at: number): HTMLElement {
    const { canvas, middle } = art.crease(at);
    return this.laid(this.copyOf(canvas), "crease", art, art.creaseEnds, art.lines.foot(at) - middle);
  }

  /** So much of the sheet lies open, in points of the look. */
  private opens({ lines }: FoldArt, high: number): void {
    this.on.sheet.style.setProperty("--open", String(high / lines.scale));
  }

  private putOver(over: HTMLElement | null): void {
    this.over?.remove();
    this.over = over;
    if (over) this.on.open.after(over);
  }

  private laid(canvas: HTMLCanvasElement, name: string, art: FoldArt, x: number, y: number): HTMLElement {
    canvas.className = `hell-map-${name}`;
    canvas.setAttribute("aria-hidden", "true");
    return this.placed(canvas, art, { x, y, wide: canvas.width, high: canvas.height });
  }

  /** Puts something there, in points of the look: given in the map's own, so that it goes with that when the page gets another size. */
  private placed(element: HTMLElement, { lines: { scale } }: FoldArt, { x, y, wide, high }: { readonly x: number; readonly y: number; readonly wide: number; readonly high: number }): HTMLElement {
    for (const [side, points] of [["left", x], ["top", y], ["width", wide], ["height", high]] as const) element.style.setProperty(side, `calc(${points / scale} * var(--point))`);
    return element;
  }

  private copyOf(canvas: HTMLCanvasElement): HTMLCanvasElement {
    const copy = this.makeCanvas(canvas.width, canvas.height);
    copy.getContext("2d")?.drawImage(canvas, 0, 0);
    return copy;
  }
}
