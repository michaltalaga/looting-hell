import type { TacticalIntent } from "../../../../application/battle/tactics/tacticalIntent";
import type { TacticalBanner, TacticalViewModel } from "../../../../application/battle/tactics/tacticalModel";
import { adminTools, forAdmin } from "../../../dom/adminTools";
import { actionButton, bareActionButton, el } from "../../../dom/elements";
import { withGold } from "../../../dom/goldText";
import { ways } from "../../../dom/ways";
import { BattleHistoryTray } from "../battleHistoryTray";
import { EndTray } from "../endTray";
import { FighterDetails } from "../fighterDetails";
import type { PortraitsHost, PortraitsOf } from "../fighterPortraits";
import { FighterPortraits } from "../fighterPortraits";

/** What the panels ask of the screen they are on. */
export interface PanelsHost extends Omit<PortraitsHost, "details"> {
  /** The card with a fighter's details has been opened over the board, or closed. */
  readonly detailsOpened: (isOpen: boolean) => void;
  /** Whether the battle's end is told by a splash already. */
  readonly isEndTold: () => boolean;
  /** The player leaves the field with the button that asks for this. */
  readonly leave: (intent: TacticalIntent) => void;
}

/** What the battle tells the player in words and offers in buttons: the bar, the portraits of both sides, a fighter's details, the line saying what clicking does and the banner once it is over. Each is drawn again only when what it shows changed, so a click is never lost to a redraw. */
export class Panels {
  /** What the page itself lays over the board, such as the choices of the trial battle: the view keeps clear of it as of the screen's own panels. */
  readonly pagePanels: Element[] = [];
  readonly portraits: Readonly<Record<PortraitsOf, FighterPortraits>>;
  readonly details: FighterDetails;
  readonly slots: Readonly<Record<"bar" | "ways" | "hint" | "banner", HTMLElement>> = {
    bar: el("div", { className: "battle-bar-slot" }),
    ways: el("div", { className: "battle-ways-slot" }),
    hint: el("div", { className: "battle-hint-slot" }),
    banner: el("div", { className: "tactics-banner-slot" }),
  };
  // The bar is drawn again whenever what it shows changes; the look's picker, the options and the tools move into each new bar, keeping their state.
  readonly lookSlot = el("div", { className: "battle-look-slot" });
  readonly optionsSlot = el("div", { className: "battle-options-slot" });
  private readonly adminSlot = adminTools("battle-options-slot battle-admin trays-left");
  private readonly host: PanelsHost;
  private readonly endTray: EndTray;
  private readonly history = new BattleHistoryTray();
  private readonly drawn = new Map<string, string>();
  private model: TacticalViewModel | null = null;
  /** Why something the player did on the board itself came to nothing, said in place of what clicking does. */
  private told: string | null = null;

  constructor(host: PanelsHost) {
    this.host = host;
    this.details = new FighterDetails(host.detailsOpened);
    const withDetails: PortraitsHost = { ...host, details: this.details };
    this.portraits = { band: new FighterPortraits(withDetails), enemies: new FighterPortraits(withDetails, "enemies") };
    this.endTray = new EndTray(host.emit);
  }

  /** Whether a tray is open that the battle waits for, so that nobody falls while its end is picked. */
  get isTrayOpen(): boolean {
    return this.endTray.isOpen || this.history.isOpen;
  }

  /** What lies over the board while the player looks about on it. */
  get overBoard(): readonly Element[] {
    const { slots: { bar, hint, ways: corners }, portraits: { band, enemies }, details } = this;
    return [...bar.children, band.element, hint, ...corners.querySelectorAll(".button"), ...details.element.children, enemies.element, ...this.pagePanels];
  }

  /** Shows the fighters anew, as the battle is drawn another way now. */
  redrawFighters(): void {
    for (const portraits of Object.values(this.portraits)) portraits.redraw();
    this.details.redraw();
  }

  /** Tells the player why what they did on the board came to nothing, until told that they did something else, by null. */
  tell(why: string | null): void {
    this.told = why;
    if (this.model) this.showLines(this.model);
  }

