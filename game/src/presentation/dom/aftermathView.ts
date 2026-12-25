import type { AftermathScreenModel, FallenModel, VeteranModel } from "../../application/view/viewModel";
import { scarred } from "../afterBattle/scarred";
import type { CampSetting } from "../camp/campScene";
import { pictureSlot } from "../camp/picture";
import type { Likeness } from "../camp/road/campLook";
import { figureSvg } from "../games/figure";
import type { Emit } from "./elements";
import { ARROW_ICON, actionButton, el, icon } from "./elements";
import "./aftermath.css";

/** How tall the painted figures stand in for pictures, in pixels: of those who fell, and of those who stood. */
const FALLEN_FIGURE_HEIGHT = 108;
const STANDING_FIGURE_HEIGHT = 60;
const CROWN_ICON = ["M4 18h16", "M4 15L3 7l5 4 4-6 4 6 5-4-1 8z"];

/** What a mission brought, once the player knows every fate (`AfterBattleScreen`); the band's figures are drawn as their camp draws them. */
export function aftermathView(model: AftermathScreenModel, emit: Emit, setting: CampSetting): HTMLElement {
  return el(
    "div",
    { className: "screen aftermath", attrs: { "data-testid": "aftermath-screen" } },
    reportPanel(model),
    fatesPanel(model, setting),
    lootPanel(model, emit),
  );
}

function reportPanel(model: AftermathScreenModel): HTMLElement {
  return el(
    "aside",
    { className: "panel side", attrs: { "aria-label": "Battle report" } },
    el("span", { className: "eyebrow" }, model.mission ?? "Battle report"),
    el("h1", { className: `fell outcome outcome-${model.outcome}` }, model.title),
    el("p", { className: "lede" }, model.summary),
    model.battlefield && el("p", { className: "muted" }, model.battlefield),
    model.abilities.length > 0 &&
      el(
        "div",
        { className: "stack" },
        el("h2", { className: "fell" }, "Abilities that took effect"),
        ...model.abilities.map((ability) => el("div", { className: "spread" }, el("span", { className: "name" }, ability.name), el("span", { className: "muted small" }, ability.when))),
      ),
    model.underdog &&
      el(
        "div",
        { className: "box box-gold", attrs: { "data-testid": "underdog" } },
        el(
          "div",
          { className: "spread baseline" },
          el("h2", { className: "fell gold" }, "Underdog bonus"),
          el("span", { className: "gold" }, model.underdog.amount),
        ),
        el("p", { className: "small" }, model.underdog.text),
      ),
  );
}

/** What became of everyone who went: those who fell on cards of their own, then those who stood to the end. */
function fatesPanel(model: AftermathScreenModel, setting: CampSetting): HTMLElement {
  return el(
    "main",
    { className: "panel main fates", attrs: { "data-testid": "fates" } },
    el("h2", { className: "fell big" }, model.fellLabel),
    model.succession && successionBanner(model.succession),
    model.fallen.length > 0 && el("div", { className: "fallen" }, ...model.fallen.map((fighter) => fallenCard(fighter, setting))),
    model.standing.length > 0 && el("h3", { className: "fell" }, "Stood to the end"),
    model.standing.length > 0 && el("div", { className: "standing" }, ...model.standing.map((fighter) => standingTile(fighter, setting))),
  );
}

export function successionBanner(succession: NonNullable<AftermathScreenModel["succession"]>): HTMLElement {
  return el(
    "div",
    { className: "succession", attrs: { "data-testid": "succession" } },
    icon(CROWN_ICON, 34),
    el("div", { className: "stack" }, el("span", { className: "fell succession-title" }, succession.title), el("span", { className: "muted" }, succession.text)),
  );
}

/** One who fell, their fate stamped over them. */
function fallenCard(fighter: FallenModel, setting: CampSetting): HTMLElement {
  const down = fighter.fate === "dead" || fighter.fate === "wounded";
  return el(
    "article",
    { className: `card fate-card fate-${fighter.fate}`, attrs: { "data-fighter": fighter.fighterId, "data-fate": fighter.fate, "aria-label": `${fighter.name}: ${fighter.verdict}` } },
    pictureOf(fighter, scarred(fighter), down, "fate-figure", FALLEN_FIGURE_HEIGHT, setting),
    el(
      "div",
      { className: "fate-text" },
      el("h3", { className: "fell" }, fighter.name),
      el("span", { className: "muted small" }, fighter.figure.role),
      el("strong", { className: "fate-stamp" }, fighter.verdict),
      el("span", { className: "fate-consequence" }, fighter.consequence),
      ...gains(fighter),
    ),
  );
}

function standingTile(fighter: VeteranModel, setting: CampSetting): HTMLElement {
  return el(
    "article",
    { className: "standing-tile", attrs: { "data-fighter": fighter.fighterId, "aria-label": fighter.name } },
    pictureOf(fighter, fighter, false, "standing-figure", STANDING_FIGURE_HEIGHT, setting),
    el("div", { className: "stack" }, el("span", { className: "name" }, fighter.name), ...gains(fighter)),
  );
}

/** The fighter head to toe, on their feet or down; a painted figure stands in where no picture can be taken. */
function pictureOf(fighter: VeteranModel, likeness: Likeness, down: boolean, className: string, standInHeight: number, { look, pictures }: CampSetting): HTMLElement {
  return pictureSlot(className, (room) => pictures.fighter(look, likeness, down, room), () => figureSvg(fighter.figure, standInHeight));
}

function gains(fighter: VeteranModel): HTMLElement[] {
  return fighter.gains.map((gain) => el("span", { className: "muted small" }, gain));
}

function lootPanel(model: AftermathScreenModel, emit: Emit): HTMLElement {
  const back = actionButton(model.continue, emit, "button button-primary button-wide");
  back.append(icon(ARROW_ICON, 18));
  return el(
    "aside",
    { className: "panel side", attrs: { "aria-label": "Loot" } },
    el("h2", { className: "fell" }, "Loot carried off"),
    model.loot.length === 0 ? el("p", { className: "muted" }, "Nothing was carried off.") : null,
    ...model.loot.map((line) =>
      el(
        "div",
        { className: "box spread" },
        el("div", { className: "stack" }, el("span", { className: "name" }, line.name), el("span", { className: "muted small" }, line.detail)),
        el("span", { className: "gold" }, line.amount),
      )
    ),
    el(
      "div",
      { className: "spread total" },
      el("span", {}, model.totalLabel),
      el("span", { className: "gold", attrs: { "data-testid": "aftermath-total" } }, model.total),
    ),
    el("p", { className: "muted" }, model.upkeepNote),
    el("div", { className: "side-actions" }, actionButton(model.statistics, emit, "button button-quiet button-wide"), back),
  );
}
