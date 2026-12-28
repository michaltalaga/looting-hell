import type { PieceOf } from "../piece";
import { pressable } from "../pieces";
import "./closeButton.css";

/** The cross in the upper right corner of a card laid over the screen, which puts it away. */
export const closeButton = (press: () => void, label = "Close", key?: string): PieceOf<"button"> => pressable({ name: "card-close", label, key, press }, "×");
