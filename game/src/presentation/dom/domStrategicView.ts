import type { Intent } from "../../application/view/intent";
import type { StrategicView } from "../../application/view/strategicView";
import type { AftermathScreenModel, ScreenModel, StrategicViewModel } from "../../application/view/viewModel";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { AfterBattleListener } from "../afterBattle/afterBattleMoments";
import { AfterBattleScreen } from "../afterBattle/afterBattleScreen";
import { detailsSheet } from "../afterBattle/detailsSheet";
import type { PaceChoice } from "../afterBattle/tellingPaces";
import { USUAL_PACE } from "../afterBattle/tellingPaces";
import type { CampScreenParts, WaysOnViews } from "../camp/campScreen";
import { CampScreen } from "../camp/campScreen";
import type { CampStyles, StandIns } from "../camp/campStyles";
import { MusterScreen } from "../muster/musterScreen";
import { statisticsSheet } from "../statistics/statisticsSheet";
import { Hud } from "../ui/parts/hud";
import type { Child, PieceOf } from "../ui/piece";
import { alert, box, button, drawing, line } from "../ui/pieces";
import type { MissionBoardView } from "./board/missionBoardView";
import "./common.css";
import { focusOn } from "./elements";
import { hearStrayEscape } from "./strayEscape";
import { OnPage } from "./ui/kinds/drawing";
import { PageSurface } from "./ui/pageSurface";
import type { UiKits } from "./uiKit";
import { UiKitDresser } from "./uiKit";
import "./uiKit.css";

/** No UI kits: every screen keeps the game's own look. */
const NO_KITS: UiKits = { kitFor: () => Promise.resolve(new Map()) };

/** The screens on which the player is in the camp. */
const IN_CAMP: ReadonlySet<ScreenModel["kind"]> = new Set(["camp", "board", "map"]);

/** What a game may add to its screens. */
export interface StrategicViewExtras {
  /** They float over every screen beside the gold, such as those of the sound. */
  readonly options?: readonly Child[];
  /** Told what happens on the screen after a battle, such as for its sounds. */
  readonly announce?: AfterBattleListener;
  /** How fast what follows a battle is told, as the player last chose; always as usual where nothing keeps it. */
  readonly pace?: PaceChoice;
}

const ALWAYS_USUAL: PaceChoice = { offered: [USUAL_PACE], chosen: USUAL_PACE, choose: () => undefined, listen: () => () => undefined };

/** Draws the game between fights into a DOM element, in the warband's UI kit, and reports clicks as intents. */
export class DomStrategicView implements StrategicView {
  private readonly listeners = new Set<(intent: Intent) => void>();

  private readonly root: HTMLElement;
  private readonly page: PageSurface;
  private readonly dresser: UiKitDresser;
  private readonly camp: CampScreen;
  private readonly styles: CampStyles;
  private readonly standIns: StandIns;
  private readonly quests: MissionBoardView;
  private readonly muster: MusterScreen;
  private readonly hud: Hud;
  private readonly announce: AfterBattleListener;
  private readonly pace: PaceChoice;
  /** What was shown last, and the screen it was shown on. */
  private shown: { readonly model: StrategicViewModel; readonly screen: HTMLElement } | null = null;
  /** The battle being told of. */
  private afterBattle: { readonly battleId: string; readonly screen: AfterBattleScreen } | null = null;

  constructor(root: HTMLElement, camp: CampScreenParts, waysOn: WaysOnViews, kits: UiKits = NO_KITS, { options = [], announce = () => undefined, pace = ALWAYS_USUAL }: StrategicViewExtras = {}) {
    this.root = root;
    this.page = new PageSurface(root);
    this.hud = new Hud(options, () => this.showAgain());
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
    void this.dresser.wear(model.uiKit);
    const focused = this.focusedKey();
    this.shown = { model, screen: this.screen(model.screen, model.busy) };
    this.showAgain();
    // Another screen has other buttons, but one that asks for the same keeps the keyboard's focus.
    if (focused !== null && this.focusedKey() === null) focusOn(this.root, focused);
  }

  setOut(): Promise<void> {
    return this.muster.setOut();
  }

  onIntent(listener: (intent: Intent) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Shows what there is now, once more too as something chosen over the screen has changed. */
  private showAgain(): void {
    if (this.shown) this.page.show(this.app(this.shown.model, this.shown.screen));
  }

  /** Draws everything anew, as the game's look has changed. What a battle hides is drawn once the battle is over. */
  private redress(): void {
    this.camp.redress();
    this.afterBattle?.screen.redress();
    if (this.shown && !this.shown.model.busy) this.render(this.shown.model);
  }

  private readonly emit = (intent: Intent): void => {
    for (const listener of [...this.listeners]) listener(intent);
  };

  private app(model: StrategicViewModel, element: HTMLElement): PieceOf<"part"> {
    const { screen, busy, notice, statistics } = model;
    return box(
      { name: `app in-kit${busy ? " busy" : ""}${IN_CAMP.has(screen.kind) ? " app-camp" : ""}`, isBusy: busy },
      this.hud.piece(model, this.emit),
      notice && alert({ name: "notice toast" }, line({}, notice), button("other", { key: "dismiss", press: () => this.emit({ type: "dismissNotice" }) }, "Dismiss")),
      drawing(new OnPage(element), "screen"),
      // What lies open over the screen, the last on top.
      screen.kind === "aftermath" && screen.details.isOpen && detailsSheet(screen, this.emit),
      statistics && statisticsSheet(statistics, this.emit, this.styles.settingFor(statistics.warbandType)),
    );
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

  /** The key of what has the keyboard's focus. */
  private focusedKey(): string | null {
    const active = this.root.ownerDocument.activeElement;
    return active && this.root.contains(active) ? active.getAttribute("data-focus") : null;
  }
}
