import { el } from "../dom/elements";
import { figureSvg } from "../games/figure";
import { isSameTarget } from "./campScene";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding, SceneFighter } from "./campScene";
import { emptyPlot, standInBuilding } from "./standIns";

/** How tall a fighter stands in the band's row, in pixels. */
const FIGURE_HEIGHT = 84;

/**
 * The camp as cards: one card per building, its picture once built (painted for the warband, or a
 * stand-in until it is), its level and state; and the band in a row beneath. Every card, fighter and the
 * free place is a button, and picks what the camp shows on its card beside.
 */
export const cardsCampScene: CampSceneMaker = (setting, pick) => new CardsCampScene(setting, pick);

class CardsCampScene implements CampScene {
  readonly element: HTMLElement;
  private readonly setting: CampSetting;
  private readonly pick: (target: CampTarget) => void;
  private readonly buildings: HTMLElement;
  private readonly band: HTMLElement;

  constructor(setting: CampSetting, pick: (target: CampTarget) => void) {
    this.setting = setting;
    this.pick = pick;
    this.buildings = el("div", { className: "camp-card-grid", attrs: { role: "group", "aria-label": "Buildings" } });
    this.band = el("div", { className: "camp-band-row", attrs: { role: "group", "aria-label": "Band" } });
    const free = el("div", { className: "camp-cards-free" }, this.buildings, this.band);
    this.element = el("div", { className: "camp-scene cards", attrs: { "data-testid": "camp-scene", "data-scene": "cards" } }, free);
  }

  show(model: CampSceneModel): void {
    this.buildings.replaceChildren(...model.buildings.map((building) => this.building(building, model.selected)));
    this.band.replaceChildren(...model.band.map((fighter) => this.fighter(fighter, model.selected)), ...(model.freePlaces > 0 ? [this.hire(model.selected)] : []));
  }

  dispose(): void {
    this.element.remove();
  }

  private building(building: SceneBuilding, selected: CampTarget | null): HTMLElement {
    const target: CampTarget = { kind: "building", id: building.id };
    const built = building.level > 0;
    const painted = built ? this.setting.art.buildings.get(building.id) : undefined;
    const chosen = isSameTarget(target, selected);
    return el(
      "button",
      {
        className: `card building-tile status-${building.status}${chosen ? " selected" : ""}`,
        attrs: { type: "button", "data-plot": building.id, "data-focus": `plot:${building.id}`, "aria-label": building.name, "aria-pressed": String(chosen) },
        onClick: () => this.pick(target),
      },
      el("span", { className: "tile-picture" }, painted ? el("img", { attrs: { src: painted.url, alt: "", draggable: "false" } }) : built ? standInBuilding(building.level) : emptyPlot()),
      el("span", { className: "tile-name fell" }, building.name),
      el("span", { className: "tile-kind muted small" }, building.kindName),
      el(
        "span",
        { className: "pips", attrs: { "aria-label": building.levelLabel } },
        ...Array.from({ length: building.maxLevel }, (_, index) => el("span", { className: index < building.level ? "pip pip-on" : "pip" })),
      ),
      el("span", { className: "tile-state small" }, building.levelLabel),
    );
  }

  private fighter(fighter: SceneFighter, selected: CampTarget | null): HTMLElement {
    const target: CampTarget = { kind: "fighter", id: fighter.id };
    const chosen = isSameTarget(target, selected);
    return el(
      "button",
      {
        className: `camp-band-figure${fighter.recovering ? " recovering" : ""}${chosen ? " selected" : ""}`,
        attrs: { type: "button", "data-fighter": fighter.id, "data-focus": `fighter:${fighter.id}`, "aria-label": `${fighter.figure.name}, ${fighter.figure.role}`, "aria-pressed": String(chosen) },
        onClick: () => this.pick(target),
      },
      figureSvg(fighter.figure, FIGURE_HEIGHT),
    );
  }

  private hire(selected: CampTarget | null): HTMLElement {
    const target: CampTarget = { kind: "hire" };
    const chosen = isSameTarget(target, selected);
    return el(
      "button",
      {
        className: `camp-hire camp-band-hire${chosen ? " selected" : ""}`,
        attrs: { type: "button", "aria-label": "Hire a fighter", "data-focus": "hire", "aria-pressed": String(chosen) },
        onClick: () => this.pick(target),
      },
      el("span", { className: "hire-mark", attrs: { "aria-hidden": "true" } }, "+"),
    );
  }
}
