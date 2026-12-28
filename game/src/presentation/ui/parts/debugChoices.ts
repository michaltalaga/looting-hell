import type { PieceOf } from "../piece";
import { box, pressable } from "../pieces";
import "./debugChoices.css";

/** One of the things debug mode lets a tester pick, and whether it is picked; without that, one that has something done. */
export interface DebugChoice {
  readonly key: string;
  readonly label: string;
  readonly press: () => void;
  readonly isOn?: boolean;
  /** Whether it is another than what is so now. */
  readonly isChanged?: boolean;
  readonly enabled?: boolean;
  readonly tip?: string | undefined;
}

/** Things to pick side by side, those picked lit. */
export const debugChoices = (choices: readonly DebugChoice[]): PieceOf<"part"> => box({ name: "debug-choices" }, ...choices.map(({ label, isChanged, ...choice }) => pressable({ ...choice, name: isChanged ? "debug-choice is-changed" : "debug-choice" }, label)));
