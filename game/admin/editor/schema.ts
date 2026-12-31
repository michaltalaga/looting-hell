import type { FactoryGrid } from "./grids.ts";
import { idOf, isJsonObject, textOf } from "./json.ts";
import type { Json, JsonObject } from "./json.ts";
import type { MenuEntry } from "./menu.ts";

/** What decides whether a field or a choice is there: another field that holds one of these values, or anything at all where none are named, a box that is ticked among it. */
export interface Condition {
  /** The record's group which that field is in, such as the body a figure's clothes go on; beside the one it decides about when not given. */
  readonly in?: string;
  readonly key: string;
  readonly is?: readonly string[];
  /** Holds the other way round: while that field holds none of them, or nothing. */
  readonly not?: boolean;
}

/**
 * What the editor knows about content comes only from these descriptions, which a game's
 * provider gives. The editor holds no game's fields, so another game plugs in its own.
 */
interface FieldBase {
  /** The key the value is stored under in its object. */
  readonly key: string;
  readonly label: string;
  /** Shown only while this holds, as the fields of one way to make a model are. A hidden field keeps its value. */
  readonly shownWhen?: Condition;
  /** What it stands at in a record that says nothing of it, such as one made before the field was: for a choice or a colour, so that a new field needs no change to the records there are. */
  readonly unset?: Json;
  /** Kept out of sight under Advanced: a setting that tools or an LLM look after, which a person rarely changes. */
  readonly advanced?: boolean;
  /**
   * Kept with what it is for rather than among the record's fields, folded away there: "cover" with the
   * record's main picture (how it was drawn), "made" with the file made from the record (what it is made from).
   */
  readonly beside?: "cover" | "made";
  /** Kept in the file but never shown: a setting the game's code looks after alone, which nobody chooses in the editor. */
  readonly hidden?: boolean;
  /** A few words under the field on what it is for, where its name alone doesn't say. */
  readonly hint?: string;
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
  /** What a value is rounded to, such as 0.1 for tenths of a metre. Whole numbers when not given. */
  readonly step?: number;
  /**
   * A value worked out from the object that holds the field and the rest of the content, such as a price
   * from a fighter's numbers: offered beside the field as it changes, with a button that puts it in. The
   * field keeps what it holds until that is pressed.
   */
  readonly suggest?: (holder: JsonObject, content: ContentSnapshot) => number;
  /** Set by sliding between two ends, which these words name, rather than typed: for a value judged by eye, such as how stout a body is. */
  readonly slider?: { readonly low: string; readonly high: string };
}

export interface BooleanField extends FieldBase {
  readonly kind: "boolean";
}

/** One of a fixed set of values, such as a shape a tool knows how to make. */
export interface ChoiceField extends FieldBase {
  readonly kind: "choice";
  /** The first of those offered stands where one was chosen that isn't offered any more. */
  readonly options: readonly Choice[];
  /** Every choice in sight as a button, the one in use marked, rather than a list to open: for things tried on one after another. */
  readonly buttons?: boolean;
}

/** A value offered in a list, and the words that name it. */
export interface Option {
  readonly id: string;
  readonly label: string;
}

/** A choice among the ids of a type, each with its label, so that one added to the type can't be missing here. */
export const optionsOf = <Id extends string>(labels: Readonly<Record<Id, string>>): readonly Option[] => Object.entries<string>(labels).map(([id, label]) => ({ id, label }));

/** A choice, which may be offered only while something holds. */
export interface Choice extends Option {
  readonly offeredWhen?: Condition;
  /** Choosing nothing, such as no hat. */
  readonly empty?: boolean;
  /** What it is one kind of, such as the human that a woman and a man both are: among buttons, those of one kind stand together after its name. */
  readonly under?: string;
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
  /** Only the records this lets through, where one value of theirs doesn't tell, such as the weapons that take only one hand. */
  readonly offers?: (record: JsonObject, content: ContentSnapshot) => boolean;
  /** The words for no record, stored as null. Without them a reference must name something. */
  readonly none?: string;
  /** Values offered besides the records, first, such as "No head". */
  readonly extra?: readonly Option[];
  /** Every choice in sight as a button, the one in use marked, rather than a list to open. */
  readonly buttons?: boolean;
  /** A link beside it opens the record chosen, for one that is often looked at or changed from here. */
  readonly opens?: boolean;
}

