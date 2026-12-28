import type { Child, PieceOf } from "../piece";
import { box, over } from "../pieces";
import { closeButton } from "./closeButton";
import "./largeSheet.css";

export interface LargeSheetOptions {
  /** What it is called, for whoever has it read to them. */
  readonly label: string;
  readonly testId: string;
  /** `key` is that of its cross. */
  readonly close: { readonly label: string; readonly key?: string; readonly press: () => void };
}

/** A sheet to read, laid over the middle of the screen: as large whatever is on it, which scrolls where it is longer. The cross, Escape or a click beside it closes it. */
export const largeSheet = ({ label, testId, close }: LargeSheetOptions, ...contents: readonly Child[]): PieceOf<"over"> => over({ name: "large-sheet-over", label, marks: { testid: testId }, close: close.press, first: close.key }, box({ name: "card large-sheet" }, box({ name: "large-sheet-contents" }, ...contents), closeButton(close.press, close.label, close.key)));
