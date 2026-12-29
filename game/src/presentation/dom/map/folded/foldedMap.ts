import type { Frames } from "../frames";
import { everyFrame } from "../frames";
import type { Hurry } from "../hurry";
import type { PaintTools } from "../../board/sheetDrawing";
import type { FoldArt, Parcel, Wax } from "./foldArt";
import type { FoldingSheet } from "./foldsOnPage";
import { FoldsOnPage } from "./foldsOnPage";
import type { Lie, OnTable } from "./longSheet";
import { LongSheet } from "./longSheet";
import { SealBreaking, WHEN } from "./sealBreaking";
import { LIES_STILL, risenAt, SLAPS } from "./swing";
import { SwingingPanel } from "./swingingPanel";

/** What a page folds a map up with. */
export interface FoldTools extends PaintTools, Frames {
  /** What is heard as the wax breaks, and as the skin slaps down on the table. */
  readonly sounds: { readonly wax: () => void; readonly skin: () => void };
}

/** How a map is folded. */
export interface HowFolded {
  /** So many folds are undone. */
  readonly at: number;
  /** One less if the last is only now to be, before the player's eyes. */
  readonly from: number;
  /** Whether the band knows what breaks the next seal. */
  readonly isKnown: boolean;
  /** The relic that does, if the band has it. */
  readonly relic: HTMLElement | null;
  /** How far down the map the deepest level of it begins, in the map's points. */
  readonly begins: number;
  /** The same of the level before, where that is what is seen until the fold is undone. */
  readonly began: number;
  /** How far the player had moved the map that lay there before. */
  readonly moved: number;
}

/** What a map shows of its folds at one size. */
interface Pieces {
  readonly art: FoldArt;
  /** The parcel that is still folded: before the fold is undone, and after. */
  readonly parcels: readonly [Parcel | null, Parcel | null];
  readonly wax: Wax | null;
}

/** It begins to be got ready what comes next only so many milliseconds after the map lies still. */
const ONCE_IT_LIES = 1100;

/** The part of one map that is folded up under its seal: it lies there, breaks open and swings down. */
export class FoldedMap {
  /** Kept once all of it can be seen, or can't be in a browser that draws nothing. */
  readonly isThere: Promise<void>;
  private readonly on: FoldingSheet & OnTable;
  private readonly page: FoldsOnPage;
  private readonly how: HowFolded;
  private readonly tools: FoldTools;
  private readonly artFor: (across: number) => FoldArt;
  private readonly long: LongSheet;
  private readonly tellThere: () => void;
  private across = 0;
  private pieces: Pieces | null = null;
  private isUndone: boolean;

  /** `artFor`: what draws folds on a map so many pixels wide. */
  constructor(on: FoldingSheet & OnTable, how: HowFolded, artFor: (across: number) => FoldArt, point: number, tools: FoldTools) {
    [this.on, this.how, this.artFor, this.tools] = [on, how, artFor, tools];
    this.isUndone = how.from === how.at;
    this.page = new FoldsOnPage(on, tools.makeCanvas);
    this.long = new LongSheet(on, point, tools, how.moved);
    ({ promise: this.isThere, resolve: this.tellThere } = Promise.withResolvers<void>());
    if (!tools.makeCanvas(1, 1).getContext("2d")) {
      this.isUndone = true;
      this.tellThere();
      return;
    }
    on.seal?.classList.toggle("folded-away", !this.isUndone);
    const observer = new ResizeObserver(() => void this.fit());
    observer.observe(on.sheet);
    observer.observe(on.table);
  }

  get moved(): number {
    return this.long.moved;
  }

  /** Has the fold swing down that was let go of; kept once it lies still. */
  begin(hurry: Hurry): Promise<void> {
    const { pieces } = this;
    if (this.isUndone || !pieces) return Promise.resolve();
    return this.swing(pieces, hurry).then(() => {
      this.isUndone = true;
      this.on.seal?.classList.remove("folded-away");
      this.lay();
    });
  }

  /** Has the relic pressed to the seal, over all that is in `place`; kept once the wax lets go of the fold. */
  async breakSeal(place: HTMLElement, hurry: Hurry): Promise<void> {
    const { on: { seal }, how: { at, relic }, tools } = this;
    if (!seal || !relic || tools.isStill()) return;
    // It may be clicked before all of it can be seen.
    await Promise.race([this.isThere.then(() => this.long.back(hurry)), new Promise<void>((resolve) => hurry.whenAsked(resolve))]);
    const { pieces } = this;
    if (!pieces?.wax || hurry.isAsked) return;
    const breaking = new SealBreaking({ wax: pieces.wax, broken: await pieces.art.broken(at), relic, grain: pieces.art.grain }, tools.makeCanvas);
    if (hurry.isAsked) return;
    const [lies, over] = [seal.querySelector(".hell-map-wax") ?? seal, place].map((each) => each.getBoundingClientRect()) as [DOMRect, DOMRect];
    breaking.layAt({ x: lies.left - over.left + lies.width / 2, y: lies.top - over.top + lies.height / 2 });
    place.append(breaking.element);
    seal.classList.add("breaking");
    return new Promise((resolve) => {
      let seconds = 0;
      const isOver = () => (breaking.element.remove(), resolve());
      hurry.whenAsked(isOver);
      const heard = once(tools.sounds.wax);
      breaking.show(0);
      everyFrame(tools, (passed) => {
        seconds += passed;
        if (hurry.isAsked || seconds >= WHEN.gone || !place.isConnected) {
          isOver();
          return false;
        }
        if (seconds >= WHEN.cracks) heard();
        if (seconds >= WHEN.letsGo) resolve();
        breaking.show(seconds);
        return true;
      });
    });
  }

