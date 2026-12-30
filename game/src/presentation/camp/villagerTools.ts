import { adminTools, forAdmin } from "../ui/parts/adminTools";
import type { PieceOf } from "../ui/piece";
import { aside, card } from "../ui/pieces";
import type { Prompter } from "./campScene";
import type { PromptFold } from "./promptFold";
import "./villagerTools.css";

/** What an admin finds beside the camp while a villager is picked, where others only hear what they say; null for somebody who can't be asked for anything. */
export function villagerTools(villagerId: string, prompts: PromptFold, prompter: Prompter): PieceOf<"part"> | null {
  const parts = prompts.parts(villagerId, prompter);
  return parts && aside({ name: "villager-tools", label: "Chosen", marks: { "villager-tools": villagerId } }, adminTools("", forAdmin(parts.toggle)), parts.panel && card({ name: "card on-board" }, parts.panel));
}
