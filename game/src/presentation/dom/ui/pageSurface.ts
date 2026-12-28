import type { Child, Piece } from "../../ui/piece";
import type { Surface } from "../../ui/surface";
import { focusOn } from "../elements";
import { Contents } from "./contents";
import type { Drawer, Drawers, Drawn, DrawnWith } from "./drawn";
import { drawButton } from "./kinds/button";
import { drawDialog } from "./kinds/dialog";
import { drawDrawing } from "./kinds/drawing";
import { drawEntry } from "./kinds/entry";
import { drawFold } from "./kinds/fold";
import { drawCheckbox, drawSlider } from "./kinds/inputs";
import { drawLink } from "./kinds/link";
import { drawLive } from "./kinds/live";
import { drawOver } from "./kinds/over";
import { drawPart } from "./kinds/part";
import { drawDoll, drawIcon, drawImage, drawPicture } from "./kinds/pictures";
import { drawTray } from "./kinds/tray";

/** What draws each kind of piece on a page: a new kind is a line here. */
const DRAWERS: Drawers = {
  part: drawPart,
  button: drawButton,
  link: drawLink,
  slider: drawSlider,
  checkbox: drawCheckbox,
  image: drawImage,
  icon: drawIcon,
  picture: drawPicture,
  doll: drawDoll,
  drawing: drawDrawing,
  fold: drawFold,
  entry: drawEntry,
  over: drawOver,
  tray: drawTray,
  dialog: drawDialog,
  live: drawLive,
};

const PAGE: DrawnWith = {
  holding: (element) => new Contents(element, PAGE.draw),
  draw: (piece) => (DRAWERS[piece.kind] as Drawer<typeof piece.kind>)(piece as never, PAGE) as Drawn<Piece>,
};

/** A piece drawn by itself, for whoever puts it on the page. */
export const drawnOnPage = (piece: Piece): Drawn<Piece> => PAGE.draw(piece);

/** A piece as an element of its own, for a screen that isn't made of pieces yet. It goes on showing what changes by itself for as long as the page is there. */
export function elementOf(piece: Piece): HTMLElement {
  return PAGE.draw(piece).nodes[0] as HTMLElement;
}

/** Pieces drawn as elements of a web page, inside this one. */
export class PageSurface implements Surface {
  private readonly host: HTMLElement;
  private readonly contents: Contents;
  /** What is to be shown next, while something else is being put on the page: what comes or goes there may ask for that. */
  private next: readonly Child[] | null = null;
  private isShowing = false;

  constructor(host: HTMLElement) {
    this.host = host;
    this.contents = new Contents(host, PAGE.draw);
  }

  show(...pieces: readonly Child[]): void {
    this.next = pieces;
    if (this.isShowing) return;
    this.isShowing = true;
    try {
      while (this.next) {
        const now = this.next;
        this.next = null;
        this.contents.show(now);
      }
    } finally {
      this.isShowing = false;
    }
  }

  get focused(): string | null {
    const active = this.host.ownerDocument.activeElement;
    return active && this.host.contains(active) ? active.getAttribute("data-focus") : null;
  }

  focusOn(key: string): void {
    focusOn(this.host, key);
  }

  remove(): void {
    this.show();
  }
}
