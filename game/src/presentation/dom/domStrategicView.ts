import type { Intent } from "../../application/view/intent";
import type { StrategicView } from "../../application/view/strategicView";
import type { ScreenModel, StrategicViewModel } from "../../application/view/viewModel";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { aftermathView } from "./aftermathView";
import { campView } from "./campView";
import type { Emit } from "./elements";
import { el } from "./elements";
import { headerView } from "./headerView";
import { musterView } from "./musterView";
import "./styles.css";

/** Draws the game between fights into a DOM element and reports clicks as intents. */
export class DomStrategicView implements StrategicView {
  private readonly listeners = new Set<(intent: Intent) => void>();

  private readonly root: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  render(model: StrategicViewModel): void {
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
      { className: model.busy ? "app busy" : "app", attrs: { "aria-busy": String(model.busy) } },
      headerView(model.header, this.emit),
      model.notice ? this.notice(model.notice) : null,
      this.screen(model.screen),
    );
  }

  private screen(screen: ScreenModel): HTMLElement {
    switch (screen.kind) {
      case "camp":
        return campView(screen, this.emit);
      case "muster":
        return musterView(screen, this.emit);
      case "aftermath":
        return aftermathView(screen, this.emit);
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
    const match = [...this.root.querySelectorAll<HTMLElement>("[data-focus]")].find(
      (element) => element.getAttribute("data-focus") === key,
    );
    match?.focus();
  }
}
