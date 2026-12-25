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
import type { FighterStatus } from "./debug/fighterStatuses";
import { chosenMission, encounterOf } from "./queries";
import type { Intent } from "./view/intent";
import type { StrategicView } from "./view/strategicView";
import { strategicViewModel } from "./view/strategicViewModel";
import { describeRefusal } from "./view/words";

export interface ControllerDependencies {
  readonly session: CampaignSession;
  readonly context: CampaignContext;
  readonly bus: EventBus<SessionEvent>;
  readonly view: StrategicView;
  /** Fights a quick battle from a roster. */
  readonly battles: BattleReportSource;
  /** Fights the mission itself, which the player leads turn by turn. */
  readonly boardBattles: BattleReportSource;
  /** The dice the battles are rolled with, put back to where they stood to fight one again. */
  readonly dice: RepeatableRandom;
  /** Opens the main menu. */
  readonly navigator: PageNavigator;
  /** Debug mode's tools, offered beside the game; none for a player not allowed to debug. */
  readonly debugTools?: readonly DebugTool[];
  /** The statuses the player may give a fighter by hand; none for one not allowed to. */
  readonly statuses?: readonly FighterStatus[];
  /** The campaign's steps, where the player may go back to them. */
  readonly chronicle?: Chronicle<CampaignStep, CampaignState>;
}

/**
 * Connects a view to the session: intents become commands, and every change on the
 * bus is drawn again. It holds only what is about the screen: a notice and a busy flag.
 */
export class StrategicController {
  private notice: string | null = null;
  private busy = false;

  private readonly deps: ControllerDependencies;

  constructor(deps: ControllerDependencies) {
    this.deps = deps;
  }

  start(): Unsubscribe {
    const stops = [
      onEvent(this.deps.bus, "stateChanged", () => {
        this.notice = null;
        this.render();
      }),
      onEvent(this.deps.bus, "commandRefused", (event) => {
        this.notice = describeRefusal(event.refusal, this.deps.session.state, this.deps.context);
        this.render();
      }),
      this.deps.view.onIntent((intent) => void this.handle(intent)),
    ];
    this.render();
    return () => stops.forEach((stop) => stop());
  }

  /** Carries out one intent. Resolves once any battle it started has been recorded. */
  async handle(intent: Intent): Promise<void> {
    switch (intent.type) {
      case "fight":
        return this.fight(this.deps.battles);
      case "fightOnBoard":
        return this.fight(this.deps.boardBattles);
      case "goBack":
        this.goBack(intent.to);
        return;
      case "fightAgain":
        return this.fightAgain(intent.step);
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

  private async fight(battles: BattleReportSource): Promise<void> {
    if (this.busy || !this.deps.session.dispatch({ type: "joinBattle", dice: this.deps.dice.position }).ok) return;
    const { roster } = this.deps.session.musterPreview();
    this.busy = true;
    this.render();
    try {
      const mission = chosenMission(this.deps.context, this.deps.session.state);
      const report = await battles.fight(roster, mission ? encounterOf(this.deps.context, mission) : undefined);
      this.busy = false;
      this.deps.session.dispatch({ type: "recordBattle", report });
    } catch (error) {
      this.busy = false;
      this.notice = `The battle could not be fought: ${error instanceof Error ? error.message : String(error)}`;
      this.render();
    }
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

  private render(): void {
    const { session, context, view, chronicle, debugTools = [], statuses = [] } = this.deps;
    const history = chronicle ? historyModel(chronicle.steps, session.state, context) : null;
    view.render(strategicViewModel(session.state, context, { notice: this.notice, busy: this.busy }, { debugTools, statuses, history }));
  }
}
