import type { PieceOf } from "../piece";
import { line } from "../pieces";

/** What leads to whom there is to hire, however a camp shows it: what it is called, what it says, and the cross beside that. */
export const TO_HIRE = { label: "Hire a fighter", says: "Hire" } as const;
export const hireMark = (): PieceOf<"part"> => line({ name: "hire-mark", unread: true }, "+");
