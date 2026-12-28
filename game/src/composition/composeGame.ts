import type { CampaignContext } from "../application/campaignContext";
import { CampaignSession } from "../application/campaignSession";
import type { SessionEvent } from "../application/campaignSession";
import { Chronicle } from "../application/chronicle/chronicle";
import { startAutosave } from "../application/autosave";
import { STANDARD_COMMAND_HANDLERS } from "../application/commands/handlers";
import { STANDARD_DEBUG_TOOLS } from "../application/debug/debugTools";
import { fighterStatuses } from "../application/debug/fighterStatuses";
import { IMPROVEMENT_TOOLS } from "../application/debug/improvementTools";
import { createCampaign } from "../application/newCampaign";
import { StrategicController } from "../application/strategicController";
import { themeProblems } from "../application/themeCheck";
import { fighterInBattle } from "../application/view/fighterInBattle";
import type { StrategicView } from "../application/view/strategicView";
import type { RosterRowModel } from "../application/view/viewModel";
import type { CampaignStep } from "../domain/chronicle";
import { stateAfter } from "../domain/chronicle";
import type { Theme } from "../domain/model/theme";
import type { BattleReportSource } from "../domain/ports/battleReportSource";
import type { CampaignStore } from "../domain/ports/campaignStore";
import type { Clock } from "../domain/ports/clock";
import type { Unsubscribe } from "../domain/ports/eventBus";
import { onEvent } from "../domain/ports/eventBus";
import type { PlayTimer } from "../domain/ports/playTimer";
import type { PageNavigator } from "../domain/ports/pageNavigator";
import type { RandomSource, RepeatableRandom } from "../domain/ports/randomSource";
import { SimulatedBattle } from "../infrastructure/battle/simulatedBattle";
import { SimpleEventBus } from "../infrastructure/events/simpleEventBus";
import { SYSTEM_CLOCK } from "../infrastructure/time/systemClock";
import { EffectRegistry } from "../rules/effects/effectRegistry";
import { STANDARD_EFFECT_HANDLERS } from "../rules/effects/handlers";
import { DataDrivenHomeRules } from "../rules/home/dataDrivenHomeRules";
import { ChangingHell } from "../rules/missions/changingHell";
import { DataDrivenMissionBoard } from "../rules/missions/dataDrivenMissionBoard";
import { homeForWarband } from "../domain/model/home";
import type { HomeRules } from "../domain/rules/homeRules";
import type { InjuryDefinition } from "../domain/rules/ruleset";
import { standardRuleset } from "../rules/standard/standardRuleset";
import { READY_BAND } from "../rules/starts/bandStarts";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";

/** What only the host can give: where to draw, where to save, where randomness comes from, and how to leave for the list of games. */
export interface HostServices {
  readonly view: StrategicView;
  readonly store: CampaignStore;
  readonly navigator: PageNavigator;
  readonly random: RepeatableRandom;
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
  /** Told what broke a battle down; the player is only told what to do. */
  readonly onBattleFailure?: (error: unknown) => void;
  /** Whether the player may use debug mode's tools, such as adding gold. Defaults to no. */
  readonly debug?: boolean;
  /** Whether the player may decide by hand what befalls fighters and buildings: give a fighter any status, a wound or death, end a battle as they like, and have a building gone. Defaults to no. */
  readonly decidesFates?: boolean;
  /** Every step of the saved game so far, for a player who may go back to them. Without it, going back isn't offered. */
  readonly steps?: readonly CampaignStep[];
  /** Whoever else hears all that happens in the campaign, such as its sounds. */
  readonly listeners?: readonly ((event: SessionEvent) => void)[];
}

/** What the campaign lends the battles fought turn by turn, beside the roster. */
export interface LentToBattles {
  /** The injuries to pick from for whoever falls, where the player decides fates; null where the dice alone do. */
  readonly injuries: readonly InjuryDefinition[] | null;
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
  const theme = host.theme ?? LOOTING_HELL;
  const context = campaignContext(theme, host.random);
  const [warbandType] = theme.warbandTypes;
  if (!warbandType) throw new Error(`Theme "${theme.id}" has no warband types`);
  const startNewCampaign = () => createCampaign(context, warbandType.id, READY_BAND);
  const saved = host.store.load();
  const bus = new SimpleEventBus<SessionEvent>();
  const session = new CampaignSession(context, bus, STANDARD_COMMAND_HANDLERS, host.clock ?? SYSTEM_CLOCK, saved && saved.themeId === theme.id ? saved : startNewCampaign(), host.timer);
  const battles = host.battles ?? new SimulatedBattle(theme, host.random);
  const chronicle = host.steps && new Chronicle(stateAfter, host.steps);
  const controller = new StrategicController({
    session,
    context,
    bus,
    view: host.view,
    battles,
    boardBattles: host.boardBattles?.({ injuries: host.decidesFates ? context.ruleset.injuries : null, fighterInBattle: (fighterId) => fighterInBattle(fighterId, session.state, context) }) ?? battles,
    ...(host.onBattleFailure ? { onBattleFailure: host.onBattleFailure } : {}),
    dice: host.random,
    steps: () => host.store.steps(),
    navigator: host.navigator,
    debugTools: host.debug ? STANDARD_DEBUG_TOOLS : [],
    ...(host.decidesFates ? { campAids: { statuses: fighterStatuses(context.ruleset), improvementTools: IMPROVEMENT_TOOLS } } : {}),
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
export function campaignContext(theme: Theme, random: RandomSource): CampaignContext {
  const ruleset = standardRuleset();
  const effects = new EffectRegistry(STANDARD_EFFECT_HANDLERS);
  const problems = themeProblems(theme, ruleset, effects);
  if (problems.length > 0) throw new Error(`Theme "${theme.id}" is broken:\n${problems.join("\n")}`);
  const homes = new Map<string, HomeRules>(theme.warbandTypes.map((type) => [type.id, new DataDrivenHomeRules(homeForWarband(theme.home, type.id))]));
  const homeRulesFor = (warbandTypeId: string) => {
    const rules = homes.get(warbandTypeId);
    if (!rules) throw new Error(`Theme "${theme.id}" has no warband type "${warbandTypeId}"`);
    return rules;
  };
  return { theme, ruleset, homeRulesFor, missions: new DataDrivenMissionBoard(theme), hell: new ChangingHell(theme.hell ?? []), effects, random };
}
