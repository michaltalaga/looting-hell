import type { BattleHistoryModel } from "../../../application/battle/tactics/battleHistory";
import type { TacticalIntent } from "../../../application/battle/tactics/tacticalIntent";
import { adminMark, adminTray } from "../../dom/adminTools";
import { el, HOURGLASS_ICON, icon } from "../../dom/elements";
import { foldedMoments, pastMoments } from "../../dom/pastMoments";

/** The way back to earlier moments of a battle, in its bar: before each of the player's turns, the rounds before the last one folded away. Going anywhere closes it. */
export class BattleHistoryTray {
  private readonly tray = adminTray("history");

  get element(): HTMLElement {
    return this.tray.element;
  }

  get isOpen(): boolean {
    return this.tray.isOpen;
  }

  render({ heading, undo, rounds, beginning }: BattleHistoryModel, emit: (intent: TacticalIntent) => void): void {
    const go = (intent: TacticalIntent) => {
      this.tray.close();
      emit(intent);
    };
    const [latest, ...earlier] = rounds;
    this.tray.render(heading, [adminMark(), icon(HOURGLASS_ICON, 18)], [...(undo ? [pastMoments([undo], go, "history-undo")] : []), ...(latest ? [el("h3", { className: "heading" }, latest.label), pastMoments(latest.moments, go, "history-turns")] : []), ...earlier.map(({ label, moments }) => foldedMoments(label, moments, go, "history-turns")), ...(beginning ? [pastMoments([beginning], go, "history-beginning")] : [])]);
  }
}
