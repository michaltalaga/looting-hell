import { setTip } from "../../../../src/presentation/dom/tooltip/tip.ts";
import { asArray, idOf, isJsonObject, textOf } from "../../json.ts";
import type { Path } from "../../paths.ts";
import { placeToHash } from "../../places.ts";
import { fieldAt, titleOf } from "../../schema.ts";
import type { ChoiceField, RefField, SiblingRefField } from "../../schema.ts";
import { choiceButtons, choicesNow, chosenId } from "../choices.ts";
import { h } from "../dom.ts";
import { followValue, recordOf, setValue, valueAt } from "../editTarget.ts";
import type { EditTarget } from "../editTarget.ts";
import { placeAt } from "../fieldPlace.ts";
import { refChoices, select } from "../references.ts";
import type { FieldKind, FieldSpot } from "./fieldKind.ts";
import { labelled, titled } from "./labelled.ts";

/** One of a fixed set. */
export const CHOICE: FieldKind<ChoiceField> = {
  blank: ({ options }) => options[0]?.id ?? "",
  editor: choosingEditor,
  input: choiceSelect,
};

/** One record of a collection. */
export const REF: FieldKind<RefField> = {
  blank: () => null,
  editor: (field, spot) => {
    const { target, path } = spot;
    if (field.buttons) return choosingEditor(field, spot);
    return field.opens ? openedRef(field, target, path) : labelled(field.label, refSelect(field, target, path));
  },
  input: refSelect,
};

/** One item of a list in the same record. */
export const SIBLING_REF: FieldKind<SiblingRefField> = {
  blank: () => null,
  editor: (field, { target, path }) => labelled(field.label, siblingSelect(field, target, path)),
  input: siblingSelect,
};

function refSelect(field: RefField, target: EditTarget, path: Path): HTMLSelectElement {
  const store = (id: string) => setValue(target, path, id === "" && field.none !== undefined ? null : id);
  const current = textOf(valueAt(target, path));
  return followed(select(refChoices(field, target, current), current, store, field.none ?? "Choose…"), target, path);
}

function choiceSelect(field: ChoiceField, target: EditTarget, path: Path): HTMLSelectElement {
  return followed(select(field.options, textOf(valueAt(target, path)), (id) => setValue(target, path, id), "Choose…"), target, path);
}

function siblingSelect(field: SiblingRefField, target: EditTarget, path: Path): HTMLSelectElement {
  const schema = target.workspace.collection(target.collectionId)?.schema;
  const list = schema && fieldAt(schema, field.list);
  const items = asArray(recordOf(target)?.[field.list]).filter(isJsonObject);
  const choices = items.map((item) => ({ id: idOf(item), label: list?.kind === "list" ? titleOf(list.item, item) : idOf(item) }));
  return followed(select(choices, textOf(valueAt(target, path)), (id) => setValue(target, path, id), "Choose…"), target, path);
}

/** The same list, which shows the value at the path when it is changed elsewhere. */
function followed(list: HTMLSelectElement, target: EditTarget, path: Path): HTMLSelectElement {
  followValue(list, target, path, (value) => (list.value = textOf(value)));
  return list;
}

/** A reference with a link beside it that opens the record it names, outside its label so that a click on that doesn't follow it. */
function openedRef(field: RefField, target: EditTarget, path: Path): HTMLElement {
  const link = h("a", { className: "open-ref" }, "Open");
  const follow = () => {
    const id = textOf(valueAt(target, path));
    link.hidden = id === "";
    link.href = placeToHash({ kind: "record", collection: field.collection, id });
    setTip(link, `Opens ${refChoices(field, target, id).find((choice) => choice.id === id)?.label ?? id}`);
  };
  follow();
  const input = refSelect(field, target, path);
  input.addEventListener("change", follow);
  return h("div", { className: "opened-ref" }, labelled(field.label, input), link);
}

/** The choices a field offers now, the one it stands at marked: as buttons in a row under its label, or a list to open. */
function choosingEditor(field: ChoiceField | RefField, { target, path, place }: FieldSpot): HTMLElement {
  const chosen = () => chosenId(field, target, path, placeAt(target, path.slice(0, -1), place.fields));
  const offered = choicesNow(field, target, path, place);
  if (field.buttons) return titled(field.label, choiceButtons(field.label, offered, chosen, target, path), "choices-field");
  const list = select(offered, chosen(), (id) => setValue(target, path, id), "Choose…");
  followValue(list, target, path, () => (list.value = chosen()));
  return labelled(field.label, list);
}
