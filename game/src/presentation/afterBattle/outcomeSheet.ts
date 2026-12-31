import type { AftermathScreenModel } from "../../application/view/viewModel";
import type { MissionBoardView } from "../board/missionBoardView";
import type { PieceOf } from "../ui/piece";
import { aside, box, headline, paragraph } from "../ui/pieces";

type Outcome = Pick<AftermathScreenModel, "mission" | "outcome" | "title" | "summary" | "fellLabel" | "brought" | "discovery" | "succession">;

/** The mission's sheet, as it hung beside the band while a team was picked, on which it is now written what came of it. `isAllKnown`: who leads the band from now on, if somebody new does, is told only then, as the leader's fate would be told with it. */
export function outcomeSheet({ mission, outcome, title, summary, fellLabel, brought, discovery, succession }: Outcome, quests: Pick<MissionBoardView, "outcome">, isAllKnown: boolean): PieceOf<"part"> {
  const told = box(
    { name: "quest-outcome" },
    headline({ name: `outcome-${outcome}` }, title),
    paragraph({ name: "quest-tale" }, summary),
    paragraph({}, fellLabel),
    brought && paragraph({ marks: { testid: "brought" } }, brought),
    discovery && paragraph({ name: "quest-discovery", marks: { testid: "discovery" } }, discovery),
    isAllKnown && succession && paragraph({ name: "quest-succession", marks: { testid: "succession" } }, succession),
  );
  return aside({ name: "quest-beside after-battle-side", label: "The mission", marks: { testid: "mission-outcome" } }, quests.outcome(mission, told));
}
