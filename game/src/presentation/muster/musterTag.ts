import type { MusterChoiceModel } from "../../application/view/viewModel";
import { statRow } from "../ui/parts/statRow";
import { TagOver } from "../ui/parts/tagOver";
import { tipSheet } from "../ui/parts/tipSheet";
import type { PieceOf } from "../ui/piece";
import { line, pressable, strong } from "../ui/pieces";

/** How somebody's name and what is told of them stand beside others. */
export interface Stands {
  /** Whether what is told of them stands to their left, where there is more room for it. */
  readonly leftward: boolean;
  /** Whether their name stands under that of whoever sits beside them. */
  readonly lower: boolean;
  /** How far to the right of them the mission's sheet has ended, in pixels. */
  readonly besideSheet: number;
}

/** What is read and clicked of somebody in the band, laid where they are seen: who they are, and what sending them costs or why they stay. All of them lights up in the picture while they are pointed at and may go. */
export class MusterTag {
  readonly over: TagOver;
  private readonly press: (choice: MusterChoiceModel) => void;
  private choice: MusterChoiceModel;
  private stands: Stands = { leftward: false, lower: false, besideSheet: 0 };

  constructor(choice: MusterChoiceModel, press: (choice: MusterChoiceModel) => void) {
    this.choice = choice;
    this.press = press;
    this.over = new TagOver(`fighter ${choice.fighterId}`, () => ({ tag: this.button, thing: this.choice.enabled ? "" : "unlit" }));
  }

  /** Tells what has changed of them. */
  tell(choice: MusterChoiceModel): void {
    if (JSON.stringify(choice) === JSON.stringify(this.choice)) return;
    this.choice = choice;
    this.over.changed();
  }

  stand(stands: Stands): void {
    this.stands = stands;
    this.over.changed();
  }

  private get button(): PieceOf<"button"> {
    const { choice, stands } = this;
    const { fighterId, figure, name, checked, enabled, note, wage } = choice;
    const names = ["muster-fighter", checked && "going", note !== null && "hurt", stands.lower && "named-lower", stands.leftward && "leftward"];
    return pressable(
      { name: names.filter(Boolean).join(" "), key: `fighter:${fighterId}`, label: `${figure.name}, ${figure.role}`, marks: { fighter: fighterId }, amounts: { "beside-sheet": stands.besideSheet }, isOn: checked, enabled, press: () => this.press(choice) },
      line({ name: "muster-name" }, line({ name: "heading" }, name), line({ name: "muster-word small" }, note ?? (checked ? wage : "Stays"))),
      tip(choice),
    );
  }
}

/** Everything about somebody pointed at that a player weighs in sending them. */
function tip({ name, figure, level, wounds, stats, gear, checked, note, wage }: MusterChoiceModel): PieceOf<"part"> {
  return tipSheet(
    { name: "muster-tip" },
    strong({ name: "heading" }, name),
    line({ name: "small", key: "who" }, `${figure.role} · ${level} · `, line({ name: wounds.length > 0 ? "muster-wounds" : "" }, wounds.join(", ") || "unhurt")),
    statRow(stats),
    gear.length > 0 && line({ name: "small muted", key: "gear" }, gear.join(", ")),
    line({ name: `muster-act small${note ? " muster-wounds" : ""}` }, note ?? (checked ? "Click: step back" : `Click: step forward, ${lowered(wage)}`)),
  );
}

const lowered = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);
