import { applyEvents } from "../../domain/applyEvent";
import type { StateEvent } from "../../domain/events";
import type { CampaignState } from "../../domain/model/campaign";
import type { HellLevel } from "../../domain/model/hell";
import type { LootDefinition } from "../../domain/model/loot";
import type { MissionDefinition } from "../../domain/model/mission";
import { hasDone, keeps } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import type { ChoiceModel, MilestonesModel } from "../view/viewModel";
import { listed } from "../view/words";

/**
 * Something a band comes to have behind it in a campaign, such as a relic won, which whoever makes the game gives and takes
 * away to see what the game makes of it, without the battles it would take. Whatever else hangs on it follows as in the game.
 */
export interface Milestone {
  /** Its own among those of every kind. */
  readonly id: string;
  readonly name: string;
  isOn(state: CampaignState): boolean;
  /** What comes of giving it to a band without it, or of taking it from one that has it, in words. */
  outcome(state: CampaignState, context: CampaignContext): string;
  give(state: CampaignState): readonly StateEvent[];
  takeAway(state: CampaignState): readonly StateEvent[];
}

/** One kind of them, and all there are of it for a campaign's band. A new kind is a new entry in the list of them. */
export interface MilestoneKind {
  readonly heading: string;
  readonly of: (state: CampaignState, context: CampaignContext) => readonly Milestone[];
}

const RELICS: MilestoneKind = {
  heading: "Relics",
  of: (_state, { theme }) => theme.loot.filter(({ kept }) => kept).map(relic),
};

/** Only those done once: whether a raid was ever won makes no difference to anything. */
const MISSIONS_DONE: MilestoneKind = {
  heading: "Missions done",
  of: ({ warband }, { missions }) => missions.missionsDoneOnceBy(warband.typeId).map(missionDone),
};

/** Every kind there is today. */
export const MILESTONES: readonly MilestoneKind[] = [RELICS, MISSIONS_DONE];

/** What there is to choose from of these kinds; null where there is nothing. */
export function milestonesModel(kinds: readonly MilestoneKind[], state: CampaignState, context: CampaignContext): MilestonesModel | null {
  const groups = kinds.map(({ heading, of }) => ({ heading, choices: of(state, context).map((milestone) => choiceModel(milestone, state, context)) }));
  const offered = groups.filter(({ choices }) => choices.length > 0);
  return offered.length > 0 ? { howTo: "Pick what the band has, then save.", groups: offered } : null;
}

function choiceModel(milestone: Milestone, state: CampaignState, context: CampaignContext): ChoiceModel {
  return { id: milestone.id, label: milestone.name, isOn: milestone.isOn(state), slot: null, outcome: milestone.outcome(state, context), enabled: true, reason: null };
}

function relic({ id: lootId, name }: LootDefinition): Milestone {
  const give = (): readonly StateEvent[] => [{ type: "lootKept", lootId, amount: 1 }];
  // One may be had twice.
  const takeAway = ({ warband }: CampaignState): readonly StateEvent[] => warband.stash.filter((item) => item.lootId === lootId).map(({ amount }) => ({ type: "lootLost", lootId, amount }));
  return {
    id: `relic ${lootId}`,
    name,
    isOn: ({ warband }) => keeps(warband, lootId),
    outcome: (state, context) => {
      if (keeps(state.warband, lootId)) return shutBy(applyEvents(state, takeAway(state)), state, context);
      return openedBy(lootId, state, applyEvents(state, give()), context);
    },
    give,
    takeAway,
  };
}

/** What a relic opens: at once, or only when nothing further up is shut any more. */
function openedBy(lootId: string, before: CampaignState, after: CampaignState, context: CampaignContext): string {
  const opened = levelsLost(after, before, context);
  if (opened.length > 0) return `Opens the way to ${named(opened)}.`;
  const barred = context.hell.levelsFor(before.warband).map(({ level }) => level).filter(({ barrier }) => barrier?.lootId === lootId);
  return barred.length > 0 ? `Opens the way to ${named(barred)}, once all above it is open.` : "The band keeps it.";
}

function shutBy(after: CampaignState, before: CampaignState, context: CampaignContext): string {
  const shut = levelsLost(before, after, context);
  return shut.length > 0 ? `Shuts the way to ${named(shut)} again.` : "The band has it no more.";
}

/** The levels of hell open in one state and not in another. */
function levelsLost(state: CampaignState, other: CampaignState, { hell }: CampaignContext): readonly HellLevel[] {
  const openIn = ({ warband }: CampaignState) => hell.levelsFor(warband).filter(({ isOpen }) => isOpen).map(({ level }) => level);
  const stillOpen = new Set(openIn(other).map(({ id }) => id));
  return openIn(state).filter(({ id }) => !stillOpen.has(id));
}

const named = (levels: readonly HellLevel[]): string => listed(levels.map(({ name }) => name));

function missionDone({ id: missionId, name }: MissionDefinition): Milestone {
  const isOn = ({ warband }: CampaignState) => hasDone(warband, missionId);
  return {
    id: `mission ${missionId}`,
    name,
    isOn,
    outcome: (state) => (isOn(state) ? "Back on the missions board, to be done again." : "Gone from the missions board, with nothing paid for it."),
    give: () => [{ type: "missionDone", missionId }],
    takeAway: () => [{ type: "missionUndone", missionId }],
  };
}
