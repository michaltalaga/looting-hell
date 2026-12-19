import { NO_CAMP_ART } from "./campArt";
import type { CampArt, CampArts, PaintedBuilding, PaintedGround } from "./campArt";
import { GROUND_PIECE } from "./campPlan";
import type { CampPlan, CampPlot, ScenePoint } from "./campPlan";

/** A made piece's files: its picture, what the game is told about it, and a building's 3D model. */
const PIECE_FILES = { note: "piece.json", picture: "picture.webp", model: "building.glb" } as const;

/** The camp art bundled with the game, as found by file: notes, pictures and models, by their paths, which end in `<warband>/<piece>/<file>`. */
export interface CampArtFiles {
  readonly notes: Readonly<Record<string, unknown>>;
  readonly pictures: Readonly<Record<string, string>>;
  readonly models: Readonly<Record<string, string>>;
}

/**
 * Camp art bundled with the game, as the content editor made it: each warband's painted ground
 * (`<warband>/camp-ground/piece.json` and `picture.webp`), each building painted
 * (`<warband>/<building>/piece.json` and `picture.webp`) and as a 3D model (`<warband>/<building>/building.glb`).
 * A note the game can't read leaves its piece out, so the camp draws a stand-in.
 */
export class BundledCampArt implements CampArts {
  private readonly arts = new Map<string, CampArt>();

  constructor(files: CampArtFiles) {
    const [notes, pictures, models] = [byPiece(files.notes), byPiece(files.pictures), byPiece(files.models)];
    for (const warband of new Set([...notes.keys(), ...models.keys()])) {
      this.arts.set(warband, artOf(notes.get(warband) ?? new Map(), pictures.get(warband) ?? new Map(), models.get(warband) ?? new Map()));
    }
  }

  artFor(warbandType: string): CampArt {
    return this.arts.get(warbandType) ?? NO_CAMP_ART;
  }
}

type Pieces<T> = ReadonlyMap<string, ReadonlyMap<string, T>>;

/** One warband's camp art from its files, by piece, then file name. */
function artOf(notes: Pieces<unknown>, pictures: Pieces<string>, models: Pieces<string>): CampArt {
  const ground = groundOf(notes.get(GROUND_PIECE)?.get(PIECE_FILES.note), pictures.get(GROUND_PIECE)?.get(PIECE_FILES.picture));
  const buildings = new Map([...notes].flatMap(([piece, byFile]) => {
    const building = piece === GROUND_PIECE ? null : buildingOf(byFile.get(PIECE_FILES.note), pictures.get(piece)?.get(PIECE_FILES.picture));
    return building ? [[piece, building] as const] : [];
  }));
  const modelUrls = new Map([...models].flatMap(([piece, byFile]) => {
    const url = byFile.get(PIECE_FILES.model);
    return url ? [[piece, url] as const] : [];
  }));
  return { ground, buildings, models: modelUrls };
}

/** Files by warband, then piece, then file name, from paths ending in `<warband>/<piece>/<file>`. */
function byPiece<T>(files: Readonly<Record<string, T>>): Map<string, Map<string, Map<string, T>>> {
  const out = new Map<string, Map<string, Map<string, T>>>();
  for (const [path, value] of Object.entries(files)) {
    const [warband, piece, file] = path.split("/").slice(-3);
    if (!warband || !piece || !file) continue;
    const pieces = out.get(warband) ?? new Map<string, Map<string, T>>();
    const byFile = pieces.get(piece) ?? new Map<string, T>();
    pieces.set(piece, byFile.set(file, value));
    out.set(warband, pieces);
  }
  return out;
}

function groundOf(note: unknown, url: string | undefined): PaintedGround | null {
  if (!url || !isObject(note)) return null;
  const plan = planOf(note["plan"]);
  return plan ? { url, plan } : null;
}

function buildingOf(note: unknown, url: string | undefined): PaintedBuilding | null {
  if (!url || !isObject(note)) return null;
  const { width, height, footX, footY } = note;
  if (!isCount(width) || !isCount(height) || !isShare(footX) || !isShare(footY)) return null;
  return { url, width, height, footX, footY };
}

function planOf(value: unknown): CampPlan | null {
  if (!isObject(value)) return null;
  const { aspect, horizon, plots, fire } = value;
  if (!isPositive(aspect) || !isShare(horizon) || !isPoint(fire) || !Array.isArray(plots) || !plots.every(isPlot)) return null;
  return { aspect, horizon, plots, fire: { x: fire.x, y: fire.y } };
}

function isPlot(value: unknown): value is CampPlot {
  return isPoint(value) && typeof value["id"] === "string" && isShare(value["width"]);
}

function isPoint(value: unknown): value is ScenePoint & Record<string, unknown> {
  return isObject(value) && isShare(value["x"]) && isShare(value["y"]);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isShare(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 1;
}

function isPositive(value: unknown): value is number {
  return typeof value === "number" && value > 0;
}
