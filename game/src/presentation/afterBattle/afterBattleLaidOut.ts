import type { Intent } from "../../application/view/intent";
import type { AftermathScreenModel } from "../../application/view/viewModel";
import type { MissionBoardView } from "../board/missionBoardView";
import { ways } from "../ui/parts/ways";
import type { Child, Piece, PieceOf } from "../ui/piece";
import { actionButton, box, headline, icon, line, paragraph, section } from "../ui/pieces";
import type { Place } from "../ui/place";
import "../camp/camp.css";
import "./afterBattle.css";
import { outcomeSheet } from "./outcomeSheet";

/** From this many on, they stand so close that what is said over each must be short. */
const CROWD = 10;

/**
 * How far the telling is: everybody still on their way out of the dark, whose fate to learn being up to the player,
 * waiting for one, looking at one just learnt, the loot being paid for, what everybody learnt being seen, or
 * all of it known.
 */
export type Phase = "opening" | "choosing" | "awaiting" | "learnt" | "looting" | "learning" | "known";

/** All there is of the screen after a battle at one moment of the telling. */
export interface AfterBattleNow {
  readonly model: AftermathScreenModel;
  /** How a mission is written up. */
  readonly quests: Pick<MissionBoardView, "outcome">;
  readonly emit: (intent: Intent) => void;
  readonly phase: Phase;
  /** Whether everybody has come out of the dark, or begun to. */
  readonly hasOpened: boolean;
  /** Whether the player wouldn't wait for the rest, or has it told faster than usual. */
  readonly isSkipped: boolean;
  readonly isHurried: boolean;
  /** How many fought. */
  readonly fighters: number;
  /** Everybody as they are seen; null while they are made ready. */
  readonly view: Piece | null;
  /** What the battle brought where there is no chest to count it over. */
  readonly unchested: Child;
  /** The card of whoever is picked. */
  readonly card: Child;
  /** What the telling is hurried by. */
  readonly speeds: Piece;
  /** Puts the card away. */
  readonly close: () => void;
  readonly places: {
    readonly whole: Place;
    /** The part of the screen that is left for everybody, and the mission's sheet. */
    readonly room: Place;
    readonly sheet: Place;
  };
}

/** Everybody who fought in the middle, what came of the mission in a corner, and what can be done now at the foot. */
export function laidOut(now: AfterBattleNow): PieceOf<"part"> {
  const { model, quests, phase, view, card, close, places } = now;
  const how = [now.fighters >= CROWD && "crowded", now.hasOpened && "rising", now.isSkipped && "skipped", now.isHurried && "hurried"];
  return {
    ...section(
      { name: ["screen after-battle", ...how].filter(Boolean).join(" "), label: "After the battle", marks: { testid: "after-battle", phase } },
      { ...box({ name: "after-battle-stage" }, view), press: close },
      { ...box({ name: "after-battle-room", unread: true }), place: places.room },
      box({ name: "after-battle-splash", unread: true }, line({ name: "eyebrow" }, model.mission?.name ?? "The fight is over"), headline({ name: "heading" }, "After the battle")),
      { ...outcomeSheet(model, quests, phase === "known"), place: places.sheet },
      box({ name: "after-battle-foot" }, atFoot(now)),
      card,
      corners(now),
    ),
    escape: close,
    place: places.whole,
  };
}

/** What is told in the middle of its foot. */
function atFoot({ phase, unchested }: AfterBattleNow): Child {
  switch (phase) {
    case "opening":
      return null;
    case "choosing":
    case "awaiting":
    case "learnt":
      return paragraph({ name: "after-battle-hint heading" }, "Choose a fallen fighter to learn their fate");
    case "looting":
    case "learning":
    case "known":
      return unchested;
  }
}

/** The ways to hurry the telling, and once all is known the way on, in the corner that was empty until then, so that nobody leaves who meant to press Skip once more. */
function corners({ model: { details, continue: onward }, phase, speeds, emit }: AfterBattleNow): PieceOf<"part"> {
  if (phase !== "known") return ways({ left: [speeds], right: [] });
  const button = actionButton(onward, emit, "onward");
  return ways({ left: [actionButton(details.open, emit, "other")], right: [{ ...button, within: [...button.within, icon("onward")] }] });
}
