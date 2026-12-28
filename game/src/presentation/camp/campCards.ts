import type { CampScreenModel, ImprovementCardModel, RosterRowModel, TearDownModel } from "../../application/view/viewModel";
import { adminTools, forAdmin } from "../dom/adminTools";
import type { Emit } from "../dom/elements";
import { actionButton, bareActionButton, el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { levelPips } from "../dom/levelPips";
import { scrap } from "../dom/scrap";
import { setTip } from "../dom/tooltip/tip";
import type { FoldParts } from "./adminFold";
import type { CampSetting, CampTarget, Prompter } from "./campScene";
import { fighterCard } from "./fighterCard";
import type { Hiring } from "./hiring";
import { personStage } from "./personStage";
import type { CardMaker } from "./pictures/cardsAhead";
import type { PromptFold } from "./promptFold";
import { relicSheet } from "./relicSheet";
import type { Sheets } from "./relicSheet";
import { villagersOf } from "./road/arrangeVillagers";
import type { CampLook, Villager } from "./road/campLook";
import type { SmallTalk } from "./smallTalk";
import type { StatusFold } from "./statusFold";
import type { FighterTypeEditor } from "./typeEditor";

/** What the cards are made with, and remember from one drawing to the next. */
export interface CardParts {
  /** What a relic's story is written on. */
  readonly sheets: Sheets;
  readonly smallTalk: SmallTalk;
  readonly hiring: Hiring;
  /** What an admin finds on a fighter's card besides. */
  readonly statuses: StatusFold;
  readonly editor?: FighterTypeEditor | undefined;
  /** The same on a villager's, and what it asks them through, where that is offered. */
  readonly prompts: PromptFold;
  readonly prompter?: Prompter | undefined;
}

/** The card of what the player picked in the camp, a fighter alive or dead and a villager among it, or null when it has none or is gone. */
export function campCard(target: CampTarget, model: CampScreenModel, emit: Emit, setting: CampSetting, { sheets, smallTalk, hiring, statuses, editor, prompts, prompter }: CardParts): HTMLElement | null {
  switch (target.kind) {
    case "building": {
      const card = model.improvements.find((improvement) => improvement.improvementId === target.id);
      return card ? buildingCard(card, emit) : null;
    }
    case "relic": {
      const relic = model.improvements.find(({ improvementId }) => improvementId === target.building)?.relics.find(({ lootId }) => lootId === target.id);
      return relic ? relicSheet(relic, sheets, setting) : null;
    }
    case "fighter": {
      const row = [...model.roster, ...model.dead].find((fighter) => fighter.fighterId === target.id);
      return row ? bandCard(row, emit, setting, statuses, editor && (() => editor.open(model.warbandType, row))) : null;
    }
    case "villager": {
      const villager = setting.look.villager(target.id);
      return villager && villagerCard(villager, setting, smallTalk, prompter ? prompts.render(villager.id, prompter) : null);
    }
    case "hire":
      return hiring.render(model, setting, emit);
    case "missions":
    case "hell":
      return null;
  }
}

/** Every card with pictures on it that the player may open in the camp as it is now, whoever is there to hire first. An admin's tools take no room on them, so they are left out. */
export function picturedCards(model: CampScreenModel, look: CampLook, { sheets, smallTalk, hiring }: Pick<CardParts, "sheets" | "smallTalk" | "hiring">): readonly CardMaker[] {
  const { hires, roster, dead, improvements } = model;
  const standing = improvements.filter(({ level }) => level > 0).map(({ improvementId }) => improvementId);
  const villagers = villagersOf(look, standing).flatMap((id) => look.villager(id) ?? []);
  return [
    ...(hires.length > 0 ? [(setting: CampSetting) => hiring.all(model, setting)] : []),
    ...roster.map((row) => (setting: CampSetting) => fighterCard(row, setting, { actions: actionsOf(row, NOTHING) })),
    ...hires.map((hire) => (setting: CampSetting) => hiring.oneOf(hire, setting, NOTHING)),
    ...villagers.map((villager) => (setting: CampSetting) => villagerCard(villager, setting, smallTalk, null)),
    ...improvements.flatMap(({ relics }) => relics).map((relic) => (setting: CampSetting) => relicSheet(relic, sheets, setting)),
    ...dead.map((row) => (setting: CampSetting) => fighterCard(row, setting, { actions: actionsOf(row, NOTHING) })),
  ];
}

/** What comes of a click on a card that nobody sees. */
const NOTHING: Emit = () => undefined;

function buildingCard(card: ImprovementCardModel, emit: Emit): HTMLElement {
  return el(
    "article",
    { className: `card camp-card building-card status-${card.status}`, attrs: { "data-improvement": card.improvementId, "aria-label": card.name } },
    adminRow(...card.tools.map((tool) => bareActionButton(tool, emit))),
    el("div", { className: "card-top" }, el("h3", { className: "heading" }, card.name), el("span", { className: "muted" }, card.kindName)),
    levelPips(card.level, card.maxLevel, { "aria-label": card.levelLabel }, el("span", { className: "muted small" }, card.levelLabel)),
    el("p", { className: "summary" }, ...withGold(card.summary)),
    card.next && el("p", { className: card.status === "locked" || card.status === "dormant" ? "next warn" : "next" }, ...withGold(card.next)),
    el("p", { className: "muted small" }, ...withGold(card.upkeepLabel)),
    (card.tearDown ?? card.action) && el("div", { className: "card-foot" }, card.action && actionButton(card.action, emit, "make"), card.tearDown && tearDownButton(card.tearDown, emit)),
  );
}

/** Pulls the building down at a click; pointed at, it says what else goes with it. */
function tearDownButton({ action, warning }: TearDownModel, emit: Emit): HTMLButtonElement {
  const button = actionButton(action, emit, "destroy");
  if (warning) setTip(button, warning);
  return button;
}

/** What an admin may do to what a card is about; null with nothing to do. */
function adminRow(...buttons: readonly HTMLButtonElement[]): HTMLElement | null {
  return buttons.length === 0 ? null : adminTools("card-admin", ...buttons.map(forAdmin));
}

/** The card of one of the band, alive or dead. `edit` opens their type in the content editor, where there is one beside the game. */
function bandCard(row: RosterRowModel, emit: Emit, setting: CampSetting, statuses: StatusFold, edit?: () => void): HTMLElement {
  const editType = edit && el("button", { attrs: { type: "button", "aria-label": `Edit ${row.figure.role}` }, onClick: edit }, "Edit");
  const status = statuses.render(row, emit);
  const admin = [adminRow(...(status ? [status.toggle] : []), ...(editType ? [editType] : [])), status?.panel];
  return fighterCard(row, setting, { admin, actions: actionsOf(row, emit) });
}

const actionsOf = ({ action }: RosterRowModel, emit: Emit): readonly HTMLButtonElement[] => (action ? [actionButton(action, emit, "make")] : []);

function villagerCard(villager: Villager, setting: CampSetting, smallTalk: SmallTalk, prompt: FoldParts | null): HTMLElement {
  const { id, name, trade, work } = villager;
  return el(
    "article",
    { className: "card camp-card on-board fighter-card", attrs: { "data-villager-card": id, "aria-label": name } },
    prompt && adminRow(prompt.toggle),
    prompt?.panel ?? null,
    personStage({ name, detail: [`${trade} · ${work}`], numbers: [], likeness: { villagerId: id }, wounded: false, standIn: () => el("span", {}) }, setting),
    scrap("div", {}, ...smallTalk.render(villager)),
  );
}
