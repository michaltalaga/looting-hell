import type { BattleReportSource } from "../domain/ports/battleReportSource";
import type { EventBus, Unsubscribe } from "../domain/ports/eventBus";
import { onEvent } from "../domain/ports/eventBus";
import type { PageNavigator } from "../domain/ports/pageNavigator";
import type { CampaignContext } from "./campaignContext";
import type { CampaignSession, SessionEvent } from "./campaignSession";
import type { DebugTool } from "./debug/debugTools";
import { chosenMission, oppositionOf } from "./queries";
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
  /** Fights a battle the player leads turn by turn on the hex board. */
  readonly boardBattles: BattleReportSource;
  /** Opens the list of the player's games. */
  readonly navigator: PageNavigator;
  /** Debug mode's tools, offered beside the game; none for a player not allowed to debug. */
  readonly debugTools?: readonly DebugTool[];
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
      case "toGames":
        this.deps.navigator.open("games");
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
    if (this.busy) return;
    const { roster } = this.deps.session.musterPreview();
    if (roster.fighters.length === 0) {
      this.notice = describeRefusal({ code: "emptyMuster" }, this.deps.session.state, this.deps.context);
      this.render();
      return;
    }
    this.busy = true;
    this.render();
    try {
      const mission = chosenMission(this.deps.context, this.deps.session.state);
      const report = await battles.fight(roster, mission ? oppositionOf(this.deps.context, mission) : undefined);
      this.busy = false;
      this.deps.session.dispatch({ type: "recordBattle", report });
    } catch (error) {
      this.busy = false;
      this.notice = `The battle could not be fought: ${error instanceof Error ? error.message : String(error)}`;
      this.render();
    }
  }

  private render(): void {
    this.deps.view.render(strategicViewModel(this.deps.session.state, this.deps.context, { notice: this.notice, busy: this.busy }, this.deps.debugTools));
  }
}