/** Ids of records in another collection, stored as plain ids, or as objects that carry the id under `objectKey`. */
export interface RefsField extends FieldBase {
  readonly kind: "refs";
  readonly collection: string;
  readonly objectKey?: string;
  /**
   * Shown as parts, each under its own title, such as a fighter's weapons and the rest of its gear: each
   * part shows and offers only its own records, and they all keep the one list.
   */
  readonly parts?: readonly RefsPart[];
  /** A few words after a record's name on its chip, such as how often an ability can be used. */
  readonly note?: (record: JsonObject) => string | undefined;
}

/** The records of a collection that have a value at a key (`has` true), or those that don't. */
export interface RecordsWith {
  readonly key: string;
  readonly has: boolean;
}

/** One part of a field of references, such as the weapons among a fighter's equipment. */
export interface RefsPart {
  readonly label: string;
  readonly only: RecordsWith;
  /** Each record shown as a card with the numbers of its group field of this key, such as a weapon's, rather than as a chip; its name opens the record. */
  readonly cards?: string;
  /** Where the entry at a place in the list is, in a word or two after its name, such as the hand a weapon is in: worked out from the object that holds the list. */
  readonly whereabouts?: (index: number, holder: JsonObject, content: ContentSnapshot) => string | undefined;
}

/** One id of an item in a list of the same record, such as one of the warband's own fighter types. */
export interface SiblingRefField extends FieldBase {
  readonly kind: "siblingRef";
  readonly list: string;
}

/**
 * A file kept with the content's sources, such as a model to import or a picture to make one from:
 * stored as its path in the sources folder, or null for none.
 */
export interface FileField extends FieldBase {
  readonly kind: "file";
  /** The kinds of file it takes, by extension, such as `.glb`. */
  readonly accept: readonly string[];
  /** Shown as a picture. */
  readonly picture?: boolean;
  /**
   * The record's main picture, such as a warband's concept art: shown big at the top of its page, before
   * everything else, with a button that puts another there and the colours taken from it.
   */
  readonly cover?: boolean;
}

/** A list of words, such as names. */
export interface TextsField extends FieldBase {
  readonly kind: "texts";
  /** Shown folded under its title until opened, for a long list that isn't the first thing a page is for. */
  readonly folded?: boolean;
}

/** A list of colours, each as `#rrggbb`, such as a palette. */
export interface ColorsField extends FieldBase {
  readonly kind: "colors";
  /** Taken from the picture in the record's file field of this key whenever another picture is put there, as this many colours, the commonest first. They can still be changed by hand. */
  readonly fromPicture?: { readonly key: string; readonly count: number };
}

/** An object whose fields are always there, such as a fighter's stats. */
export interface GroupField extends FieldBase {
  readonly kind: "group";
  readonly fields: readonly Field[];
  /** Its numbers drawn big, side by side, as a game's card shows a fighter's stats. */
  readonly tiles?: boolean;
  /**
   * Not every record has it, such as a weapon's numbers on an item that isn't a weapon: a box beside its
   * title turns it on, each value at its plainest, and off, which takes it out of the record.
   */
  readonly optional?: boolean;
  /** What it holds where it is new, if its plainest values would make nothing of it. */
  readonly startsAs?: JsonObject;
  /** Shown folded under its title until opened, for a long group that isn't the first thing a page is for. */
  readonly folded?: boolean;
  /** A whole of its own within the record, such as how a fighter looks: its fields' conditions see only this group, and its groups, as those of a record see the record. */
  readonly apart?: boolean;
  /** For a group that stands apart: some of what it offers is kept beside it, in the object that holds it, so that what shows in two places is one choice. */
  readonly keptBeside?: KeptBeside;
}

