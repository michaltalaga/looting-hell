import type { Intent } from "../../application/view/intent";
import type { StrategicView } from "../../application/view/strategicView";
import type { AftermathScreenModel, ScreenModel, StrategicViewModel } from "../../application/view/viewModel";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { AfterBattleListener } from "../afterBattle/afterBattleMoments";
import { AfterBattleScreen } from "../afterBattle/afterBattleScreen";
import { movesOnceOver } from "../afterBattle/movesOnceOver";
import { detailsSheet } from "../afterBattle/detailsSheet";
import { USUAL_PACE } from "../afterBattle/tellingPaces";
import type { PaceChoice } from "../afterBattle/tellingPaces";
import { CampScreen } from "../camp/campScreen";
import type { CampScreenParts, WaysOnViews } from "../camp/campScreen";
import type { CampStyles, StandIns } from "../camp/campStyles";
import { MusterScreen } from "../muster/musterScreen";
import type { MissionBoardView } from "./board/missionBoardView";
import type { Emit } from "./elements";
import { button, el, focusKey, focusOn } from "./elements";
import { withGold } from "./goldText";
import { holdOnly } from "./holdOnly";
import { Hud } from "./hud";
import { SheetsOver } from "./sheetsOver";
import type { OpenSheet } from "./sheetsOver";
import { hearStrayEscape } from "./strayEscape";
import { statisticsSheet } from "../statistics/statisticsSheet";
import { UiKitDresser } from "./uiKit";
import type { UiKits } from "./uiKit";
import "./common.css";
import "./uiKit.css";

/** No UI kits: every screen keeps the game's own look. */
const NO_KITS: UiKits = { kitFor: () => Promise.resolve(new Map()) };

/** The screens on which the player is in the camp. */
const IN_CAMP: ReadonlySet<ScreenModel["kind"]> = new Set(["camp", "board", "map"]);

/** What a game may add to its screens. */
export interface StrategicViewExtras {
  /** They float over every screen beside the gold, such as those of the sound. */
  readonly options?: readonly HTMLElement[];
  /** Told what happens on the screen after a battle, such as for its sounds. */
  readonly announce?: AfterBattleListener;
  /** How fast what follows a battle is told, as the player last chose; always as usual where nothing keeps it. */
  readonly pace?: PaceChoice;
}

const ALWAYS_USUAL: PaceChoice = { offered: [USUAL_PACE], chosen: USUAL_PACE, choose: () => undefined };

/** Draws the game between fights into a DOM element, in the warband's UI kit, and reports clicks as intents. */
export class DomStrategicView implements StrategicView {
  private readonly listeners = new Set<(intent: Intent) => void>();

  private readonly root: HTMLElement;
  private readonly dresser: UiKitDresser;
  private readonly camp: CampScreen;
  private readonly styles: CampStyles;
  private readonly standIns: StandIns;
  private readonly quests: MissionBoardView;
  private readonly muster: MusterScreen;
  private readonly hud: Hud;
  private readonly announce: AfterBattleListener;
  private readonly pace: PaceChoice;
  private model: StrategicViewModel | null = null;
  /** The battle being told of. */
  private afterBattle: { readonly battleId: string; readonly screen: AfterBattleScreen } | null = null;
  private readonly sheetsOver = new SheetsOver();
  private readonly app = el("div");

  constructor(root: HTMLElement, camp: CampScreenParts, waysOn: WaysOnViews, kits: UiKits = NO_KITS, { options = [], announce = () => undefined, pace = ALWAYS_USUAL }: StrategicViewExtras = {}) {
    this.root = root;
    this.hud = new Hud(options);
    this.announce = announce;
    this.pace = pace;
    this.quests = waysOn.missions;
    this.muster = new MusterScreen(waysOn.missions, camp.styles, camp.standIns.muster);
    this.dresser = new UiKitDresser(root, kits);
    this.camp = new CampScreen(camp, waysOn);
    this.styles = camp.styles;
    this.standIns = camp.standIns;
    this.styles.listen(() => this.redress());
    hearStrayEscape(root);
  }

  render(model: StrategicViewModel): void {
    this.model = model;
    void this.dresser.wear(model.uiKit);
    const focused = this.focusedKey();
    const sheets = this.sheets(model);
    this.lay(model, sheets);
    holdOnly(this.root, [this.app]);
    this.restoreFocus(this.sheetsOver.focusFor(sheets, focused));
  }

