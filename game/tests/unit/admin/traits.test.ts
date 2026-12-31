import { describe, expect, it } from "vitest";
import type { Field } from "../../../admin/editor/schema";
import { traitFields } from "../../../admin/lootingHell/traits";
import { TRAIT_KINDS } from "../../../src/rules/battle/traits/traitKinds";

type Group = Extract<Field, { kind: "group" }>;
type Choice = Extract<Field, { kind: "choice" }>;

const part = <Kind extends Field>({ fields }: Group, key: string) => fields.find((field) => field.key === key) as Kind;

describe("what an ability does in battle, in the editor", () => {
  const trait = traitFields(TRAIT_KINDS) as Group;
  const numbers = part<Group>(trait, "params").fields;

  it("offers every kind the rules know, in words", () => {
    const { options } = part<Choice>(trait, "kind");
    expect(options.map(({ id }) => id)).toEqual(TRAIT_KINDS.map(({ id }) => id));
    expect(options.filter(({ id, label }) => id === label)).toEqual([]);
  });

  it("asks for each number of a kind by a name of its own, and only for that kind", () => {
    expect(numbers.filter(({ key, label }) => key === label)).toEqual([]);
    const shownFor = (id: string) => numbers.filter(({ shownWhen }) => shownWhen && "is" in shownWhen && [shownWhen.is].flat().includes(id)).map(({ key }) => key).toSorted();
    for (const { id, numbers: takes = [] } of TRAIT_KINDS) expect(shownFor(id), id).toEqual([...takes].toSorted());
  });
});
