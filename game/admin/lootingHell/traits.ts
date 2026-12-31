import type { TraitKind } from "../../src/domain/battle/ports/traitKind.ts";
import type { Field } from "../editor/schema.ts";

/** What each kind of trait is chosen as; one with no line here goes by its id. */
const KINDS: Readonly<Record<string, string>> = {
  stun: "Stuns",
  bleed: "Has whoever is hit bleed",
  bloodless: "Never bleeds",
  "knock-back": "Knocks back",
  loads: "Has to be loaded",
  ring: "Calls whoever hears it",
  stab: "Harder from behind",
  lame: "Shoots in the leg",
  nails: "Hits everybody ahead",
  numb: "Numbs the hands",
  surround: "Harder among many enemies",
  unseen: "Noticed late",
};

/** What each number of a trait is, whichever kinds have it. */
const NUMBERS: Readonly<Record<string, { readonly label: string; readonly max: number; readonly step?: number }>> = {
  share: { label: "Share (1 is all of it)", max: 2, step: 0.05 },
  steps: { label: "Share of the way left", max: 1, step: 0.05 },
  damage: { label: "HP a round", max: 30 },
  rounds: { label: "Rounds", max: 10 },
  metres: { label: "Metres", max: 20, step: 0.5 },
  crash: { label: "HP lost in a crash", max: 30 },
  points: { label: "Action points", max: 6 },
  times: { label: "Times the damage", max: 5, step: 0.5 },
  degrees: { label: "Degrees wide", max: 360, step: 5 },
  skill: { label: "Skill it takes", max: 9 },
};

/** What an ability does in battle: one of the kinds the rules know, with which weapons, and the numbers that kind has. */
export function traitFields(kinds: readonly TraitKind[]): Field {
  const names = [...new Set(kinds.flatMap(({ numbers = [] }) => numbers))];
  return {
    kind: "group",
    key: "trait",
    label: "Works in battle",
    optional: true,
    fields: [
      { kind: "choice", key: "kind", label: "What it does", options: kinds.map(({ id }) => ({ id, label: KINDS[id] ?? id })) },
      { kind: "refs", key: "with", label: "Only with", collection: "equipment", hint: "With none named, whatever is in hand." },
      {
        kind: "group",
        key: "params",
        label: "Numbers",
        fields: names.map((name) => {
          const { label, max, step } = NUMBERS[name] ?? { label: name, max: 100 };
          return { kind: "number", key: name, label, min: 0, max, ...(step && { step }), shownWhen: { in: "trait", key: "kind", is: kinds.filter(({ numbers = [] }) => numbers.includes(name)).map(({ id }) => id) } };
        }),
      },
    ],
  };
}
