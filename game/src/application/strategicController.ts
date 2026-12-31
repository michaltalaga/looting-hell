import type { CampaignStep } from "../domain/chronicle";
import type { CampaignState } from "../domain/model/campaign";
import type { BattleReportSource } from "../domain/ports/battleReportSource";
import type { EventBus, Unsubscribe } from "../domain/ports/eventBus";
import { onEvent } from "../domain/ports/eventBus";
import type { PageNavigator } from "../domain/ports/pageNavigator";
import type { RepeatableRandom } from "../domain/ports/randomSource";
import type { CampaignContext } from "./campaignContext";
import type { CampaignSession, SessionEvent } from "./campaignSession";
import type { Chronicle } from "./chronicle/chronicle";
import { historyModel } from "./chronicle/historyModel";
import type { DebugTool } from "./debug/debugTools";
import type { MilestoneKind } from "./debug/milestones";
import type { CampAids } from "./presenters/campModel";
import { strategicViewModel } from "./presenters/strategicViewModel";
import { describeRefusal } from "./presenters/words";
import { chosenMission, encounterOf, isBegunAgain, openingFight } from "./queries";
import type { StatisticsOf } from "./statistics/statisticsModel";
import { statisticsModel } from "./statistics/statisticsModel";
import type { Intent } from "./view/intent";
import type { StrategicView } from "./view/strategicView";

/** What a player is told when a battle breaks down: what to do about it, not what broke. */
const BATTLE_FAILED = "The battle couldn't begin. Reload the page and start it again: your game is saved.";

export interface ControllerDependencies {
  readonly session: CampaignSession;
  readonly context: CampaignContext;
  readonly bus: EventBus<SessionEvent>;
  readonly view: StrategicView;
  /** Fights a quick battle from a roster. */
  readonly battles: BattleReportSource;
  /** Fights the mission itself, which the player leads turn by turn. */
  readonly boardBattles: BattleReportSource;
  /** Told that the player is out of any battle, as the game opens and as each is over: not while the fight a campaign opens with is still to be won. */
  readonly onBetweenFights?: () => void;
  /** Told what broke a battle down, for whoever makes the game: the player is only told what to do. */
  readonly onBattleFailure?: (error: unknown) => void;
  /** The dice the battles are rolled with, put back to where they stood to fight one again. */
  readonly dice: RepeatableRandom;
  /** Opens the main menu. */
  readonly navigator: PageNavigator;
  /** Debug mode's tools, offered beside the game; none for a player not allowed to debug. */
  readonly debugTools?: readonly DebugTool[];
  /** What the player may give the band and take from it by hand; nothing for one not allowed to. */
  readonly milestones?: readonly MilestoneKind[];
  /** What the player may do in camp by hand; nothing for one not allowed to. */
  readonly campAids?: CampAids;
  /** The campaign's steps, where the player may go back to them. */
  readonly chronicle?: Chronicle<CampaignStep, CampaignState>;
  /** Fetches every step of the campaign, which its statistics are worked out of. */
  readonly steps: () => Promise<readonly CampaignStep[]>;
}

/**
 * Connects a view to the session: intents become commands, and every change on the
 * bus is drawn again. It holds only what is about the screen: a notice, a busy flag and the sheets open over it.
 */
export class StrategicController {
  private notice: string | null = null;
  private busy = false;
  private detailsOpen = false;
  /** What the statistics are shown of while they are open, and the steps they are worked out of, once those have come. */
  private statistics: { readonly of: StatisticsOf; readonly steps: readonly CampaignStep[] | null } | null = null;

  private readonly deps: ControllerDependencies;

  constructor(deps: ControllerDependencies) {
    this.deps = deps;
  }

  start(): Unsubscribe {
    const stops = [
      onEvent(this.deps.bus, "stateChanged", () => {
        this.notice = null;
        this.detailsOpen = false;
        this.render();
      }),
      onEvent(this.deps.bus, "commandRefused", (event) => {
        this.notice = describeRefusal(event.refusal, this.deps.session.state, this.deps.context);
        this.render();
      }),
      this.deps.view.onIntent((intent) => void this.handle(intent)),
    ];
    this.render();
    void this.goOn();
    return () => stops.forEach((stop) => stop());
  }

