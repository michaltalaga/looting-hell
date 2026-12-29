import type { CursorShape } from "../../domain/model/cursorInPixels";

/** How a piece fits any size: nine parts whose corners stay and whose edges and middle stretch, scaled as a whole, or at its own size. A sign is no frame: it is a small picture that stands for something, shown by itself (`signIcon`). */
export type PieceScaling = "nine-slice" | "whole" | "fixed" | "sign";

/** One piece of a warband's UI kit, such as its window frame, as the editor made it of the warband's materials. */
export interface KitPiece {
  readonly scaling: PieceScaling;
  /** Its picture's size in pixels, and its corners', counted from the picture's edge. */
  readonly width: number;
  readonly height: number;
  readonly cornerWidth: number;
  readonly cornerHeight: number;
  /** How far its picture goes past the edge of what wears it, in pixels: its torn edge and its shadow. */
  readonly reach: number;
  /** Its own plain colour, or null when it has none. */
  readonly paper: string | null;
  /** The colours to write in on it, its text and what stands out in it, or null to keep the game's own. */
  readonly ink: string | null;
  readonly accent: string | null;
  /** Where in its picture a cursor points, in pixels; null for what points at nothing. */
  readonly tip: { readonly x: number; readonly y: number } | null;
  /** Where each of its looks is: `normal`, and those it has of `hover`, `pressed` and `disabled`. */
  readonly looks: ReadonlyMap<string, string>;
}

/** A warband's pieces, by component id; a component it has none of keeps the game's own look. */
export type UiKit = ReadonlyMap<string, KitPiece>;

/** Where the screens find a warband's UI kit, by the warband type's id. */
export interface UiKits {
  kitFor(warband: string): Promise<UiKit>;
}

/** These kits, and for a warband that has none that of another. */
export function orKitOf(standIn: string, kits: UiKits): UiKits {
  return {
    kitFor: async (warband) => {
      const own = await kits.kitFor(warband);
      return own.size > 0 ? own : kits.kitFor(standIn);
    },
  };
}

/** How the pieces that buttons wear are named: `button-` and what a click does (`button.ts`). */
const BUTTON_PIECES = "button-";

/** Only the buttons of these kits. */
export function onlyButtons(kits: UiKits): UiKits {
  return { kitFor: async (warband) => new Map([...(await kits.kitFor(warband))].filter(([id]) => id.startsWith(BUTTON_PIECES))) };
}

/** These kits, each with the buttons of another for those it lacks. */
export function withButtonsOf(standIn: string, kits: UiKits): UiKits {
  return { kitFor: async (warband) => new Map([...(await onlyButtons(kits).kitFor(standIn)), ...(await kits.kitFor(warband))]) };
}

/** The pieces that are the mouse's cursor (`cursor/`), one for each of its shapes. */
export const CURSOR_PIECES: Readonly<Record<CursorShape, string>> = { arrow: "cursor", hand: "cursor-hand", strike: "cursor-strike", shoot: "cursor-shoot" };

/** The class of a screen whose kit has signs: it shows them where another has words. */
const WITH_SIGNS = "with-signs";

/** Pieces are made at twice the size they are drawn, so they stay sharp on fine screens. */
const PIXELS_PER_CSS_PIXEL = 2;

/** The class that turns a piece on, and the variables its rules read: each of its looks as a whole `border-image`, its plain colour and its inks. */
export function kitStyle(kit: UiKit): { readonly classes: readonly string[]; readonly variables: Readonly<Record<string, string>> } {
  const variables: Record<string, string> = {};
  const signs = [...kit].filter(([, { scaling }]) => scaling === "sign");
  for (const [id, piece] of signs) {
    for (const [look, url] of piece.looks) variables[`--${id}-${look}`] = `url("${url}")`;
  }
  /** What fits round something; a piece that keeps its own size, a cursor, isn't worn by the screens. */
  const frames = [...kit].filter(([, { scaling }]) => scaling !== "fixed" && scaling !== "sign");
  for (const [id, piece] of frames) {
    for (const [look, url] of piece.looks) variables[`--kit-${id}-${look}`] = borderImage(piece, url);
    if (piece.paper) variables[`--kit-${id}-paper`] = piece.paper;
    if (piece.ink) variables[`--kit-${id}-ink`] = piece.ink;
    if (piece.accent) variables[`--kit-${id}-accent`] = piece.accent;
  }
  return { classes: [...frames.map(([id]) => `kit-${id}`), ...(signs.length > 0 ? [WITH_SIGNS] : [])], variables };
}

/** A look of a piece as the browser draws it round what wears it, over its edge by the piece's reach. A piece without corners is all middle, so it is scaled whole. */
function borderImage({ cornerWidth, cornerHeight, reach }: KitPiece, url: string): string {
  const px = (pixels: number) => `${pixels / PIXELS_PER_CSS_PIXEL}px`;
  return `url("${url}") ${cornerHeight} ${cornerWidth} fill / ${px(cornerHeight)} ${px(cornerWidth)} / ${px(reach)} stretch`;
}

/**
 * Dresses an element's screens in the UI kit of the warband asked for: sets its classes and variables
 * once the kit is read, and takes them off for another warband or none. A kit that can't be read
 * leaves the game's own look.
 */
export class UiKitDresser {
  private readonly element: HTMLElement;
  private readonly kits: UiKits;
  private warband: string | null = null;
  private worn: ReturnType<typeof kitStyle> = { classes: [], variables: {} };

  constructor(element: HTMLElement, kits: UiKits) {
    this.element = element;
    this.kits = kits;
  }

  /** Wears the warband's kit; asking for the one already worn or being read does nothing. */
  async wear(warband: string | null): Promise<void> {
    if (warband === this.warband) return;
    this.warband = warband;
    const kit = warband === null ? new Map<string, KitPiece>() : await this.kits.kitFor(warband).catch(() => new Map<string, KitPiece>());
    if (this.warband !== warband) return;
    this.takeOff();
    this.worn = kitStyle(kit);
    this.element.classList.add(...this.worn.classes);
    for (const [name, value] of Object.entries(this.worn.variables)) this.element.style.setProperty(name, value);
  }

  private takeOff(): void {
    this.element.classList.remove(...this.worn.classes);
    for (const name of Object.keys(this.worn.variables)) this.element.style.removeProperty(name);
  }
}