/** How a group is read out of the object that holds it and put back, where not all of it is kept in the group, such as what a fighter has in its hands: the weapons it carries. */
export interface KeptBeside {
  /** The group as its fields show it. */
  read(holder: JsonObject, content: ContentSnapshot): JsonObject;
  /** The holder once its group stands so. What didn't change stays as it was kept. */
  write(holder: JsonObject, group: JsonObject, content: ContentSnapshot): JsonObject;
}

/** A list of objects, each edited like a record, such as a warband's fighter types. */
export interface ListField extends FieldBase {
  readonly kind: "list";
  /** What one item is called, as in "Add a fighter type". */
  readonly itemLabel: string;
  readonly item: RecordSchema;
  /** Shown folded under its title until opened, for a long list that isn't the first thing a page is for. */
  readonly folded?: boolean;
  /**
   * How its items are laid out, where not as open cards. "rows" is a table with a line for each, for items
   * of a few short fields. "folded" is a line for each, its name and what `brief` says of it, that opens
   * into its card.
   */
  readonly layout?: "rows" | "folded";
  /** An item in a few words, beside its name while it is folded, such as a fighter's price and numbers. */
  readonly brief?: (item: JsonObject) => string;
  /** The panel beside the record shows its items one at a time: each line has a button that shows its item there, as unfolding it does. Only where items fold. */
  readonly previewed?: boolean;
  /** What a new item starts as, picked instead of a name typed first, such as the model a fighter is made on. */
  readonly starts?: ItemStarts;
  /**
   * An item once more under another name, where its items may be copied: with all it holds, whatever that is, but for
   * what has to be its own, such as its id, which none of those already there has.
   */
  readonly copy?: (item: JsonObject, name: string, existing: readonly JsonObject[], content: ContentSnapshot) => JsonObject;
}

/** What the new items of a list are started as. */
export interface ItemStarts {
  /** What there is to pick from, as the record and the rest of the content stand now. */
  from(record: JsonObject, content: ContentSnapshot): readonly Option[];
  /** The item started as one of them, with an id none of those already there has, and a name to change later. */
  item(start: Option, existing: readonly JsonObject[], record: JsonObject, content: ContentSnapshot): JsonObject;
  /** Each is offered by a picture of the item it starts, where the page has something that takes one. */
  readonly pictured?: boolean;
}

/** Every kind of field there is, by its name. How the editor draws each, it says in `view/kinds/`. */
export interface FieldKinds {
  readonly text: TextField;
  readonly number: NumberField;
  readonly boolean: BooleanField;
  readonly choice: ChoiceField;
  readonly color: ColorField;
  readonly ref: RefField;
  readonly refs: RefsField;
  readonly siblingRef: SiblingRefField;
  readonly texts: TextsField;
  readonly colors: ColorsField;
  readonly file: FileField;
  readonly group: GroupField;
  readonly list: ListField;
}

export type Field = FieldKinds[keyof FieldKinds];

/** The object that holds some fields, and what their conditions may look at besides it: those fields, and the whole record, or the part of it that stands apart. */
export interface Place {
  readonly holder: JsonObject | undefined;
  readonly fields: readonly Field[];
  readonly record?: JsonObject | undefined;
}

/** Whether a field is shown where it is, as the field it depends on stands now: never where that one is itself out of sight. */
export function isShown(field: Field, place: Place): boolean {
  return !field.shownWhen || holds(field.shownWhen, place);
}

/** The choices a field offers now. */
export function offeredBy(field: ChoiceField, place: Place): readonly Choice[] {
  return field.options.filter(({ offeredWhen }) => !offeredWhen || holds(offeredWhen, place));
}

/** The value a field stands at: what is stored, or else what it is unset, or the first choice offered where that one isn't any more. */
export function standsAt(field: Field, place: Place): Json | undefined {
  const { [field.key]: stored = field.unset } = place.holder ?? {};
  if (field.kind !== "choice" || !field.options.some((choice) => choice.id === stored)) return stored;
  const offered = offeredBy(field, place);
  return offered.some((choice) => choice.id === stored) ? stored : offered[0]?.id;
}

