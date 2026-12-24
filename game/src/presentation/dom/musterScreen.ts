import type { AbilityCardModel, MissionCostModel, MusterChoiceModel, MusterScreenModel, RosterTableRowModel } from "../../application/view/viewModel";
import type { MissionBoardView } from "./board/missionBoardView";
import type { Emit } from "./elements";
import type { CampScreenParts } from "../camp/campScreen";
import type { CampSetting } from "../camp/campScene";
import { lineUpCard } from "../camp/lineUpCard";
import { actionButton, el } from "./elements";

/** What the band is drawn from in its line-up: the same looks and pictures as in the camp. */
export type LineUpParts = Pick<CampScreenParts, "looks" | "pictures">;

interface Card {
  /** What the card tells, so that one that tells the same is kept. */
  readonly key: string;
  readonly button: HTMLButtonElement;
}

/**
 * Picking a team: the whole band in a line-up to click on, and beside it the mission's notice with the bill,
 * which grows with everyone picked. The numbers behind it are folded away beneath, and stay open between
 * redraws once a player opens them.
 */
export class MusterScreen {
  private readonly quests: MissionBoardView;
  private readonly parts: LineUpParts;
  /** The cards on show, by fighter: kept between redraws, so that a click doesn't make every picture flicker. */
  private cards = new Map<string, Card>();
  private numbersOpen = false;

  constructor(quests: MissionBoardView, parts: LineUpParts) {
    this.quests = quests;
    this.parts = parts;
  }

  render(model: MusterScreenModel, emit: Emit): HTMLElement {
    const setting: CampSetting = { look: this.parts.looks.lookFor(model.warbandType), pictures: this.parts.pictures };
    this.cards = new Map(model.choices.map((choice) => [choice.fighterId, this.cardOf(choice, model.warbandType, setting, emit)]));
    return el(
      "main",
      { className: "screen muster", attrs: { "data-testid": "muster-screen" } },
      el(
        "section",
        { className: "lineup", attrs: { "aria-label": model.heading } },
        el("div", { className: "lineup-heading" }, el("h1", { className: "fell" }, model.heading), el("span", { className: "gold" }, model.countLabel), actionButton(model.toCamp, emit, "button button-small button-quiet to-camp")),
        el("div", { className: "line-up", attrs: { role: "group", "aria-label": "Band" } }, ...[...this.cards.values()].map(({ button }) => button)),
        this.numbers(model),
      ),
      el(
        "aside",
        { className: "muster-side", attrs: { "aria-label": "The mission" } },
        model.mission && el("div", { attrs: { "data-testid": "muster-mission" } }, this.quests.notice(model.mission)),
        el(
          "div",
          { className: "muster-bill" },
          costsBox(model.costs),
          actionButton(model.fightOnBoard, emit, "button button-primary button-wide"),
          el("div", { className: "muster-ways" }, actionButton(model.fight, emit, "button button-small"), actionButton(model.back, emit, "button button-small button-quiet")),
        ),
      ),
    );
  }

  /** A fighter head to toe: a click sends them or keeps them home, and the wounded can't be sent. */
  private cardOf(choice: MusterChoiceModel, warbandType: string, setting: CampSetting, emit: Emit): Card {
    const { fighterId, checked, enabled, note, wage, intent, ...lined } = choice;
    const key = JSON.stringify([warbandType, fighterId, note, wage, lined]);
    const kept = this.cards.get(fighterId);
    // A card that has left the page may have given up waiting for its picture, so it is made anew.
    const card = kept?.key === key && kept.button.isConnected ? kept : { key, button: lineUpCard(setting, { id: fighterId, ...lined }, () => emit(intent)) };
    if (card !== kept) card.button.append(el("span", { className: note ? "muster-stays" : "muster-wage" }, note ?? wage));
    card.button.classList.toggle("going", checked);
    card.button.setAttribute("aria-pressed", String(checked));
    card.button.disabled = !enabled;
    return card;
  }

  /** The roster exactly as the battle gets it, for a player who wants the numbers. */
  private numbers(model: MusterScreenModel): HTMLElement {
    const fold = el("details", { className: "muster-numbers" }, el("summary", {}, "Stats, gear and abilities"), rosterTable(model), appliedBox(model.applied), abilityCards(model.abilities));
    fold.open = this.numbersOpen;
    fold.addEventListener("toggle", () => {
      this.numbersOpen = fold.open;
    });
    return fold;
  }
}

/** What the mission costs with those chosen, against what it pays: the trade a player weighs in choosing who goes. */
function costsBox(costs: MissionCostModel): HTMLElement {
  return el(
    "div",
    { className: "mission-costs", attrs: { "data-testid": "mission-costs" } },
    ...costs.lines.map((line) => el("div", { className: "spread small muted cost-part" }, el("span", {}, line.label), el("span", { className: "num" }, line.amount))),
    el("div", { className: "spread" }, el("span", {}, costs.totalLabel), el("span", { className: "num ember", attrs: { "data-testid": "mission-cost" } }, costs.total)),
    el("div", { className: "spread cost-kept" }, el("span", {}, costs.keptLabel), el("span", { className: `num ${costs.keptTone}`, attrs: { "data-testid": "mission-kept" } }, costs.kept)),
  );
}

function appliedBox(applied: readonly string[]): HTMLElement | null {
  if (applied.length === 0) return null;
  return el("div", { className: "box" }, el("h2", { className: "fell" }, "Applied from home"), ...applied.map((line) => el("p", { className: "small" }, line)));
}

function abilityCards(abilities: readonly AbilityCardModel[]): HTMLElement {
  return el(
    "div",
    { className: "abilities" },
    ...abilities.map((ability) =>
      el(
        "div",
        { className: "box ability" },
        el("div", { className: "spread baseline" }, el("span", { className: "ability-name" }, ability.name), el("span", { className: "muted small" }, ability.source)),
        el("span", { className: "small" }, ability.rule),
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
