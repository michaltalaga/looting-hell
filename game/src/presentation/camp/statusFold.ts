import type { Intent } from "../../application/view/intent";
import type { RosterRowModel } from "../../application/view/viewModel";
import { SavedChoices } from "../ui/parts/savedChoices";
import type { FoldParts } from "./adminFold";
import { AdminFold } from "./adminFold";

/** Said until something is chosen, of the living and of the dead, whom nothing else can befall. */
const HOW_TO = { alive: "Pick what befell them, then save.", dead: "Take Dead off, then save, to bring them back." } as const;

/** The statuses a fighter can be given by hand, on their card, folded away until asked for; another fighter's card forgets those chosen and not saved. */
export class StatusFold {
  private readonly fold: AdminFold;
  private readonly choices: SavedChoices;

  /** `changed` has the card shown again. */
  constructor(changed: () => void) {
    this.fold = new AdminFold("Status", "statuses", changed);
    this.choices = new SavedChoices("status", changed);
  }

  /** The statuses to choose from, those the fighter has lit; null where none are offered. */
  parts({ fighterId, statuses, dead }: Pick<RosterRowModel, "fighterId" | "statuses" | "dead">, emit: (intent: Intent) => void): FoldParts | null {
    if (statuses.length === 0) return null;
    const save = (statusIds: readonly string[]) => emit({ type: "setStatuses", fighterId, statusIds });
    return this.fold.parts(...this.choices.pieces({ of: fighterId, groups: [{ choices: statuses }], howTo: HOW_TO[dead ? "dead" : "alive"], save }));
  }
}
