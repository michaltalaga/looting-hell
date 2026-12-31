import { expect, it } from "vitest";
import type { Json } from "../../../admin/editor/json.ts";
import type { Field } from "../../../admin/editor/schema.ts";
import { blankValue, inputOf } from "../../../admin/editor/view/fieldEditors.ts";

const number = (key: string, min: number, max: number) => ({ kind: "number", key, label: key, min, max }) as const;
const named = (key: string) => ({ key, label: key });

it("a new group's numbers are nothing, or as near to it as they may be", () => {
  expect(blankValue({ kind: "group", key: "place", label: "Place", fields: [number("wide", 0.5, 9), number("right", -9, 9), number("deep", -9, -2)] })).toEqual({ wide: 0.5, right: 0, deep: -2 });
});

it("a new group begins as it says, where its plainest values would make nothing of it", () => {
  expect(blankValue({ kind: "group", key: "mist", label: "Mist", startsAs: { thickness: 40 }, fields: [number("thickness", 0, 100)] })).toEqual({ thickness: 40 });
});

it("knows the plainest value of every kind of field, those inside a group too, and which of them one input sets", () => {
  const plainest: readonly (readonly [Field, Json, boolean])[] = [
    [{ kind: "text", ...named("name") }, "", true],
    [number("skill", 1, 9), 1, true],
    [{ kind: "boolean", ...named("loud") }, false, true],
    [{ kind: "choice", ...named("mood"), options: [{ id: "grim", label: "Grim" }, { id: "merry", label: "Merry" }] }, "grim", true],
    [{ kind: "color", ...named("dye") }, null, true],
    [{ kind: "ref", ...named("signature"), collection: "songs" }, null, true],
    [{ kind: "siblingRef", ...named("leader"), list: "members" }, null, true],
    [{ kind: "refs", ...named("songs"), collection: "songs" }, [], false],
    [{ kind: "texts", ...named("names") }, [], false],
    [{ kind: "colors", ...named("palette") }, [], false],
    [{ kind: "file", ...named("poster"), accept: [".png"] }, null, false],
    [{ kind: "list", ...named("members"), itemLabel: "member", item: { titleKey: "name", fields: [], blank: () => ({}) } }, [], false],
  ];
  const fields = plainest.map(([field]) => field);
  expect(blankValue({ kind: "group", ...named("all"), fields: [...fields, { kind: "group", ...named("inner"), fields: [number("deep", 0, 1)] }] }))
    .toEqual({ ...Object.fromEntries(plainest.map(([{ key }, value]) => [key, value])), inner: { deep: 0 } });
  expect(fields.filter((field) => inputOf(field)).map(({ kind }) => kind)).toEqual(plainest.filter(([, , isOneInput]) => isOneInput).map(([{ kind }]) => kind));
});
