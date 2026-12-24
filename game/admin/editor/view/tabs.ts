import type { OpenSections } from "../openSections.ts";
import { h } from "./dom.ts";

/** One tab: its name, a word or two after it such as how much is left to make, and what it shows. */
export interface Tab {
  readonly label: string;
  readonly badge: HTMLElement | null;
  readonly content: readonly HTMLElement[];
  /** Told whenever the tab is turned to or away from, for what is drawn only while it is seen. */
  readonly onShow?: (shown: boolean) => void;
}

export interface Tabs {
  readonly element: HTMLElement;
  /** Turns to the tab that holds an element, as when something on another tab leads to it. */
  bringForward(inside: HTMLElement): void;
}

/** Tabs, one shown at a time: the one last chosen, kept by the key, or the first. The others stay drawn, out of sight, so nothing in them is lost. */
export function tabbed(key: string, sections: OpenSections, tabs: readonly Tab[]): Tabs {
  const keyOf = (tab: Tab) => `${key}/tab/${tab.label}`;
  const drawn = tabs.map((tab) => ({
    tab,
    choose: h("button", { attrs: { type: "button", role: "tab" }, on: { click: () => choose(tab) } }, tab.label, tab.badge),
    panel: h("div", { className: "tab-panel", attrs: { role: "tabpanel", "aria-label": tab.label } }, ...tab.content),
  }));
  const show = (chosen: Tab | undefined) => {
    for (const { tab, choose: tabButton, panel } of drawn) {
      tabButton.setAttribute("aria-selected", String(tab === chosen));
      panel.hidden = tab !== chosen;
      tab.onShow?.(tab === chosen);
    }
  };
  const choose = (chosen: Tab) => {
    for (const tab of tabs) sections.setOpen(keyOf(tab), tab === chosen);
    show(chosen);
  };
  show(tabs.find((tab) => sections.isOpen(keyOf(tab), false)) ?? tabs[0]);
  return {
    element: h("div", { className: "tabs" }, h("div", { className: "tab-list", attrs: { role: "tablist" } }, ...drawn.map((one) => one.choose)), ...drawn.map((one) => one.panel)),
    bringForward: (inside) => {
      const holder = drawn.find(({ panel }) => panel.contains(inside));
      if (holder) choose(holder.tab);
    },
  };
}