  /** Carries out one intent. Resolves once any battle it started has been recorded. */
  async handle(intent: Intent): Promise<void> {
    switch (intent.type) {
      case "fight":
        return this.fight(this.deps.battles);
      case "fightOnBoard":
        return this.fight(this.deps.boardBattles, () => this.deps.view.setOut());
      case "goBack":
        this.goBack(intent.to);
        return this.goOn();
      case "fightAgain":
        return this.fightAgain(intent.step);
      case "showStatistics":
        return this.showStatistics(intent.of);
      case "closeStatistics":
        this.statistics = null;
        this.render();
        return;
      case "showDetails":
      case "closeDetails":
        this.detailsOpen = intent.type === "showDetails";
        this.render();
        return;
      case "toMainMenu":
        this.deps.navigator.open("title");
        return;
      case "dismissNotice":
        this.notice = null;
        this.render();
        return;
      default:
        this.deps.session.dispatch(intent);
    }
  }

  /** What comes next by itself: the fight the campaign opens with, for as long as it is to be won, or nothing, as the player is between fights. */
  private async goOn(): Promise<void> {
    const { context, session, boardBattles, onBetweenFights } = this.deps;
    if (openingFight(context, session.state)) return this.fight(boardBattles);
    onBetweenFights?.();
  }

  /** Has the team picked fight its mission. `setOut`: what is seen of them before the battle opens, which is made ready meanwhile. */
  private async fight(battles: BattleReportSource, setOut?: () => Promise<void>): Promise<void> {
    if (this.busy || !this.deps.session.dispatch({ type: "joinBattle", dice: this.deps.dice.position }).ok) return;
    const { roster } = this.deps.session.musterPreview();
    this.busy = true;
    const opens = setOut && this.seenOff(setOut);
    if (!opens) this.render();
    try {
      const mission = chosenMission(this.deps.context, this.deps.session.state);
      const fought = battles.fight(roster, mission ? encounterOf(this.deps.context, mission, this.deps.session.state.warband) : undefined, opens);
      // Whatever comes of the battle, even that it can't be fought, is shown only once they have set out.
      await Promise.allSettled([opens, fought]);
      const report = await fought;
      this.busy = false;
      if (isBegunAgain(this.deps.context, this.deps.session.state, report)) this.render();
      else this.deps.session.dispatch({ type: "recordBattle", report });
    } catch (error) {
      this.busy = false;
      this.deps.onBattleFailure?.(error);
      this.notice = BATTLE_FAILED;
      this.render();
      return;
    }
    return this.goOn();
  }

  /** Shows those who go setting out, and then the battle's own screen, even where the first couldn't be shown. */
  private async seenOff(setOut: () => Promise<void>): Promise<void> {
    await setOut().catch((error: unknown) => this.deps.onBattleFailure?.(error));
    this.render();
  }

  private goBack(to: number): void {
    const { chronicle, session } = this.deps;
    if (this.busy || !chronicle) return;
    session.dispatch({ type: "goBack", to, campaign: chronicle.stateAfter(to) });
  }

  /** Goes back to when a battle was joined, the dice too, and leads the same team into it. */
  private async fightAgain(step: number): Promise<void> {
    const joined = this.deps.chronicle?.steps[step - 1]?.events.find((event) => event.type === "battleJoined");
    if (this.busy || !joined) return;
    this.goBack(step);
    this.deps.dice.position = joined.dice;
    await this.fight(this.deps.boardBattles);
  }

  /** Opens the statistics, or shows them of something else; the steps are fetched as they open. */
  private async showStatistics(of: StatisticsOf): Promise<void> {
    const steps = this.statistics?.steps ?? null;
    this.statistics = { of, steps };
    this.render();
    if (steps) return;
    try {
      const fetched = await this.deps.steps();
      // They may have been closed meanwhile.
      if (this.statistics) this.statistics = { ...this.statistics, steps: fetched };
    } catch {
      this.statistics = null;
      this.notice = "The statistics couldn't be read. Try again in a moment.";
    }
    this.render();
  }

  private render(): void {
    const { session, context, view, chronicle, debugTools = [], milestones = [], campAids = {} } = this.deps;
    const history = chronicle ? historyModel(chronicle.steps, session.state, context) : null;
    const statistics = this.statistics && statisticsModel(this.statistics.steps, this.statistics.of, session.state.warband.typeId, context);
    view.render(strategicViewModel(session.state, context, { notice: this.notice, busy: this.busy, detailsOpen: this.detailsOpen }, { debugTools, milestones, history, ...campAids }, statistics));
  }
}
