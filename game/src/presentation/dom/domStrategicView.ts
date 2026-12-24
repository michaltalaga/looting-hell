import type { Intent } from "../../application/view/intent";
import type { StrategicView } from "../../application/view/strategicView";
import type { ScreenModel, StrategicViewModel } from "../../application/view/viewModel";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { CampScreen } from "../camp/campScreen";
import type { CampScreenParts } from "../camp/campScreen";
import { aftermathView } from "./aftermathView";
import type { MissionBoardView } from "./board/missionBoardView";
import { DebugPanel } from "./debugPanel";
import type { Emit } from "./elements";
import { el } from "./elements";
import { headerView } from "./headerView";
import { MusterScreen } from "./musterScreen";
import { UiKitDresser } from "./uiKit";
import type { UiKits } from "./uiKit";
import "./styles.css";
import "./muster.css";
import "./uiKit.css";

/** No UI kits: every screen keeps the game's own look. */
const NO_KITS: UiKits = { kitFor: () => Promise.resolve(new Map()) };

/** Draws the game between fights into a DOM element, in the warband's UI kit, and reports clicks as intents. */
export class DomStrategicView implements StrategicView {
  private readonly listeners = new Set<(intent: Intent) => void>();

  private readonly root: HTMLElement;
  private readonly dresser: UiKitDresser;
  private readonly camp: CampScreen;
  private readonly parts: CampScreenParts;
  private readonly quests: MissionBoardView;
  private readonly muster: MusterScreen;
  private readonly debug = new DebugPanel();

  constructor(root: HTMLElement, camp: CampScreenParts, quests: MissionBoardView, kits: UiKits = NO_KITS) {
    this.root = root;
    this.quests = quests;
    this.muster = new MusterScreen(quests, camp);
    this.dresser = new UiKitDresser(root, kits);
    this.camp = new CampScreen(camp);
    this.parts = camp;
  }

  render(model: StrategicViewModel): void {
    void this.dresser.wear(model.uiKit);
    const focused = this.focusedKey();
    this.root.replaceChildren(this.layout(model));
    this.restoreFocus(focused);
  }

  onIntent(listener: (intent: Intent) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private readonly emit: Emit = (intent) => {
    for (const listener of [...this.listeners]) listener(intent);
  };

  private layout(model: StrategicViewModel): HTMLElement {
    return el(
      "div",
      { className: `app${model.busy ? " busy" : ""}${model.screen.kind === "camp" ? " app-camp" : ""}`, attrs: { "aria-busy": String(model.busy) } },
      this.header(model),
      model.notice ? this.notice(model.notice) : null,
      this.screen(model.screen),
    );
  }

  /** The top bar, with debug mode's tools beside the funds for a player allowed them. */
  private header(model: StrategicViewModel): HTMLElement {
    return headerView(model.header, this.emit, model.debug ? this.debug.render(model.debug, this.emit) : null);
  }

  private screen(screen: ScreenModel): HTMLElement {
    if (screen.kind !== "camp") this.camp.dispose();
    switch (screen.kind) {
      case "camp":
        return this.camp.render(screen, this.emit);
      case "board":
        return this.quests.board(screen, this.emit);
      case "muster":
        return this.muster.render(screen, this.emit);
      case "aftermath":
        return aftermathView(screen, this.emit, { look: this.parts.looks.lookFor(screen.warbandType), pictures: this.parts.pictures });
    }
  }

  private notice(text: string): HTMLElement {
    return el(
      "div",
      { className: "notice", attrs: { role: "alert" } },
      el("span", {}, text),
      el(
        "button",
        {
          className: "button button-small button-quiet",
          attrs: { type: "button" },
          onClick: () => this.emit({ type: "dismissNotice" }),
        },
        "Dismiss",
      ),
    );
  }

  /** Redrawing replaces every element, so keyboard focus is carried over by key. */
  private focusedKey(): string | null {
    const active = this.root.ownerDocument.activeElement;
    return active && this.root.contains(active) ? active.getAttribute("data-focus") : null;
  }

  private restoreFocus(key: string | null): void {
    if (key === null) return;
    const match = [...this.root.querySelectorAll<HTMLElement>("[data-focus]")].find((element) => element.getAttribute("data-focus") === key);
    match?.focus();
  }
}
