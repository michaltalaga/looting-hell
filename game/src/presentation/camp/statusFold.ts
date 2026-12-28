import type { RosterRowModel } from "../../application/view/viewModel";
import type { Emit } from "../dom/elements";
import { SavedChoices } from "../dom/savedChoices";
import { AdminFold } from "./adminFold";
import type { FoldParts } from "./adminFold";

/** Said until something is chosen, of the living and of the dead, whom nothing else can befall. */
const HOW_TO = { alive: "Pick what befell them, then save.", dead: "Take Dead off, then save, to bring them back." } as const;

/** The statuses a fighter can be given by hand, on their card, folded away until asked for; another fighter's card forgets those chosen and not saved. */
export class StatusFold {
  private readonly fold = new AdminFold("Status", "statuses");
  private readonly choices = new SavedChoices("status");

  /** The statuses to choose from, those the fighter has lit; null where none are offered. */
  render({ fighterId, statuses, dead }: Pick<RosterRowModel, "fighterId" | "statuses" | "dead">, emit: Emit): FoldParts | null {
    if (statuses.length === 0) return null;
    const save = (statusIds: readonly string[]) => emit({ type: "setStatuses", fighterId, statusIds });
    return this.fold.render(...this.choices.render({ of: fighterId, groups: [{ choices: statuses }], howTo: HOW_TO[dead ? "dead" : "alive"], save }));
  }
}
