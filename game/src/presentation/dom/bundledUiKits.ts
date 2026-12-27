import type { KitPiece, PieceScaling, UiKit, UiKits } from "./uiKit";

const NOTE_FILE = "piece.json";
const PICTURE_EXTENSION = ".webp";
const SCALINGS: readonly PieceScaling[] = ["nine-slice", "whole", "fixed"];

/**
 * UI kits bundled with the game: the pieces' notes and pictures, by their paths, which end in
 * `<warband>/<component>/piece.json` and `<warband>/<component>/<look>.webp`.
 */
export class BundledUiKits implements UiKits {
  private readonly kits = new Map<string, Map<string, KitPiece>>();

  constructor(notes: Readonly<Record<string, unknown>>, pictures: Readonly<Record<string, string>>) {
    const urls = new Map(Object.entries(pictures).map(([path, url]) => [path.split("/").slice(-3).join("/"), url]));
    for (const [path, note] of Object.entries(notes)) {
      const [warband, component, file] = path.split("/").slice(-3);
      if (!warband || !component || file !== NOTE_FILE) continue;
      const piece = pieceOf(note, (look) => urls.get(`${warband}/${component}/${look}${PICTURE_EXTENSION}`));
      if (!piece) continue;
      const kit = this.kits.get(warband) ?? new Map<string, KitPiece>();
      this.kits.set(warband, kit.set(component, piece));
    }
  }

  kitFor(warband: string): Promise<UiKit> {
    return Promise.resolve(this.kits.get(warband) ?? new Map());
  }
}

/** A piece from its note, with only the looks that have a picture; null when the note is not one the game can use. */
function pieceOf(note: unknown, urlOf: (look: string) => string | undefined): KitPiece | null {
  if (!isObject(note)) return null;
  const { scaling, width, height, cornerWidth, cornerHeight, reach, paper, ink, accent, tip, looks } = note;
  if (!SCALINGS.includes(scaling as PieceScaling) || !isCount(width) || !isCount(height) || !isCount(cornerWidth) || !isCount(cornerHeight) || !isCount(reach) || !Array.isArray(looks)) return null;
  const pictures = looks.flatMap((look): [string, string][] => {
    const url = typeof look === "string" ? urlOf(look) : undefined;
    return url && typeof look === "string" ? [[look, url]] : [];
  });
  if (!pictures.some(([look]) => look === "normal")) return null;
  return {
    scaling: scaling as PieceScaling,
    width,
    height,
    cornerWidth,
    cornerHeight,
    reach,
    paper: colourOf(paper),
    ink: colourOf(ink),
    accent: colourOf(accent),
    tip: placeOf(tip),
    looks: new Map(pictures),
  };
}

function colourOf(value: unknown): string | null {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : null;
}

function placeOf(value: unknown): KitPiece["tip"] {
  const [x, y] = Array.isArray(value) ? value : [];
  return isCount(x) && isCount(y) ? { x, y } : null;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}
