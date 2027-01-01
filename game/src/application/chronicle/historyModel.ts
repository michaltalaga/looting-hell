import type { CampaignStep } from "../../domain/chronicle";
import type { DomainEvent, DomainEventType } from "../../domain/events";
import type { BattleOutcome } from "../../domain/model/aftermath";
import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { campaignTime, improvementName, injuryName, levelName, lootName, missionName, money } from "../presenters/words";
import type { ActionModel, HistoryModel, PastMomentModel } from "../view/viewModel";

const HEADING = "Go back";
const OUTCOMES: Readonly<Record<BattleOutcome, string>> = { won: "Won", lost: "Lost", draw: "Drew" };

type BattleJoined = Extract<DomainEvent, { type: "battleJoined" }>;

/** What the names in the steps of a campaign are. */
interface Names {
  readonly context: CampaignContext;
  readonly fighter: (fighterId: string) => string;
  /** The words for the moment gone back to at a step; null for one that isn't worth telling. */
  readonly moment: (step: number) => string | null;
}

type Told = { readonly [T in DomainEventType]: ((event: Extract<DomainEvent, { type: T }>, names: Names) => string | null) | null };

/** How each kind of event is told in the list of steps. Null for what goes without saying: it comes with another, or is only walking about. */
const TOLD: Told = {
  // A game older than its chronicle was opened in it after battles nobody noted.
  campaignOpened: ({ campaign }) => (campaign.warband.battlesPlayed === 0 ? "The beginning" : "The oldest moment kept"),
  fighterHired: ({ fighter }) => `Hired ${fighter.name}`,
  wayOpened: ({ levelId }, names) => `Opened the way to ${levelName(names.context, levelId)}`,
  fighterHealed: null,
  improvementRaised: ({ improvementId, level }, names) => `${improvementName(names.context, improvementId)}, level ${level}`,
  improvementRemoved: ({ improvementId }, names) => `${improvementName(names.context, improvementId)} torn down`,
  battleJoined: ({ missionId }, names) => `Set out: ${missionId === null ? "a battle" : missionName(names.context, missionId)}`,
  battleRecorded: ({ aftermath }, names) => `${OUTCOMES[aftermath.outcome]}: ${aftermath.missionId ? missionName(names.context, aftermath.missionId) : aftermath.opponentName}`,
  ledgerOpened: () => "Home, everyone paid",
  momentKept: ({ name }) => name,
  fundsGained: ({ reason, amount }, names) => (reason === "grant" ? `Added ${money(amount, names.context)}` : null),
  fighterUpdated: () => "Fighters changed in the editor",
  wentBack: ({ to }, names) => {
    const target = names.moment(to);
    return target === null ? null : `Went back to: ${target}`;
  },
  battleFought: null,
  fundsSpent: null,
  lootKept: null,
  lootLost: null,
  wayShut: null,
  drolleriesTurnedUp: null,
  drollerySwitchedOn: null,
  drollerySwitchedOff: null,
  missionDone: null,
  missionUndone: null,
  fighterMended: null,
  fighterWounded: null,
  fighterScarred: null,
  fighterUnscarred: null,
  fighterDied: null,
  fighterRaised: null,
  fighterSwapped: null,
  fighterFetched: null,
  experienceGained: null,
  levelGained: null,
  leaderSucceeded: null,
  leaderSteppedDown: null,
  wagesOwed: null,
  improvementLowered: null,
  improvementBuilt: null,
  improvementFinished: null,
  newcomerArrived: null,
  campMoved: null,
  growthSet: null,
  missionChosen: null,
  musterChanged: null,
  phaseChanged: null,
};

/** What befell a fighter, told only where nothing else in the step is: otherwise it came with a battle, or with the pay. */
const BEFELL: Partial<Told> = {
  fighterHealed: () => "healed",
  fighterWounded: ({ injuryId }, names) => injuryName(names.context, injuryId).toLowerCase(),
  fighterScarred: ({ injuryId }, names) => injuryName(names.context, injuryId).toLowerCase(),
  fighterUnscarred: ({ injuryId }, names) => `no more ${injuryName(names.context, injuryId).toLowerCase()}`,
  fighterDied: () => "dead",
  fighterRaised: () => "back from the dead",
  fighterSwapped: () => "left in Hell",
  fighterFetched: () => "home from Hell",
  wagesOwed: ({ amount }, names) => (amount > 0 ? `owed ${money(amount, names.context)}` : "owed nothing"),
};

/** What changed of what the band has behind it, told only where nothing else in the step is: otherwise it came with a battle. */
const CAME_BY: Partial<Told> = {
  lootKept: ({ lootId }, names) => `${lootName(names.context, lootId)} given`,
  lootLost: ({ lootId }, names) => `${lootName(names.context, lootId)} taken away`,
  missionDone: ({ missionId }, names) => `${missionName(names.context, missionId)} done`,
  missionUndone: ({ missionId }, names) => `${missionName(names.context, missionId)} not done`,
  growthSet: () => "The camp grown by hand",
};

