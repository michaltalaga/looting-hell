import { figureOf } from "../../../../src/application/figures";
import type { MusterChoiceModel, MusterScreenModel } from "../../../../src/application/view/viewModel";
import type { Intent } from "../../../../src/application/view/intent";
import { mission } from "../camp/campFixtures";

// A small made-up band to pick a team from, for this screen's tests.

export const choice = (id: string, more: Partial<MusterChoiceModel> & { readonly leader?: boolean } = {}): MusterChoiceModel => {
  const { leader = false, ...rest } = more;
  return {
    fighterId: id,
    recruitId: "rioter",
    name: `Fighter ${id}`,
    figure: { ...figureOf(`Fighter ${id}`, { name: "Rioter", hireable: true }), leader },
    recovering: false,
    level: "Level 1",
    advances: 0,
    lastingInjuries: [],
    wounds: [],
    wage: "+9 gold",
    checked: false,
    enabled: true,
    note: null,
    stats: [{ label: "Move", text: "4", boosted: false }, { label: "Toughness", text: "5", boosted: true }],
    gear: ["Ladle"],
    intent: { type: "toggleMuster", fighterId: id },
    ...rest,
  };
};
export const hurt = (id: string, more: Parameters<typeof choice>[1] = {}) => choice(id, { ...more, recovering: true, enabled: false, note: "Misses 1 mission", wounds: ["deep wounds"] });

const action = (label: string, intent: Intent, enabled = true) => ({ label, intent, enabled, reason: null });

export const muster = (choices: readonly MusterChoiceModel[], more: Partial<MusterScreenModel> = {}): MusterScreenModel => ({
  kind: "muster",
  warbandType: "mob",
  heading: "Who goes down?",
  mission: mission("mill"),
  costs: { lines: [{ label: "Wages", amount: "9 gold" }], totalLabel: "Due after", total: "9 gold", keptLabel: "Left if you win", kept: "1 gold", keptTone: "green" },
  countLabel: "1 going",
  choices,
  applied: [],
  statHeaders: ["Move"],
  rows: [],
  abilities: [],
  fight: action("Quick battle", { type: "fight" }),
  fightOnBoard: action("Through the gate", { type: "fightOnBoard" }),
  back: action("Other missions", { type: "goTo", phase: "board" }),
  toCamp: action("Back to camp", { type: "goTo", phase: "camp" }),
  ...more,
});