function holds(condition: Condition, place: Place): boolean {
  return isMet(condition, place) !== (condition.not === true);
}

function isMet(condition: Condition, place: Place): boolean {
  if (condition.in !== undefined) {
    const group = place.record?.[condition.in];
    return isJsonObject(group) && isOneOf(condition.is, group[condition.key]);
  }
  const depended = place.fields.find((candidate) => candidate.key === condition.key);
  if (!depended) return isOneOf(condition.is, place.holder?.[condition.key]);
  return isOneOf(condition.is, standsAt(depended, place)) && isShown(depended, place);
}

function isOneOf(ids: readonly string[] | undefined, value: Json | undefined): boolean {
  return ids ? typeof value === "string" && ids.includes(value) : value !== undefined && value !== null && value !== false;
}

/** The fields that conditions of these fields look at, by the group they are in ("" for beside them) and their key. */
export function lookedAt(fields: readonly Field[]): readonly { readonly in: string; readonly key: string }[] {
  const conditions = fields.flatMap((field) => [field.shownWhen, ...(field.kind === "choice" ? field.options.map((choice) => choice.offeredWhen) : [])]);
  return conditions.flatMap((condition) => (condition ? [{ in: condition.in ?? "", key: condition.key }] : []));
}

/** Whether a field is its record's main picture, drawn at the top of its page rather than among its fields. */
export function isCover(field: Field): field is FileField {
  return field.kind === "file" && field.cover === true;
}

/** What a record or an item goes by: the text its schema names it by, or where it has none what is given instead, its id if nothing is. */
export function titleOf(schema: Pick<RecordSchema, "titleKey">, named: JsonObject | undefined, otherwise = idOf(named)): string {
  return textOf(named?.[schema.titleKey], otherwise);
}

/** The text that names a record or an item, which its heading shows and renames, so no field repeats it. */
export function headingField(schema: RecordSchema): TextField | null {
  const field = schema.fields.find((candidate) => candidate.key === schema.titleKey);
  return field?.kind === "text" && !field.readOnly ? field : null;
}

export interface RecordSchema {
  readonly fields: readonly Field[];
  /** The key of the text that names a record or an item. An item of a list may be named by the record it refers to, or by a number. */
  readonly titleKey: string;
  /**
   * A new record or item with the name given, and an id none of those already there has. Where a reference names the
   * item, the name is the id of the record chosen. All content is given too, for what must differ from more than its neighbours.
   */
  blank(existing: readonly JsonObject[], name: string, content?: ContentSnapshot): JsonObject;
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
  /** A file a tool makes from each record, such as a 3D model, with a button on the record's page that makes it. */
  readonly made?: MadeFile;
  /** Drafts a tool makes for a record to pick one from, such as pictures from a prompt, with a button that asks for more. */
  readonly drafts?: DraftsOf;
  /**
   * Where a record's made file comes from, for one that isn't made on its own page, such as a model sculpted
   * by hand-run scripts: a few words, and the record whose page makes it, if one does. The page then says so
   * in place of the file's state and what it is made from. Null for the others.
   */
  readonly madeElsewhere?: (record: JsonObject, records: readonly JsonObject[]) => MadeElsewhere | null;
  /**
   * Out of date, all of it or some records: kept, read and checked like the rest, for what still uses it, but
   * in no menu and offered nowhere. Only its address, or a link to it, still opens it.
   */
  readonly putAway?: true | ((record: JsonObject) => boolean);
  /** Its records, where the game's own code gives them rather than files of content: shown, never changed. */
  readonly given?: readonly JsonObject[];
  /** For a page that holds too much to show at once: tabs under its main picture, one shown at a time. What no tab names is in the last. */
  readonly tabs?: readonly PageTab[];
}

/** Whether a record is kept but no longer shown among the others. */
export function isPutAway(collection: Collection | undefined, record: JsonObject): boolean {
  const { putAway } = collection ?? {};
  return typeof putAway === "function" ? putAway(record) : putAway === true;
}

export interface MadeElsewhere {
  readonly words: string;
  /** The id of the record, in the same collection, whose page makes it. */
  readonly on?: string;
}

