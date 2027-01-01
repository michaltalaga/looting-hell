import { startAutosave } from "../application/autosave";
import type { CampaignContext } from "../application/campaignContext";
import type { SessionEvent } from "../application/campaignSession";
import { CampaignSession } from "../application/campaignSession";
import { Chronicle } from "../application/chronicle/chronicle";
import { STANDARD_COMMAND_HANDLERS } from "../application/commands/handlers";
import { fighterStatuses } from "../application/debug/fighterStatuses";
import { createCampaign } from "../application/newCampaign";
import { fighterInBattle } from "../application/presenters/fighterInBattle";
import { StrategicController } from "../application/strategicController";
import { themeProblems } from "../application/themeCheck";
import type { StrategicView } from "../application/view/strategicView";
import type { RosterRowModel } from "../application/view/viewModel";
import type { CampaignStep } from "../domain/chronicle";
import { stateAfter } from "../domain/chronicle";
import type { HomeDefinition } from "../domain/model/home";
import { homeForWarband } from "../domain/model/home";
import type { Theme } from "../domain/model/theme";
import type { BattleReportSource } from "../domain/ports/battleReportSource";
import type { CampaignStore } from "../domain/ports/campaignStore";
import type { Clock } from "../domain/ports/clock";
import type { Unsubscribe } from "../domain/ports/eventBus";
import { onEvent } from "../domain/ports/eventBus";
import type { PageNavigator } from "../domain/ports/pageNavigator";
import type { PlayTimer } from "../domain/ports/playTimer";
import type { RandomSource, RepeatableRandom } from "../domain/ports/randomSource";
import type { GrowthRules } from "../domain/rules/growthRules";
import type { HomeRules } from "../domain/rules/homeRules";
import type { InjuryDefinition } from "../domain/rules/ruleset";
import { SimulatedBattle } from "../infrastructure/battle/simulatedBattle";
import { SimpleEventBus } from "../infrastructure/events/simpleEventBus";
import { SYSTEM_CLOCK } from "../infrastructure/time/systemClock";
import { EffectRegistry } from "../rules/effects/effectRegistry";
import { STANDARD_EFFECT_HANDLERS } from "../rules/effects/handlers";
import { DataDrivenHomeRules } from "../rules/home/dataDrivenHomeRules";
import { GrowingCamp } from "../rules/home/growingCamp";
import { WHOLE_CAMP } from "../rules/home/wholeCamp";
import { ChangingHell } from "../rules/missions/changingHell";
import { DataDrivenMissionBoard } from "../rules/missions/dataDrivenMissionBoard";
import { standardRuleset } from "../rules/standard/standardRuleset";
import { READY_BAND } from "../rules/starts/bandStarts";
import { adminOptions } from "./adminOptions";
import { THEME } from "./theme";

/** What only the host can give: where to draw, where to save, where randomness comes from, and how to leave for the list of games. */
export interface HostServices {
  readonly view: StrategicView;
  readonly store: CampaignStore;
  readonly navigator: PageNavigator;
  readonly random: RepeatableRandom;
  /** Dice for the drolleries, apart from the game's; without them, none turns up by chance. */
  readonly whims?: RandomSource | null;
  /** Defaults to the machine's own clock. */
  readonly clock?: Clock;
  /** Counts how long the player plays; without it, no time is noted. */
  readonly timer?: PlayTimer;
  /** Defaults to the looting Hell theme. */
  readonly theme?: Theme;
  /** Defaults to a simulated battle until the battle engine produces reports. */
  readonly battles?: BattleReportSource;
  /** Missions fought turn by turn, which need a screen of their own; defaults to the quick battle. */
  readonly boardBattles?: (lent: LentToBattles) => BattleReportSource;
  /** Told that the player is out of any battle, as the game opens and as each is over. */
  readonly onBetweenFights?: () => void;
  /** Told what broke a battle down; the player is only told what to do. */
  readonly onBattleFailure?: (error: unknown) => void;
  /** Whether an admin plays, who is given all of `adminOptions.ts`. Defaults to no. */
  readonly isAdmin?: boolean;
  /** Every step of the saved game so far, for whoever may go back to them. Without it, going back isn't offered. */
  readonly steps?: readonly CampaignStep[];
  /** Whoever else hears all that happens in the campaign, such as its sounds. */
  readonly listeners?: readonly ((event: SessionEvent) => void)[];
}

