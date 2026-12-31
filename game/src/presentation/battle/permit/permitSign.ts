import { PassingSign } from "../passingSign";
import type { PieceOf } from "../../ui/piece";
import { box, heading, image, paragraph } from "../../ui/pieces";
import permit from "../splash/parchments/permit.webp";
import "./permitSign.css";

/** How large the sheet's picture is. */
const SHEET = { width: 460, height: 712 } as const;
/** How long it is still up once it is stamped, in milliseconds, until it is gone (`permitSign.css`). */
const STAMPED_FOR_MS = 2600;

/** The band's permit, held up over the field for as long as somebody reads it, and stamped as they find it in order. */
export class PermitSign {
  /** Has it shown again. */
  private readonly changed: () => void;
  private readonly stamped: PassingSign;
  private isRead = false;

  constructor(changed: () => void) {
    this.changed = changed;
    this.stamped = new PassingSign(STAMPED_FOR_MS, changed);
  }

  /** The stamp comes down on the very sheet that was read, so that stays one piece. */
  get piece(): PieceOf<"part"> {
    const state = this.isRead ? "up" : this.stamped.state && "up stamped";
    return box(
      { name: `permit-sign ${state}`, marks: { testid: "permit-sign" }, unread: true },
      box(
        { name: "permit-sheet", amounts: { ratio: SHEET.width / SHEET.height } },
        image(permit),
        heading({ name: "permit-heading" }, "Permit"),
        paragraph({ name: "permit-words" }, "The bearer may loot in Hell, by any door."),
        paragraph({ name: "permit-stamp" }, "In order"),
      ),
    );
  }

  /** Somebody has it in hand and reads. */
  hand(): void {
    this.stamped.dispose();
    this.isRead = true;
    this.changed();
  }

  accept(): void {
    this.isRead = false;
    this.stamped.show();
  }

  takeDown(): void {
    this.stamped.takeDown();
    if (!this.isRead) return;
    this.isRead = false;
    this.changed();
  }

  dispose(): void {
    this.stamped.dispose();
  }
}
