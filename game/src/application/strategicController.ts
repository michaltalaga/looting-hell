import type { CampaignState } from "../domain/model/campaign";
import type { BattleReportSource } from "../domain/ports/battleReportSource";
import type { EventBus, Unsubscribe } from "../domain/ports/eventBus";
import { onEvent } from "../domain/ports/eventBus";
import type { CampaignContext } from "./campaignContext";
import type { CampaignSession, SessionEvent } from "./campaignSession";
import type { Intent } from "./view/intent";
import type { StrategicView } from "./view/strategicView";
import { strategicViewModel } from "./view/strategicViewModel";
import { describeRefusal } from "./view/words";

export interface ControllerDependencies {
  readonly session: CampaignSession;
  readonly context: CampaignContext;
  readonly bus: EventBus<SessionEvent>;
  readonly view: StrategicView;
  readonly battles: BattleReportSource;
  readonly startNewCampaign: () => CampaignState;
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
        return this.fight();
      case "newCampaign":
        this.deps.session.replace(this.deps.startNewCampaign());
        return;
      case "dismissNotice":
        this.notice = null;
        this.render();
        return;
      default:
        this.deps.session.dispatch(intent);
    }
  }

  private async fight(): Promise<void> {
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
      const report = await this.deps.battles.fight(roster);
      this.busy = false;
      this.deps.session.dispatch({ type: "recordBattle", report });
    } catch (error) {
      this.busy = false;
      this.notice = `The battle could not be fought: ${error instanceof Error ? error.message : String(error)}`;
      this.render();
    }
  }

  private render(): void {
    this.deps.view.render(
      strategicViewModel(this.deps.session.state, this.deps.context, { notice: this.notice, busy: this.busy }),
    );
  }
}
