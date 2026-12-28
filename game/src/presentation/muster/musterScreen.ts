import type { AbilityCardModel, MissionCostModel, MusterChoiceModel, MusterScreenModel, RosterTableRowModel } from "../../application/view/viewModel";
import { takeAnyKey } from "../battle/splash/anyKey";
import type { CampStyles } from "../camp/campStyles";
import type { MissionBoardView } from "../dom/board/missionBoardView";
import { buttonClass } from "../dom/button";
import type { Emit } from "../dom/elements";
import { el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { Tray } from "../dom/tray";
import { OnPage } from "../dom/ui/kinds/drawing";
import { elementOf } from "../dom/ui/pageSurface";
import { ways } from "../ui/parts/ways";
import { actionButton, drawing } from "../ui/pieces";
import type { MusterView, MusterViewMaker } from "./musterView";
import "../camp/camp.css";
import "./muster.css";

/** How long the band is still drawn as it goes dark over it on the way into a battle, in ms. */
const GOING_DARK = 700;

/** The band on show, kept between redraws. */
interface Shown {
  /** Whose band it is, and the style it is drawn in. */
  readonly key: string;
  readonly stage: HTMLElement;
  /** The part of the screen that is left for the band. */
  readonly room: HTMLElement;
  /** What the mission's sheet with the bill on it is held up in. */
  readonly side: HTMLElement;
  view: MusterView | null;
  /** Those picked have set out: nothing is left to be read or clicked, only the picture. */
  hasSetOut: boolean;
  /** Going dark on the way into a battle, to be gone when this timer runs out. */
  leaving: number | null;
  choices: readonly MusterChoiceModel[];
  press: (choice: MusterChoiceModel) => void;
}

/**
 * Picking a team: the band as its view shows it, each to be clicked, and beside it the mission's notice with the bill on it,
 * which grows with everyone picked. The numbers behind it are folded away in a tray.
 */
export class MusterScreen {
  private readonly quests: MissionBoardView;
  private readonly styles: CampStyles;
  private readonly standIn: MusterViewMaker;
  private shown: Shown | null = null;
  /** The whole screen, as last drawn. */
  private screen: HTMLElement | null = null;
  private readonly numbers = new Tray("muster-numbers", { toggleClass: buttonClass("other") });

  /** The band is drawn in the style the camp is drawn in, or by `standIn` where that can't be drawn. */
  constructor(quests: MissionBoardView, styles: CampStyles, standIn: MusterViewMaker) {
    this.quests = quests;
    this.styles = styles;
    this.standIn = standIn;
  }

  /** `inBattle`: those picked are on their way into a battle, which needs the room the band takes: it goes dark, and is gone. */
  render(model: MusterScreenModel, emit: Emit, inBattle = false): HTMLElement {
    const { stage, room, side, hasSetOut } = this.show(model, emit, inBattle);
    const bill = billOf(model.costs);
    side.replaceChildren(model.mission ? this.quests.notice(model.mission, bill) : el("div", { className: "box" }, bill));
    this.screen = el(
      "main",
      { className: `screen muster${hasSetOut ? " setting-out" : ""}`, attrs: { "data-testid": "muster-screen", "aria-label": model.heading } },
      stage,
      room,
      side,
      model.ask && el("header", { className: "muster-question" }, el("h1", { className: "heading" }, model.heading), el("p", { className: "gold" }, model.ask)),
      elementOf(ways({ left: [actionButton(model.toCamp, emit, "other"), drawing(new OnPage(this.numbersOf(model)))], right: [actionButton(model.fight, emit, "other"), actionButton(model.fightOnBoard, emit, "onward")] })),
    );
    return this.screen;
  }

  /** Has those picked set out for their mission, with nothing over the picture. Resolves once that has been seen; any click or key is enough of it. */
  async setOut(): Promise<void> {
    const { shown, screen } = this;
    if (!shown?.view || !screen) return;
    shown.hasSetOut = true;
    screen.classList.add("setting-out");
    const over = new AbortController();
    let letKeysGo = () => {};
    const enough = new Promise<void>((resolve) => {
      screen.addEventListener("pointerdown", () => resolve(), { signal: over.signal });
      letKeysGo = takeAnyKey(screen.ownerDocument, resolve);
    });
    await Promise.race([shown.view.setOut(), enough]);
    over.abort();
    letKeysGo();
  }

  /** The player has turned to something else. */
  dispose(): void {
    this.numbers.close();
    if (!this.shown) return;
    if (this.shown.leaving !== null) window.clearTimeout(this.shown.leaving);
    leave(this.shown);
    this.shown = null;
  }

  private show({ warbandType, choices }: MusterScreenModel, emit: Emit, inBattle: boolean): Shown {
    const key = `${warbandType} ${this.styles.chosen.id}`;
    if (this.shown && (this.shown.key !== key || (this.shown.leaving !== null && !inBattle))) this.dispose();
    const shown = this.shown ?? this.opened(key, warbandType);
    this.shown = shown;
    shown.choices = choices;
    shown.press = ({ intent }) => emit(intent);
    shown.view?.show(choices);
    if (inBattle) shown.leaving ??= window.setTimeout(() => leave(shown), GOING_DARK);
    return shown;
  }

  /** The band in the style the camp is drawn in, or as its stand-in shows it. */
  private opened(key: string, warbandType: string): Shown {
    const shown: Shown = { key, stage: el("div", { className: "muster-stage", attrs: { role: "group", "aria-label": "Band" } }), room: el("div", { className: "muster-room", attrs: { "aria-hidden": "true" } }), side: el("aside", { className: "quest-beside muster-side", attrs: { "aria-label": "The mission", "data-testid": "muster-mission" } }), view: null, hasSetOut: false, leaving: null, choices: [], press: () => undefined };
    const setting = this.styles.settingFor(warbandType);
    const showWith = (make: MusterViewMaker) => {
      if (this.shown !== shown || shown.leaving !== null) return;
      const view = make(setting, { room: shown.room, sheet: shown.side, press: (choice) => shown.press(choice) });
      shown.view = view;
      shown.stage.replaceChildren(view.element);
      view.show(shown.choices);
    };
    this.styles.chosen.muster().then(showWith).catch((error: unknown) => {
      console.warn("The band couldn't be shown in 3D while a team is picked", error);
      showWith(this.standIn);
    });
    return shown;
  }

  /** The roster exactly as the battle gets it, for a player who wants the numbers. */
  private numbersOf(model: MusterScreenModel): HTMLElement {
    const heading = "Stats and abilities";
    return this.numbers.render(heading, [el("span", {}, heading)], [el("div", { className: "muster-roster" }, rosterTable(model), appliedBox(model.applied), abilityCards(model.abilities))]);
  }
}

/** Lets go of the band's view, once. */
function leave(shown: Shown): void {
  shown.view?.dispose();
  shown.view = null;
}

/** What the mission costs with those chosen, against what it pays: the trade a player weighs in choosing who goes. */
function billOf(costs: MissionCostModel): HTMLElement {
  return el(
    "div",
    { className: "quest-bill", attrs: { "data-testid": "mission-costs" } },
    ...costs.lines.map((line) => el("div", { className: "spread small bill-part" }, el("span", {}, line.label), el("span", { className: "num" }, ...withGold(line.amount)))),
    el("div", { className: "spread" }, el("span", {}, costs.totalLabel), el("span", { className: "num", attrs: { "data-testid": "mission-cost" } }, ...withGold(costs.total))),
    el("div", { className: "spread bill-kept" }, el("span", {}, costs.keptLabel), el("span", { className: `num kept-${costs.keptTone}`, attrs: { "data-testid": "mission-kept" } }, ...withGold(costs.kept))),
  );
}

function appliedBox(applied: readonly string[]): HTMLElement | null {
  if (applied.length === 0) return null;
  return el("div", { className: "stack" }, el("h2", { className: "heading" }, "Applied from home"), ...applied.map((line) => el("p", { className: "small" }, line)));
}

function abilityCards(abilities: readonly AbilityCardModel[]): HTMLElement {
  return el(
    "div",
    { className: "abilities" },
    ...abilities.map((ability) =>
      el(
        "div",
        { className: "ability" },
        el("div", { className: "spread baseline" }, el("span", { className: "ability-name" }, ability.name), el("span", { className: "muted small" }, ability.source)),
        el("span", { className: "small" }, ...withGold(ability.rule)),
      )
    ),
  );
}

function rosterTable(model: MusterScreenModel): HTMLElement {
  return el(
    "table",
    { className: "ready num", attrs: { "data-testid": "battle-roster" } },
    el(
      "thead",
      {},
      el(
        "tr",
        {},
        el("th", { attrs: { scope: "col" } }, "Fighter"),
        ...model.statHeaders.map((header) => el("th", { className: "right", attrs: { scope: "col" } }, header)),
        el("th", { attrs: { scope: "col" } }, "Gear"),
      ),
    ),
    el("tbody", {}, ...model.rows.map(tableRow)),
  );
}

function tableRow(row: RosterTableRowModel): HTMLElement {
  return el(
    "tr",
    { attrs: { "data-fighter": row.fighterId } },
    el("th", { attrs: { scope: "row" } }, row.name),
    ...row.values.map((value) => el("td", { className: value.boosted ? "right green" : "right" }, value.text)),
    el(
      "td",
      {},
      el(
        "span",
        { className: "gear" },
        ...row.gear.map((item) => item.fromHome ? el("span", { className: "badge tone-green" }, `${item.name} · ${item.fromHome}`) : el("span", {}, item.name)),
      ),
    ),
  );
}
