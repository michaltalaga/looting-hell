import type { Emit } from "../../application/view/intent";
import type { CampScreenModel, ImprovementCardModel, RosterRowModel, TearDownModel } from "../../application/view/viewModel";
import { adminTools, forAdmin } from "../ui/parts/adminTools";
import { levelPips } from "../ui/parts/levelPips";
import type { PieceOf } from "../ui/piece";
import { actionButton, box, card, heading, line, paragraph, pressable, scrap } from "../ui/pieces";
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

/** What the cards are made with, and remember from one time to the next. */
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
export function campCard(target: CampTarget, model: CampScreenModel, emit: Emit, setting: CampSetting, { sheets, smallTalk, hiring, statuses, editor, prompts, prompter }: CardParts): PieceOf<"part"> | null {
  switch (target.kind) {
    case "building": {
      const building = model.improvements.find((improvement) => improvement.improvementId === target.id);
      return building ? buildingCard(building, emit) : null;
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
      return villager && villagerCard(villager, setting, smallTalk, prompter ? prompts.parts(villager.id, prompter) : null);
    }
    case "hire":
      return hiring.card(model, setting, emit);
    case "missions":
    case "hell":
      return null;
  }
}

/** Every card with pictures on it that the player may open in the camp as it is now, whoever is there to hire first. An admin's tools take no room on them, so they are left out. */
export function picturedCards(model: CampScreenModel, look: CampLook, { sheets, smallTalk, hiring }: Pick<CardParts, "sheets" | "smallTalk" | "hiring">): readonly CardMaker[] {
  const { hires, roster, dead, improvements, drolleries } = model;
  const standing = improvements.filter(({ level }) => level > 0).map(({ improvementId }) => improvementId);
  const villagers = villagersOf(look, standing, drolleries).flatMap((id) => look.villager(id) ?? []);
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

function buildingCard(building: ImprovementCardModel, emit: Emit): PieceOf<"part"> {
  const { improvementId, name, kindName, status, level, maxLevel, levelLabel, summary, next, upkeepLabel, tools, tearDown, action } = building;
  return card(
    { name: `card camp-card building-card status-${status}`, key: `building ${improvementId}`, label: name, marks: { improvement: improvementId } },
    adminRow(...tools.map((tool) => actionButton(tool, emit, null))),
    box({ name: "card-top" }, heading({ name: "heading" }, name), line({ name: "muted" }, kindName)),
    levelPips(level, maxLevel, { label: levelLabel }, line({ name: "muted small" }, levelLabel)),
    paragraph({ name: "summary" }, summary),
    next && paragraph({ name: status === "locked" || status === "dormant" ? "next warn" : "next" }, next),
    paragraph({ name: "muted small" }, upkeepLabel),
    (tearDown ?? action) && box({ name: "card-foot" }, action && actionButton(action, emit, "make"), tearDown && tearDownButton(tearDown, emit)),
  );
}

/** Pulls the building down at a click; pointed at, it says what else goes with it. */
const tearDownButton = ({ action, warning }: TearDownModel, emit: Emit): PieceOf<"button"> => actionButton(action, emit, "destroy", warning ? { tip: warning } : {});

/** What an admin may do to what a card is about; null with nothing to do. */
const adminRow = (...buttons: readonly PieceOf<"button">[]): PieceOf<"part"> | null => (buttons.length === 0 ? null : adminTools("card-admin", ...buttons.map(forAdmin)));

/** The card of one of the band, alive or dead. `edit` opens their type in the content editor, where there is one beside the game. */
function bandCard(row: RosterRowModel, emit: Emit, setting: CampSetting, statuses: StatusFold, edit?: () => void): PieceOf<"part"> {
  const editType = edit && pressable({ key: "edit", label: `Edit ${row.figure.role}`, press: edit }, "Edit");
  const status = statuses.parts(row, emit);
  const admin = [adminRow(...(status ? [status.toggle] : []), ...(editType ? [editType] : [])), status?.panel];
  return fighterCard(row, setting, { admin, actions: actionsOf(row, emit) });
}

const actionsOf = ({ action }: RosterRowModel, emit: Emit): readonly PieceOf<"button">[] => (action ? [actionButton(action, emit, "make")] : []);

function villagerCard(villager: Villager, setting: CampSetting, smallTalk: SmallTalk, prompt: FoldParts | null): PieceOf<"part"> {
  const { id, name, trade, work } = villager;
  return card(
    { name: "card camp-card on-board fighter-card", key: `villager ${id}`, label: name, marks: { "villager-card": id } },
    prompt && adminRow(prompt.toggle),
    prompt?.panel,
    personStage({ name, detail: [`${trade} · ${work}`], numbers: [], likeness: { villagerId: id }, wounded: false }, setting),
    scrap({}, ...smallTalk.pieces(villager)),
  );
}