/** The moments of the campaign the player can go back to: those they saved under a name, before each battle, and every step worth telling. */
export function historyModel(steps: readonly CampaignStep[], state: CampaignState, context: CampaignContext): HistoryModel {
  const names = namesIn(steps, context);
  const latestFirst = [...steps].reverse();
  const beginning = steps.slice(0, 1).filter(({ number }) => number !== state.steps);
  return {
    heading: HEADING,
    keep: { label: "Save this moment", name: nameFor(state, context) },
    kept: told(latestFirst.filter(({ events }) => isKept(events)), names),
    battles: [...battlesOf(steps, context).reverse(), ...told(beginning, names)],
    earlierLabel: "Every step so far",
    earlier: told(latestFirst.filter(({ number, events }) => number !== state.steps && !isKept(events)), names),
  };
}

/** Those of the steps worth telling, each as a moment to go back to. */
function told(steps: readonly CampaignStep[], names: Names): readonly PastMomentModel[] {
  return steps.flatMap((step) => {
    const label = labelOf(step.events, names);
    return label === null ? [] : [{ step: step.number, label, at: step.at, actions: [goBack(step.number)] }];
  });
}

/** How things stood before each battle, in the order they were last fought: one fought again counts once, however many times it was. */
function battlesOf(steps: readonly CampaignStep[], context: CampaignContext): PastMomentModel[] {
  const battles = new Map<number, PastMomentModel>();
  for (const step of steps) {
    const joined = battleIn(step.events);
    if (!joined) continue;
    const first = firstFought(steps, step.number, joined);
    // Taken out first, so that it goes in again as the latest.
    battles.delete(first);
    battles.set(first, { step: step.number, label: before(joined.missionId, context), at: step.at, ...outcomeOf(steps[step.number]), actions: [goBack(step.number), fightAgain(step.number)] });
  }
  return [...battles.values()];
}

/** The step a battle was first joined in, when it was gone back to and joined again with the same dice. */
function firstFought(steps: readonly CampaignStep[], number: number, { dice }: BattleJoined): number {
  const [left] = steps[number - 2]?.events ?? [];
  if (left?.type !== "wentBack") return number;
  const earlier = battleIn(steps[left.to - 1]?.events ?? []);
  return earlier?.dice === dice ? firstFought(steps, left.to, earlier) : number;
}

/** What came of a battle, told by the step after it was joined; nothing of one left before its end. */
function outcomeOf(after: CampaignStep | undefined): Pick<PastMomentModel, "outcome"> {
  const recorded = after?.events.find((event) => event.type === "battleRecorded");
  return recorded ? { outcome: OUTCOMES[recorded.aftermath.outcome] } : {};
}

function goBack(to: number): ActionModel {
  return { label: "Go back", intent: { type: "goBack", to }, enabled: true, reason: null };
}

function fightAgain(step: number): ActionModel {
  return { label: "Fight again", intent: { type: "fightAgain", step }, enabled: true, reason: null };
}

function battleIn(events: readonly DomainEvent[]): BattleJoined | undefined {
  return events.find((event) => event.type === "battleJoined");
}

function isKept(events: readonly DomainEvent[]): boolean {
  return events.some((event) => event.type === "momentKept");
}

/** What a step is called: by the first of its events worth telling, or else by all that befell somebody in it, or that the band came by. */
function labelOf(events: readonly DomainEvent[], names: Names): string | null {
  for (const event of events) {
    const label = tell(TOLD, event, names);
    if (label !== null) return label;
  }
  const befell = events.flatMap((event) => {
    const words = tell(BEFELL, event, names);
    return words !== null && "fighterId" in event ? [{ who: event.fighterId, words }] : [];
  });
  const [first] = befell;
  if (first) return `${names.fighter(first.who)}: ${befell.filter(({ who }) => who === first.who).map(({ words }) => words).join(", ")}`;
  return events.flatMap((event) => tell(CAME_BY, event, names) ?? []).join(", ") || null;
}

function tell<T extends DomainEventType>(told: Partial<Told>, event: Extract<DomainEvent, { type: T }>, names: Names): string | null {
  const words = told[event.type as T] as ((event: Extract<DomainEvent, { type: T }>, names: Names) => string | null) | null | undefined;
  return words ? words(event, names) : null;
}

function namesIn(steps: readonly CampaignStep[], context: CampaignContext): Names {
  const joined = steps.flatMap(({ events }) => events.flatMap((event) => (event.type === "campaignOpened" ? [...event.campaign.warband.fighters, ...(event.campaign.warband.dead ?? [])] : event.type === "fighterHired" ? [event.fighter] : [])));
  const fighters = new Map(joined.map(({ id, name }) => [id, name]));
  const names: Names = {
    context,
    fighter: (fighterId) => fighters.get(fighterId) ?? "a fighter",
    moment: (step) => {
      const events = steps[step - 1]?.events ?? [];
      const [first] = events;
      if (first?.type === "wentBack") return names.moment(first.to);
      // How things stood before a battle is in the list of battles already.
      return battleIn(events) ? null : labelOf(events, names);
    },
  };
  return names;
}

/** What the moment before a battle is called. */
function before(missionId: string | null, context: CampaignContext): string {
  return `Before ${missionId === null ? "a battle" : missionName(context, missionId)}`;
}

/** A name to offer for this moment, which the player may change. */
function nameFor(state: CampaignState, context: CampaignContext): string {
  const { battlesPlayed } = state.warband;
  if (state.phase === "muster" && state.missionId) return before(state.missionId, context);
  if (state.phase === "aftermath" && state.lastAftermath?.missionId) return `After ${missionName(context, state.lastAftermath.missionId)}`;
  return campaignTime(battlesPlayed);
}