  show(model: TacticalViewModel): void {
    this.model = model;
    const { bar, ways: corners, banner } = this.slots;
    this.showEndTray(model.endByHand);
    this.offerHistory(model.history);
    if (this.changed("bar", [model.title, model.goal, model.carried, model.heading, model.turn, model.retreat])) bar.replaceChildren(this.bar(model));
    if (this.changed("ways", [model.actions, model.finish, model.phase])) corners.replaceChildren(this.waysOn(model));
    this.portraits.band.show(model);
    this.portraits.enemies.show({ fighters: model.enemies, label: model.enemiesLabel });
    this.details.show(model.fighters);
    this.showLines(model);
    if (this.changed("banner", [model.banner])) banner.replaceChildren(model.banner ? this.banner(model.banner) : el("span"));
  }

  private showLines({ hint, newsLine, ...model }: TacticalViewModel): void {
    const notice = this.told ?? model.notice;
    if (this.changed("hint", [hint, notice, newsLine])) this.slots.hint.replaceChildren(lines({ hint, notice, newsLine }));
  }

  /** The tool that ends the battle by hand, where the player has it. */
  private showEndTray(model: TacticalViewModel["endByHand"]): void {
    const { element } = this.endTray;
    if (!model) {
      this.endTray.close();
      element.remove();
      return;
    }
    this.endTray.show(model);
    if (!this.adminSlot.contains(element)) this.adminSlot.prepend(element);
  }

  /** The way back to earlier moments, drawn again only when there are others: a list being read stays as it is. */
  private offerHistory(model: TacticalViewModel["history"]): void {
    if (!model || !this.changed("history", [model])) return;
    this.history.render(model, this.host.emit);
    this.adminSlot.append(this.history.element);
  }

  /** Whether a panel shows something else than when it was last asked about. */
  private changed(panel: string, shows: readonly unknown[]): boolean {
    const key = JSON.stringify(shows);
    if (this.drawn.get(panel) === key) return false;
    this.drawn.set(panel, key);
    return true;
  }

  private bar(model: TacticalViewModel): HTMLElement {
    const { emit } = this.host;
    return el(
      "header",
      { className: "battle-bar" },
      el("div", { className: "battle-title" }, model.title, model.goal ? el("p", { className: "battle-goal", attrs: { "data-testid": "goal" } }, model.goal) : null),
      el("span", { className: "tactics-heading", attrs: { "data-testid": "round" } }, model.heading),
      model.carried ? el("span", { className: "battle-carried", attrs: { "data-testid": "carried" } }, ...withGold(model.carried)) : null,
      model.turn ? el("span", { className: `tactics-turn${model.yourTurn ? " yours" : ""}`, attrs: { "data-testid": "turn" } }, model.turn) : null,
      this.lookSlot,
      el("span", { className: "grow" }),
      this.optionsSlot,
      model.retreat ? actionButton(model.retreat, emit, "destroy") : null,
      this.adminSlot,
    );
  }

  /** What can be done now, in the window's corner. */
  private waysOn({ actions, finish }: TacticalViewModel): HTMLElement {
    const { emit } = this.host;
    return ways({ left: [], right: [...actions.map((action) => actionButton(action, emit, action.intent.type === "endActivation" ? "onward" : "other")), finish && actionButton(finish, emit, "onward")] });
  }

  private banner({ title, detail, goBack, leave }: TacticalBanner): HTMLElement {
    return el(
      "div",
      { className: "box tactics-banner", attrs: { "data-testid": "banner", role: "dialog", "aria-label": title } },
      this.host.isEndTold() ? null : el("h2", { className: "heading big" }, title),
      el("p", { className: "tactics-banner-detail" }, ...withGold(detail)),
      goBack && adminTools("banner-admin", forAdmin(bareActionButton(goBack, this.host.emit))),
      actionButton(leave, this.host.leave, "onward"),
    );
  }
}

/** What has just happened, and what clicking does now, or why it did nothing. */
function lines({ newsLine, notice, hint }: Pick<TacticalViewModel, "newsLine" | "notice" | "hint">): HTMLElement {
  return el(
    "div",
    { className: "tactics-lines" },
    newsLine ? el("p", { className: "tactics-news", attrs: { "data-testid": "news-line", role: "log" } }, newsLine) : null,
    el("p", { className: `battle-hint${notice ? " notice" : ""}`, attrs: { "data-testid": "hint", role: "status" } }, notice ?? hint),
  );
}
