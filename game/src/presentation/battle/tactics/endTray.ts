import type { EndByHandModel, EndChoice, PickedFate } from "../../../application/view/battle/endByHandModel";
import type { TacticalIntent } from "../../../application/view/battle/tacticalIntent";
import { debugChoices } from "../../ui/parts/debugChoices";
import type { PieceOf } from "../../ui/piece";
import { box, button, icon, keyOf, line, paragraph, pressable, tray } from "../../ui/pieces";
import "./endTray.css";

/** What the tray asks of the screen it is on. */
export interface EndTrayHost {
  readonly emit: (intent: TacticalIntent) => void;
  /** Has it shown again. */
  readonly changed: () => void;
  readonly opened: (isOpen: boolean) => void;
}

/**
 * Debug mode's way to a battle's end, behind a wrench: who wins, and a line for each of the player's fighters with
 * what becomes of them, one line at a time open to pick something else.
 */
export class EndTray {
  private readonly host: EndTrayHost;
  /** The fighter whose line is open. */
  private picking: string | null = null;

  constructor(host: EndTrayHost) {
    this.host = host;
  }

  piece({ heading, outcomes, fatesLabel, fates, end }: EndByHandModel): PieceOf<"tray"> {
    return tray(
      { name: "end-battle", heading, button: "admin", face: [icon("admin")], opened: this.host.opened },
      this.choices(outcomes),
      paragraph({ name: "end-battle-label" }, fatesLabel),
      box({ name: "end-battle-fates" }, ...fates.flatMap((fate) => (fate.fighterId === this.picking ? [this.line(fate, true), this.choices(fate.choices)] : [this.line(fate, false)]))),
      button("onward", { key: "end-battle", press: () => this.host.emit({ type: "endByHand" }) }, end),
    );
  }

  private line({ fighterId, name, fate, falls }: PickedFate, isOpen: boolean): PieceOf<"button"> {
    const press = () => {
      this.picking = isOpen ? null : fighterId;
      this.host.changed();
    };
    return pressable({ name: "end-battle-fighter", key: `fate of ${fighterId}`, marks: { fighter: fighterId }, isOpen, press }, line({}, name), line({ name: `end-battle-fate${falls ? " falls" : ""}` }, fate));
  }

  private choices(choices: readonly EndChoice[]): PieceOf<"part"> {
    return debugChoices(choices.map(({ label, isOn, intent }) => ({ key: keyOf(intent), label, isOn, press: () => this.host.emit(intent) })));
  }
}
