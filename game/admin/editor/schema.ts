import type { JsonObject } from "./json.ts";

/**
 * What the editor knows about content comes only from these descriptions, which a game's
 * provider gives. The editor holds no game's fields, so another game plugs in its own.
 */
interface FieldBase {
  /** The key the value is stored under in its object. */
  readonly key: string;
  readonly label: string;
}

export interface TextField extends FieldBase {
  readonly kind: "text";
  /** A paragraph rather than a line. */
  readonly long?: boolean;
  /** Shown but never changed, such as an id that saved games refer to. */
  readonly readOnly?: boolean;
}

export interface NumberField extends FieldBase {
  readonly kind: "number";
  readonly min: number;
  readonly max: number;
}

export interface BooleanField extends FieldBase {
  readonly kind: "boolean";
}

/** One of a fixed set of values, such as a shape a tool knows how to make. */
export interface ChoiceField extends FieldBase {
  readonly kind: "choice";
  readonly options: readonly Option[];
}

/** A value offered in a list, and the words that name it. */
export interface Option {
  readonly id: string;
  readonly label: string;
}

/** A colour, as `#rrggbb`. An optional one can be turned off, which is stored as null. */
export interface ColorField extends FieldBase {
  readonly kind: "color";
  readonly optional?: boolean;
}

/** One id of a record in another collection. */
export interface RefField extends FieldBase {
  readonly kind: "ref";
  readonly collection: string;
  /** Only the records that hold this value at this key, such as parts worn on the head. */
  readonly where?: { readonly key: string; readonly value: string };
  /** The words for no record, stored as null. Without them a reference must name something. */
  readonly none?: string;
  /** Values offered besides the records, first, such as "No head". */
  readonly extra?: readonly Option[];
}

/** Ids of records in another collection, stored as plain ids, or as objects that carry the id under `objectKey`. */
export interface RefsField extends FieldBase {
  readonly kind: "refs";
  readonly collection: string;
  readonly objectKey?: string;
}

/** One id of an item in a list of the same record, such as one of the warband's own fighter types. */
export interface SiblingRefField extends FieldBase {
  readonly kind: "siblingRef";
  readonly list: string;
}

/** A list of words, such as names. */
export interface TextsField extends FieldBase {
  readonly kind: "texts";
}

/** An object whose fields are always there, such as a fighter's stats. */
export interface GroupField extends FieldBase {
  readonly kind: "group";
  readonly fields: readonly Field[];
}

/** A list of objects, each edited like a record, such as a warband's fighter types. */
export interface ListField extends FieldBase {
  readonly kind: "list";
  /** What one item is called, as in "Add a fighter type". */
  readonly itemLabel: string;
  readonly item: RecordSchema;
}

export type Field = TextField | NumberField | BooleanField | ChoiceField | ColorField | RefField | RefsField | SiblingRefField | TextsField | GroupField | ListField;

export interface RecordSchema {
  readonly fields: readonly Field[];
  /** The key of the text that names a record or an item. */
  readonly titleKey: string;
  /** A new record or item with the name given, and an id none of those already there has. */
  blank(existing: readonly JsonObject[], name: string): JsonObject;
}

/** A kind of content, such as warbands or equipment. Each record has a string `id`. */
export interface Collection {
  readonly id: string;
  readonly label: string;
  /** What one record is called, as in "Add an ability". */
  readonly itemLabel: string;
  readonly schema: RecordSchema;
  /** Whether the editor may add records: only where the game picks a new one up without code. */
  readonly canAdd: boolean;
}

/** Every item of one list, across all records of a collection, in one table: fighter types side by side. */
export interface Comparison {
  readonly id: string;
  readonly label: string;
  readonly collection: string;
  /** The key of the list field whose items are the rows. */
  readonly list: string;
  /** The columns: keys inside an item, with dots into groups (`stats.move`). */
  readonly columns: readonly string[];
}

/** All content, by collection id, as the editor holds it now. */
export type ContentSnapshot = ReadonlyMap<string, readonly JsonObject[]>;

/** The game's own checks, such as references to things that don't exist. Content with problems isn't saved. */
export interface ContentCheck {
  problems(content: ContentSnapshot): readonly string[];
}

/** Everything a game gives the editor. */
export interface EditorContent {
  readonly title: string;
  readonly collections: readonly Collection[];
  readonly comparisons: readonly Comparison[];
  readonly check: ContentCheck;
}

/** The field a dotted path names inside a schema, such as `stats.move`. */
export function fieldAt(schema: RecordSchema, path: string): Field | undefined {
  const [head, ...rest] = path.split(".");
  const field = schema.fields.find((candidate) => candidate.key === head);
  if (rest.length === 0 || !field) return field;
  if (field.kind === "group") return fieldAt({ ...schema, fields: field.fields }, rest.join("."));
  if (field.kind === "list") return fieldAt(field.item, rest.join("."));
  return undefined;
}
