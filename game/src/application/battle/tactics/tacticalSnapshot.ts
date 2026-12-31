import type { BattleFighter, BattleFighterId, SideId } from "../../../domain/battle/battleState";
import { isStanding, lastSideStanding } from "../../../domain/battle/battleState";
import type { BattleNews, BlowsAftermath } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { Trait } from "../../../domain/battle/trait";
import type { FighterKinds } from "../../../domain/model/fighterKind";
import type { EndByHandModel } from "../../view/battle/endByHandModel";
import type { BattleHistoryModel } from "../../view/battle/tacticalViewModel";
import type { TacticalContext } from "./tacticalCommands";

/** What the panels are drawn from: the battle, the player's side and what it sees, and what the screen holds. */
export interface TacticalSnapshot {
  readonly state: TacticalState;
  /** The battle as the player can expect it to stand once those on the way have arrived and what they ordered is done, whose acting fighter they give orders to; as it is, where nothing is different by then. */
  readonly outlook?: TacticalState;
  /** Those of the player's fighters with orders that wait for their moment. */
  readonly ordered?: ReadonlySet<BattleFighterId>;
  readonly sideId: SideId;
  /** What the battle runs on: its rules say what may be done now, and what there is to do. */
  readonly context: TacticalContext;
  readonly seen: ReadonlySet<BattleFighterId>;
  /** Those of the player's fighters who go where they point next, while they walk about freely. */
  readonly picked: ReadonlySet<BattleFighterId>;
  /** Whether time stands still, as it may while nobody fights. */
  readonly paused: boolean;
  /** Whether time stands still, or is about to, until the player says what to do about whoever has come in sight. */
  readonly awaitsOrder?: boolean;
  /** Whether enemies seen before are out of sight now, and the board marks where they were. */
  readonly lostSight?: boolean;
  /** Whether fighters are still walking or striking who have to be waited for. */
  readonly busy: boolean;
  /** Whether the player has seen that the enemy has no turn left this round, so that their own needn't wait for each other. */
  readonly goesAlongside?: boolean;
  /** What the player's fighter acting, or chosen to act next, has left of their turn, as they are told it, such as "4 of 6 action points". */
  readonly turnLeft: string;
  /** What the player has asked them to do with their next blow; none: a plain one. */
  readonly asked?: Trait | undefined;
  readonly kinds: readonly FighterKinds[];
  readonly notice: string | null;
  readonly news: BattleNews | null;
  /** What else came of the blow the news tell of; nothing unless told. */
  readonly cameOfIt?: readonly BlowsAftermath[];
  /** Who heard the blow the news tell of and comes to look; none: nobody. */
  readonly heardBy?: BattleFighterId | null;
  /** The way back to earlier moments, where it is offered. */
  readonly history?: BattleHistoryModel | null;
  /** What the battle is called; a name for any battle unless told otherwise. */
  readonly title?: string;
  /** What there is to pick of the battle's end, where the player may. */
  readonly endByHand?: EndByHandModel | null;
  /** What money is called; gold unless told otherwise. */
  readonly currency?: string;
  /** What the button that leaves the field says once the battle is over; counting the losses, which comes next in a campaign, unless told otherwise. */
  readonly leaveLabels?: LeaveLabels;
}

/** What the button that leaves the field says: once the player has won, and once they have lost. */
export interface LeaveLabels {
  readonly won: string;
  readonly lost: string;
}

export const COUNT_LOSSES = "Count the losses";

export const enemiesInSight = ({ state, sideId, seen }: TacticalSnapshot): readonly BattleFighter[] => state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter) && seen.has(fighter.id));

/** Whether nobody of the enemy is left, and the player looks about for as long as they like. */
export const hasTheField = ({ state, sideId }: Pick<TacticalSnapshot, "state" | "sideId">): boolean => state.phase === "walking" && lastSideStanding(state.battle) === sideId;
