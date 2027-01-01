import { applyEvents } from "../../domain/applyEvent";
import type { StateEvent } from "../../domain/events";
import type { CampaignState } from "../../domain/model/campaign";
import type { Drollery } from "../../domain/model/drollery";
import { drolleriesThere } from "../../domain/model/drollery";
import type { HellLevel } from "../../domain/model/hell";
import type { LootDefinition } from "../../domain/model/loot";
import { isRelic } from "../../domain/model/loot";
import type { MissionDefinition } from "../../domain/model/mission";
import { hasPermit, partsOf } from "../../domain/model/permit";
import { hasDone, keeps } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import { CAMP_MOVES, NEWCOMERS, THINGS_FOR_THE_CAMP } from "./campMilestones";
import { hasOccasion } from "../drolleries/drolleries";
import { OCCASIONS } from "../drolleries/occasions";
import { listed } from "../presenters/words";
import type { ChoiceModel, MilestonesModel } from "../view/viewModel";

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
  of: (_state, { theme }) => theme.loot.filter(isRelic).map((loot) => relic(loot, theme.hell?.find(({ barrier }) => barrier?.lootId === loot.id))),
};

/** What permits are made of. */
const PERMITS: MilestoneKind = {
  heading: "Permits",
  of: (_state, { theme }) => (theme.permits ?? []).flatMap(({ id, name }) => partsOf(id, theme.loot).map((part) => paper(part, name))),
};

/** Only those done once: whether a raid was ever won makes no difference to anything. */
const MISSIONS_DONE: MilestoneKind = {
  heading: "Missions done",
  of: ({ warband }, { missions }) => missions.missionsDoneOnceBy(warband.typeId).map(missionDone),
};

/** Those that chance has there are lit too, and can be sent away. */
const DROLLERIES: MilestoneKind = { heading: "Funny things", of: (_state, { theme }) => (theme.drolleries ?? []).map(funny) };

/** Every kind there is today. */
export const MILESTONES: readonly MilestoneKind[] = [NEWCOMERS, THINGS_FOR_THE_CAMP, CAMP_MOVES, RELICS, PERMITS, MISSIONS_DONE, DROLLERIES];

/** What there is to choose from of these kinds; null where there is nothing. */
export function milestonesModel(kinds: readonly MilestoneKind[], state: CampaignState, context: CampaignContext): MilestonesModel | null {
  const groups = kinds.map(({ heading, of }) => ({ heading, choices: of(state, context).map((milestone) => choiceModel(milestone, state, context)) }));
  const offered = groups.filter(({ choices }) => choices.length > 0);
  return offered.length > 0 ? { howTo: "Pick what there is to be, then save.", groups: offered } : null;
}

function choiceModel(milestone: Milestone, state: CampaignState, context: CampaignContext): ChoiceModel {
  return { id: milestone.id, label: milestone.name, isOn: milestone.isOn(state), slot: null, outcome: milestone.outcome(state, context), enabled: true, reason: null };
}

/** That the band has no more of a loot, of which it may have several. */
const allLost = (lootId: string, { warband }: CampaignState): readonly StateEvent[] => warband.stash.filter((item) => item.lootId === lootId).map(({ amount }) => ({ type: "lootLost", lootId, amount }));

/** What a permit is made of, one by one: with all of it the band has the permit. */
function paper({ id: lootId, name, permit }: LootDefinition, permitName: string): Milestone {
  const give = (): readonly StateEvent[] => [{ type: "lootKept", lootId, amount: 1 }];
  const isOn = ({ warband }: CampaignState) => keeps(warband, lootId);
  return {
    id: `paper ${lootId}`,
    name,
    isOn,
    outcome: (state, { theme }) => {
      if (isOn(state)) return `The band has no ${permitName} without it.`;
      return permit && hasPermit(permit.id, theme.loot, applyEvents(state, give()).warband) ? `The band then has its ${permitName}.` : "Goes up at the gate; more is needed.";
    },
    give,
    takeAway: (state) => allLost(lootId, state),
  };
}

/** A relic, and the level of hell that it opens, if any. Given, it still has to be used on the map; taken away, the way it opened is shut, so that it can be opened anew. */
function relic({ id: lootId, name }: LootDefinition, level: HellLevel | undefined): Milestone {
  const shut = ({ warband }: CampaignState): readonly StateEvent[] => (level && warband.waysOpened?.includes(level.id) ? [{ type: "wayShut", levelId: level.id }] : []);
  const takeAway = (state: CampaignState) => [...allLost(lootId, state), ...shut(state)];
  return {
    id: `relic ${lootId}`,
    name,
    isOn: ({ warband }) => keeps(warband, lootId),
    outcome: (state, context) => (keeps(state.warband, lootId) ? shutBy(applyEvents(state, takeAway(state)), state, context) : openedBy(level, state, context)),
    give: () => [{ type: "lootKept", lootId, amount: 1 }],
    takeAway,
  };
}

/** What a relic opens with a click on the map: now, or only when nothing further up is shut any more. */
function openedBy(level: HellLevel | undefined, { warband }: CampaignState, { hell }: CampaignContext): string {
  const { levels, below } = hell.knownTo(warband);
  if (!level || levels.some((open) => open.level.id === level.id)) return "The band keeps it.";
  return below?.levelId === level.id ? `Opens the way to ${level.name}, on the map.` : `Opens the way to ${level.name}, once all above it is open.`;
}

function shutBy(after: CampaignState, before: CampaignState, context: CampaignContext): string {
  const openIn = ({ warband }: CampaignState) => context.hell.knownTo(warband).levels.map(({ level }) => level.name);
  const stillOpen = openIn(after);
  const shut = openIn(before).filter((name) => !stillOpen.includes(name));
  return shut.length > 0 ? `Shuts the way to ${listed(shut)} again.` : "The band has it no more.";
}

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

/** A drollery, which turns up by chance unless it is switched on here. */
function funny({ id, name, tells, needs }: Drollery): Milestone {
  const isOn = ({ drolleries }: CampaignState) => {
    const { byChance, switchedOn } = drolleriesThere(drolleries);
    return switchedOn.includes(id) || byChance[id] !== undefined;
  };
  const occasion = OCCASIONS.find((one) => one.id === needs);
  return {
    id: `drollery ${id}`,
    name,
    isOn,
    outcome: (state, context) => {
      if (isOn(state)) return "Gone until chance brings it back.";
      return occasion && !hasOccasion(needs, state, context) ? `${tells} Needs ${occasion.name} first.` : tells;
    },
    give: () => [{ type: "drollerySwitchedOn", drolleryId: id }],
    takeAway: () => [{ type: "drollerySwitchedOff", drolleryId: id }],
  };
}
