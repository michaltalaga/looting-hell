import type { Child, PieceOf } from "../ui/piece";
import { pressable, scrap } from "../ui/pieces";
import "./adminFold.css";

/** What a fold on a card is opened by, which stands with the admin's other tools, and what is opened, while it is. */
export interface FoldParts {
  readonly toggle: PieceOf<"button">;
  readonly panel: PieceOf<"part"> | null;
}

/** What an admin finds on a card besides, folded away until asked for, on everybody's alike: once open it stays so. */
export class AdminFold {
  private readonly name: string;
  private readonly testId: string;
  /** Has the card shown again. */
  private readonly changed: () => void;
  private isOpen = false;

  constructor(name: string, testId: string, changed: () => void) {
    this.name = name;
    this.testId = testId;
    this.changed = changed;
  }

  parts(...within: readonly Child[]): FoldParts {
    const { isOpen, testId } = this;
    const turn = () => {
      this.isOpen = !isOpen;
      this.changed();
    };
    return { toggle: pressable({ key: testId, isOpen, press: turn }, this.name), panel: isOpen ? scrap({ name: "admin-fold", marks: { testid: testId } }, ...within) : null };
  }
}