  /** The panel swings on its fold, and the sheet, which gets longer by it, goes up as far as it has to. */
  private swing({ art }: Pieces, hurry: Hurry): Promise<void> {
    const { how: { from, at, begins, began }, tools } = this;
    const fold = art.lines.fold(from);
    if (!fold || tools.isStill() || hurry.isAsked) return Promise.resolve();
    return Promise.all([art.parcel(from), art.inside(from), art.wax(at, this.how.isKnown)]).then(([{ outside }, bare, wax]) => {
      const inside = this.sealed(art, bare, wax);
      const panel = new SwingingPanel({ outside, inside, crease: art.crease(from), creaseEnds: art.creaseEnds }, art.grain.isPixelArt, tools.makeCanvas);
      panel.show(0);
      this.page.swings(art, from, panel);
      const lies = [this.lie(art, from, began), this.lie(art, at, begins)] as const;
      return new Promise<void>((resolve) => {
        let seconds = 0;
        const heard = once(tools.sounds.skin);
        everyFrame(tools, (passed) => {
          seconds += passed;
          if (seconds >= SLAPS) heard();
          if (hurry.isAsked || seconds >= LIES_STILL || !this.on.sheet.isConnected) {
            resolve();
            return false;
          }
          panel.show(seconds);
          this.long.goesOver(...lies, risenAt(seconds));
          return true;
        });
      });
    });
  }

  /** The inside of a panel with the seal of the next fold on it. */
  private sealed(art: FoldArt, bare: HTMLCanvasElement, { lying, round }: Wax): HTMLCanvasElement {
    const next = art.lines.fold(this.how.at);
    if (!next) return bare;
    const sealed = this.tools.makeCanvas(bare.width, bare.height);
    const context = sealed.getContext("2d");
    context?.drawImage(bare, 0, 0);
    const { size, over } = art.lines.wax;
    context?.drawImage(lying, Math.round((bare.width - size) / 2) - round, bare.height - (next.foot - next.top) - over - round);
    return sealed;
  }

  /** Has all of it made as large as the page shows the map now. */
  private async fit(): Promise<void> {
    const across = this.on.sheet.clientWidth;
    if (across < 1) return;
    if (across === this.across) {
      if (this.isUndone) this.lay();
      return;
    }
    this.across = across;
    try {
      const pieces = await this.piecesOf(this.artFor(across));
      if (across !== this.across) return;
      this.pieces = pieces;
      this.lay();
      if (this.how.relic) setTimeout(() => across === this.across && this.on.sheet.isConnected && void pieces.art.getReady(this.how.at).catch(() => undefined), ONCE_IT_LIES);
    } catch (error) {
      console.warn("The map couldn't be folded", error);
      this.isUndone = true;
    }
    this.tellThere();
  }

  private async piecesOf(art: FoldArt): Promise<Pieces> {
    const { at, from, isKnown } = this.how;
    const parcel = async (fold: number) => (art.lines.fold(fold) ? art.parcel(fold) : null);
    const isSealed = art.lines.fold(at) !== null;
    const [before, after, wax] = await Promise.all([from === at ? null : parcel(from), parcel(at), isSealed ? art.wax(at, isKnown) : null, from === at ? null : art.inside(from)]);
    return { art, parcels: [before, after], wax };
  }

  /** Has it lie still, folded at the fold it is at now. */
  private lay(): void {
    const { pieces, isUndone, how: { at, from, begins, began } } = this;
    if (!pieces) return;
    const { art, parcels: [before, after], wax } = pieces;
    this.page.lieFolded(art, isUndone ? at : from, isUndone ? after : before);
    if (isUndone && wax) this.page.pour(art, wax, this.how.relic);
    this.long.lies(isUndone ? this.lie(art, at, begins) : this.lie(art, from, began));
  }

  /** How long the sheet is with so many folds undone, in the page's pixels, and where the deepest level on it begins. */
  private lie({ lines, grain: { size } }: FoldArt, at: number, begins: number): Lie {
    return { foot: lines.foot(at) * size, begins: lines.points(begins) * size };
  }
}

function once(call: () => void): () => void {
  let isCalled = false;
  return () => {
    if (!isCalled) call();
    isCalled = true;
  };
}
