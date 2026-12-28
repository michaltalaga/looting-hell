import type { Json } from "../../json.ts";
import type { Path } from "../../paths.ts";
import type { Field, Place, RecordSchema } from "../../schema.ts";
import type { EditTarget } from "../editTarget.ts";

/** Where a field is drawn: the record edited, the path to its value, and the object it is in. */
export interface FieldSpot {
  readonly target: EditTarget;
  readonly path: Path;
  readonly place: Place;
}

/** Makes the one input that sets a value, bound to it. */
export type ValueInput = (target: EditTarget, path: Path) => HTMLElement;

/** What a field that holds other fields asks of them, whatever kinds they are. */
export interface InnerFields {
  /** A field's plainest value, for an object that has none there yet. */
  blank(field: Field): Json;
  /** What sets a field's value where one input does; null for any other. */
  input(field: Field): ValueInput | null;
  /** A field as a page shows it. */
  editor(field: Field, spot: FieldSpot): HTMLElement;
  /** Those of these fields that show now, of the object at the path. */
  editors(fields: readonly Field[], target: EditTarget, path: Path): readonly HTMLElement[];
  /** All of an item's fields, laid out as on a page of its own. */
  ofItem(schema: RecordSchema, target: EditTarget, path: Path): readonly HTMLElement[];
}

/**
 * What the editor does with the fields of one kind, such as numbers. A new kind is one of these, with its line in
 * `FIELD_KINDS` and its description in the schema's `FieldKinds`: nothing else asks what kind a field is to draw it.
 */
export interface FieldKind<Kind extends Field> {
  /** The plainest value, for a record that has none there yet. */
  blank(field: Kind, inner: InnerFields): Json;
  /** The field on a page, under its label. */
  editor(field: Kind, spot: FieldSpot, inner: InnerFields): HTMLElement;
  /** The one input that sets its value, which a table shows too; a kind that takes more than one has none. */
  readonly input?: (field: Kind, target: EditTarget, path: Path) => HTMLElement;
  /** Its value in words, in a table where no input sets it; without this, what is stored. */
  readonly inWords?: (field: Kind, value: Json | undefined, target: EditTarget) => string;
  /** A table sorted by it begins with the greatest. */
  readonly greatestFirst?: boolean;
}
