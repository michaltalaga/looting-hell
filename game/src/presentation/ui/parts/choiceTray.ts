import type { Child, PieceOf } from "../piece";
import { line, tray } from "../pieces";
import "./choiceTray.css";

/** What is chosen there, what the choices are called, what a click does, and what is chosen now. */
export interface Choosing {
  readonly name: string;
  readonly label: string;
  readonly heading: string;
  readonly tip: string;
  readonly chosen: string;
}

/** A choice among many that takes one button's room in a bar: the button names what is chosen now and opens a tray of the choices. */
export const choiceTray = ({ name, label, heading, tip, chosen }: Choosing, ...choices: readonly Child[]): PieceOf<"tray"> => tray({ name, heading, tip, button: "other", face: [line({ name: "choice-label" }, label), line({ name: "choice-now" }, chosen)] }, line({ name: "choices" }, ...choices));