/** What the campaign lends the battles fought turn by turn, beside the roster. */
export interface LentToBattles {
  /** The injuries to pick from for whoever falls, where the player may end a battle as picked; null where the dice alone decide. */
  readonly injuries: readonly InjuryDefinition[] | null;
  /** Whether the player may go back to earlier moments of a battle. */
  readonly goesBack: boolean;
  /** One of the team on its mission, as their card tells of them; null for anybody else. */
  readonly fighterInBattle: (fighterId: string) => RosterRowModel | null;
}

export interface Game {
  readonly session: CampaignSession;
  readonly controller: StrategicController;
  start(): Unsubscribe;
}

/**
 * The composition root: the one place that picks every provider and wires them
 * together. Swapping a theme, ruleset, store, view or battle source happens here only.
 */
export function composeGame(host: HostServices): Game {
  const theme = host.theme ?? THEME;
  const context = campaignContext(theme, host.random, host.whims);
  const [warbandType] = theme.warbandTypes;
  if (!warbandType) throw new Error(`Theme "${theme.id}" has no warband types`);
  const startNewCampaign = () => createCampaign(context, warbandType.id, READY_BAND);
  const saved = host.store.load();
  const bus = new SimpleEventBus<SessionEvent>();
  const session = new CampaignSession(context, bus, STANDARD_COMMAND_HANDLERS, host.clock ?? SYSTEM_CLOCK, saved && saved.themeId === theme.id ? saved : startNewCampaign(), host.timer);
  const battles = host.battles ?? new SimulatedBattle(theme, host.random);
  const { debugTools, milestones, givesStatuses, improvementTools, promptsVillagers, endsBattles, goesBack } = adminOptions(host.isAdmin ?? false);
  const chronicle = goesBack && host.steps ? new Chronicle(stateAfter, host.steps) : null;
  const controller = new StrategicController({
    session,
    context,
    bus,
    view: host.view,
    battles,
    boardBattles: host.boardBattles?.({ injuries: endsBattles ? context.ruleset.injuries : null, goesBack, fighterInBattle: (fighterId) => fighterInBattle(fighterId, session.state, context) }) ?? battles,
    ...(host.onBetweenFights ? { onBetweenFights: host.onBetweenFights } : {}),
    ...(host.onBattleFailure ? { onBattleFailure: host.onBattleFailure } : {}),
    dice: host.random,
    steps: () => host.store.steps(),
    navigator: host.navigator,
    debugTools,
    milestones,
    campAids: { statuses: givesStatuses ? fighterStatuses(context) : [], improvementTools, promptsVillagers },
    ...(chronicle ? { chronicle } : {}),
  });
  return {
    session,
    controller,
    start() {
      const stopSaving = startAutosave(bus, host.store);
      const stopChronicle = onEvent(bus, "stateChanged", ({ step }) => chronicle?.add(step));
      const stopListeners = (host.listeners ?? []).map((listener) => bus.subscribe(listener));
      session.open();
      session.dispatch({ type: "updateFighters" });
      const stopController = controller.start();
      return () => {
        stopController();
        for (const stop of stopListeners) stop();
        stopChronicle();
        stopSaving();
      };
    },
  };
}

/**
 * The rules a theme runs on. Refuses a theme with broken references. Every warband type's home runs on
 * the data-driven rules over the buildings it may raise; a warband whose buildings work otherwise gets
 * a provider of its own here.
 */
export function campaignContext(theme: Theme, random: RandomSource, whims: RandomSource | null = null): CampaignContext {
  const ruleset = standardRuleset();
  const effects = new EffectRegistry(STANDARD_EFFECT_HANDLERS);
  const problems = themeProblems(theme, ruleset, effects);
  if (problems.length > 0) throw new Error(`Theme "${theme.id}" is broken:\n${problems.join("\n")}`);
  const homes = new Map(theme.warbandTypes.map(({ id }) => [id, rulesOfHome(homeForWarband(theme.home, id))]));
  const homeOf = (warbandTypeId: string) => {
    const rules = homes.get(warbandTypeId);
    if (!rules) throw new Error(`Theme "${theme.id}" has no warband type "${warbandTypeId}"`);
    return rules;
  };
  return { theme, ruleset, homeRulesFor: (id) => homeOf(id).rules, growthRulesFor: (id) => homeOf(id).growth, missions: new DataDrivenMissionBoard(theme), hell: new ChangingHell(theme.hell ?? []), effects, random, whims };
}

/** What may be built in a warband's home, and how that home grows: all of it at once where its content doesn't say. */
function rulesOfHome(home: HomeDefinition): { readonly rules: HomeRules; readonly growth: GrowthRules } {
  return { rules: new DataDrivenHomeRules(home), growth: home.growth ? new GrowingCamp(home, home.growth) : WHOLE_CAMP };
}