/** A tab of a record's page, and what is in it. */
export interface PageTab {
  readonly label: string;
  /** Keys of the record's fields. */
  readonly fields?: readonly string[];
  /** Ids of grids that show the record's row. */
  readonly grids?: readonly string[];
  /** Titles of panels' sections. */
  readonly sections?: readonly string[];
}

/**
 * What the editor knows of a made file. The page decides what a record's file is made from, and
 * sends just that to the local server, which makes the file and remembers it: the file is out of
 * date when the record now gives something else.
 */
export interface MadeFile {
  /** What the file is, as in "Generate the 3D model". */
  readonly label: string;
  /** What the file is made from, or why this record's can't be made here (such as a model made elsewhere). */
  madeFrom(record: JsonObject): { readonly from: Json } | { readonly cannot: string };
}

/**
 * What the editor knows of a record's drafts: files a tool makes several at a time, of which the user
 * keeps one, such as a picture to make a 3D model from. A kept draft goes into one of the record's
 * file fields, and the drafts are shown while that field is.
 */
export interface DraftsOf {
  /** What the drafts are, as in "Make pictures". */
  readonly label: string;
  /** The key of the file field a kept draft goes into. */
  readonly field: string;
  /** What drafts are made from, or why this record's can't be made yet. */
  draftFrom(record: JsonObject): { readonly from: Json } | { readonly cannot: string };
}

/** Something drawn beside a record's fields that follows its edits, such as a 3D view. */
export interface RecordPanel {
  readonly collection: string;
  /** Shown on the record's page itself under this title, rather than beside the fields: in the tab that names it, or folded. Drawn only while it is seen. */
  readonly section?: string;
  /** What its record's page is mostly looked at for, such as a figure being dressed: given more of the page's width, and taller. */
  readonly large?: boolean;
  /** What of the thing it shows is changed over it too, besides on its card: a group of the items of this list, such as how a fighter looks, or without a list, of the record itself. */
  readonly edits?: { readonly list?: string; readonly group: string };
  /** Draws into the element and keeps it up to date; returns what stops it. */
  mount(host: HTMLElement, view: PanelView): () => void;
}

/** What a panel may read: the record and all content as they are now, and the files made from them. */
export interface PanelView {
  readonly collection: string;
  readonly recordId: string;
  content(): ContentSnapshot;
  /** Where the file made from a record can be read, or null when none has been made. Changes when it is made again. */
  madeFileUrl(collection: string, recordId: string): string | null;
  /** The id of the item of one of the record's lists, by the list's key, that is to be shown: the one the user turned to last, the first until then, or null where the list is empty. */
  previewedItem(list: string): string | null;
  /** Where the 3D model a grid made for a cell can be read, or null when none has been made. Changes when it is made again. */
  cellModelUrl(gridId: string, rowId: string, columnId: string): string | null;
  /** What is chosen of the item shown, for a panel that `edits`: the panel lays it over what it shows. */
  readonly chosen?: ChosenThings;
  /** Called after every edit, after a file is made and after the user turned to another item of a list. Returns what stops it. */
  onChange(listener: () => void): () => void;
}

/**
 * What is chosen of the item a panel shows, such as all that a fighter has on: a line for each thing, which opens into
 * the choices there are. A thing is known by its place, the keys that lead to it in the group, with dots (`head.hat`).
 */
export interface ChosenThings {
  readonly element: HTMLElement;
  /** Opens the choices for a place, as when the thing itself was clicked in the panel. */
  open(place: string): void;
  /** Marks the line of what the pointer is over in the panel, or none. */
  point(place: string | null): void;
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
  /** How the list on the left is arranged, in groups that fold. What it leaves out is listed after it, so new content is never out of reach. */
  readonly menu?: readonly MenuEntry[];
  readonly check: ContentCheck;
  readonly panels?: readonly RecordPanel[];
  /** Things made in bulk from content, such as each warband's fighters, shown as grids of what is missing or out of date. */
  readonly grids?: readonly FactoryGrid[];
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
