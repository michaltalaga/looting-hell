/**
 * A gallery of reference pictures, such as public domain paintings kept as concept art. The pictures
 * and the kinds they are sorted into are data, in a catalogue beside the files: the gallery knows no game.
 */
export interface Catalogue {
  readonly kinds: readonly PictureKind[];
  readonly pictures: readonly Picture[];
}

/** A group of pictures that can be shown on its own, such as whole scenes or single characters. */
export interface PictureKind {
  readonly id: string;
  readonly label: string;
}

/** One picture: its file beside the catalogue, what it shows, who made it and when, and where it came from. */
export interface Picture {
  readonly file: string;
  readonly title: string;
  readonly artist: string;
  readonly made: string;
  readonly kind: string;
  /** The page the picture was taken from, which says why it is free to use. */
  readonly source: string;
  readonly licence: string;
}

/** The catalogue, or what is wrong with it. */
export type CatalogueReading = { readonly catalogue: Catalogue } | { readonly problems: readonly string[] };

/** A picture's file is a plain name beside the catalogue, so a request can never reach outside its folder. */
export const PICTURE_FILE = /^[a-z0-9][a-z0-9-]*\.(?:jpg|png|webp)$/;

const KIND_KEYS = ["id", "label"] as const;
const PICTURE_KEYS = ["file", "title", "artist", "made", "kind", "source", "licence"] as const;

/** Reads a catalogue from its JSON, checking every picture names a kind the catalogue has and a file of its own. */
export function readCatalogue(json: unknown): CatalogueReading {
  if (!isObject(json) || !Array.isArray(json["kinds"]) || !Array.isArray(json["pictures"])) return { problems: ["The catalogue must hold a list of kinds and a list of pictures"] };
  const problems: string[] = [];
  const kinds: PictureKind[] = [];
  for (const [index, kind] of json["kinds"].entries()) {
    if (hasTexts(kind, KIND_KEYS)) kinds.push(kind);
    else problems.push(`Kind ${index + 1} needs ${KIND_KEYS.join(" and ")}`);
  }
  const kindIds = new Set(kinds.map((kind) => kind.id));
  const pictures: Picture[] = [];
  for (const [index, picture] of json["pictures"].entries()) {
    if (!hasTexts(picture, PICTURE_KEYS)) {
      problems.push(`Picture ${index + 1} needs ${PICTURE_KEYS.join(", ")}`);
      continue;
    }
    if (!PICTURE_FILE.test(picture.file)) problems.push(`${picture.file} isn't a plain lower-case file name`);
    if (pictures.some((earlier) => earlier.file === picture.file)) problems.push(`${picture.file} is listed twice`);
    if (!kindIds.has(picture.kind)) problems.push(`${picture.file} is of a kind the catalogue doesn't have: ${picture.kind}`);
    pictures.push(picture);
  }
  return problems.length > 0 ? { problems } : { catalogue: { kinds, pictures } };
}

/** The pictures of one kind, or all of them when no kind is chosen, in the catalogue's order. */
export function picturesOfKind(catalogue: Catalogue, kind: string | null): readonly Picture[] {
  return kind === null ? catalogue.pictures : catalogue.pictures.filter((picture) => picture.kind === kind);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasTexts<K extends string>(value: unknown, keys: readonly K[]): value is Record<K, string> {
  return isObject(value) && keys.every((key) => typeof value[key] === "string" && value[key] !== "");
}
