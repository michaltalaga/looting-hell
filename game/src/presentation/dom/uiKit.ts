/** How a piece fits any size: nine parts whose corners stay, scaled as a whole, or at its own size. */
export type PieceScaling = "nine-slice" | "whole" | "fixed";

/** One piece of an art theme's UI kit, such as its window frame, as the editor made it. */
export interface KitPiece {
  readonly scaling: PieceScaling;
  /** Its size in pixels, and how far its corners reach in from each side. */
  readonly width: number;
  readonly height: number;
  readonly border: number;
  /** The colour text is written in on it, or null to keep the game's own. */
  readonly ink: string | null;
  /** Where each of its looks is: `normal`, and those it has of `hover`, `pressed` and `disabled`. */
  readonly looks: ReadonlyMap<string, string>;
}

/** An art theme's pieces, by component id; a component it has none of keeps the game's own look. */
export type UiKit = ReadonlyMap<string, KitPiece>;

/** Where the screens find an art theme's UI kit. */
export interface UiKits {
  kitFor(artTheme: string): Promise<UiKit>;
}

/** Pieces are made at twice the size they are drawn, so they stay sharp on fine screens. */
const PIXELS_PER_CSS_PIXEL = 2;

/** The class that turns a piece on, and the variables its rules read: its pictures, where to cut them, how wide its edges are drawn, its ink. */
export function kitStyle(kit: UiKit): { readonly classes: readonly string[]; readonly variables: Readonly<Record<string, string>> } {
  const variables: Record<string, string> = {};
  for (const [id, piece] of kit) {
    for (const [look, url] of piece.looks) variables[`--kit-${id}-${look}`] = `url("${url}")`;
    variables[`--kit-${id}-slice`] = String(piece.border);
    variables[`--kit-${id}-edge`] = `${piece.border / PIXELS_PER_CSS_PIXEL}px`;
    if (piece.ink) variables[`--kit-${id}-ink`] = piece.ink;
  }
  return { classes: [...kit.keys()].map((id) => `kit-${id}`), variables };
}

/**
 * Dresses an element's screens in the UI kit of the art theme asked for: sets its classes and
 * variables once the kit is read, and takes them off for another theme or none. A kit that can't be
 * read leaves the game's own look.
 */
export class UiKitDresser {
  private readonly element: HTMLElement;
  private readonly kits: UiKits;
  private artTheme: string | null = null;
  private worn: ReturnType<typeof kitStyle> = { classes: [], variables: {} };

  constructor(element: HTMLElement, kits: UiKits) {
    this.element = element;
    this.kits = kits;
  }

  /** Wears the art theme's kit; asking for the one already worn or being read does nothing. */
  async wear(artTheme: string | null): Promise<void> {
    if (artTheme === this.artTheme) return;
    this.artTheme = artTheme;
    const kit = artTheme === null ? new Map<string, KitPiece>() : await this.kits.kitFor(artTheme).catch(() => new Map<string, KitPiece>());
    if (this.artTheme !== artTheme) return;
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