  async setOut(): Promise<void> {
    const screen = this.model?.screen;
    // Nobody goes back to the camp from here, and the battle that is made ready meanwhile needs the room it takes.
    this.camp.dispose();
    await this.muster.setOut();
    // By now the battle has asked for what it needs itself.
    if (screen?.kind === "muster") this.styles.chosen.ahead(movesOnceOver(this.styles.settingFor(screen.warbandType).look, screen.choices.filter(({ checked }) => checked)));
  }

  onIntent(listener: (intent: Intent) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Draws everything anew, as the game's look has changed. What a battle hides is drawn once the battle is over. */
  private redress(): void {
    this.camp.redress();
    this.afterBattle?.screen.redress();
    if (this.model && !this.model.busy) this.render(this.model);
  }

  private readonly emit: Emit = (intent) => {
    for (const listener of [...this.listeners]) listener(intent);
  };

  /** Puts together what the page shows, leaving on it what stays, such as the camp under its map. */
  private lay(model: StrategicViewModel, sheets: readonly OpenSheet[]): void {
    const hud = this.hud.render(model, this.emit);
    const screen = this.screen(model.screen, model.busy);
    this.sheetsOver.cover([hud, screen], sheets);
    this.app.className = `app in-kit${model.busy ? " busy" : ""}${IN_CAMP.has(model.screen.kind) ? " app-camp" : ""}`;
    this.app.setAttribute("aria-busy", String(model.busy));
    holdOnly(this.app, [hud, ...(model.notice ? [this.notice(model.notice)] : []), screen, ...sheets.map(({ element }) => element)]);
  }

  /** What lies open over the screen, the last on top. */
  private sheets({ screen, statistics }: StrategicViewModel): readonly OpenSheet[] {
    return [
      ...(screen.kind === "aftermath" && screen.details.isOpen ? [{ element: detailsSheet(screen, this.emit), closeKey: focusKey(screen.details.close.intent) }] : []),
      ...(statistics ? [{ element: statisticsSheet(statistics, this.emit, this.styles.settingFor(statistics.warbandType)), closeKey: focusKey(statistics.close.intent) }] : []),
    ];
  }

  /**
   * The missions are read in the camp, so it is kept, resting, while a team is picked for one of them. A battle and
   * what comes of it need the room it takes: it is made again after.
   */
  private screen(screen: ScreenModel, inBattle: boolean): HTMLElement {
    if (screen.kind === "aftermath" || inBattle) this.camp.dispose();
    else if (screen.kind === "muster") this.camp.rest();
    if (screen.kind !== "muster") this.muster.dispose();
    if (screen.kind !== "aftermath" || screen.battleId !== this.afterBattle?.battleId) this.endAfterBattle();
    switch (screen.kind) {
      case "camp":
        return this.camp.render(screen, this.emit);
      case "board":
        return this.camp.renderBoard(screen, this.emit);
      case "map":
        return this.camp.renderMap(screen, this.emit);
      case "muster":
        return this.muster.render(screen, this.emit, inBattle);
      case "aftermath":
        return this.aftermath(screen);
    }
  }

  /** What a battle led to is told once, from its beginning to its end, however often the screen is drawn meanwhile. */
  private aftermath(screen: AftermathScreenModel): HTMLElement {
    this.afterBattle ??= { battleId: screen.battleId, screen: new AfterBattleScreen(screen, { styles: this.styles, standIn: this.standIns.afterBattle, quests: this.quests, announce: this.announce, pace: this.pace }, this.emit) };
    return this.afterBattle.screen.element;
  }

  private endAfterBattle(): void {
    this.afterBattle?.screen.dispose();
    this.afterBattle = null;
  }

  private notice(text: string): HTMLElement {
    return el(
      "div",
      { className: "notice toast", attrs: { role: "alert" } },
      el("span", {}, ...withGold(text)),
      button("other", { onClick: () => this.emit({ type: "dismissNotice" }) }, "Dismiss"),
    );
  }

  /** Redrawing replaces most of what the page shows, so keyboard focus is carried over by key. */
  private focusedKey(): string | null {
    const active = this.root.ownerDocument.activeElement;
    return active && this.root.contains(active) ? active.getAttribute("data-focus") : null;
  }

  private restoreFocus(key: string | null): void {
    if (key !== null) focusOn(this.root, key);
  }
}
