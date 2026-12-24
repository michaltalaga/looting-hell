import { el } from "../dom/elements";
import { keepAllInSight } from "./allInSight";
import type { AllInSight } from "./allInSight";
import { isSameTarget } from "./campScene";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding } from "./campScene";
import { pictureSlot } from "./picture";

/** The narrowest a building's tile may get so that all of them are seen at once, in pixels. */
const LEAST_TILE_WIDTH = 140;

/** The camp's buildings side by side, one card each: its picture as it stands, its level and state. */
export const buildingsScene: CampSceneMaker = (setting, pick) => new BuildingsScene(setting, pick);

class BuildingsScene implements CampScene {
  readonly element: HTMLElement;
  private readonly setting: CampSetting;
  private readonly pick: (target: CampTarget) => void;
  private readonly grid: HTMLElement;
  private readonly sight: AllInSight;

  constructor(setting: CampSetting, pick: (target: CampTarget) => void) {
    this.setting = setting;
    this.pick = pick;
    this.grid = el("div", { className: "building-grid", attrs: { role: "group", "aria-label": "Buildings" } });
    const room = el("div", { className: "sheet-free" }, this.grid);
    this.element = el("div", { className: "camp-scene sheet", attrs: { "data-testid": "camp-scene", "data-scene": "buildings" } }, room);
    this.sight = keepAllInSight(room, this.grid, LEAST_TILE_WIDTH);
  }

  show(model: CampSceneModel): void {
    this.grid.replaceChildren(...model.buildings.map((building) => this.tile(building, model.selected)));
    this.sight.fit();
  }

  setShown(): void {
    // Nothing moves here, so there is nothing to rest.
  }

  opensOn({ buildings: [first], selected }: CampSceneModel): CampTarget | null {
    if (selected?.kind === "building" || !first) return selected;
    return { kind: "building", id: first.id };
  }

  dispose(): void {
    this.sight.dispose();
    this.element.remove();
  }

  private tile(building: SceneBuilding, selected: CampTarget | null): HTMLElement {
    const target: CampTarget = { kind: "building", id: building.id };
    const chosen = isSameTarget(target, selected);
    const { look, pictures } = this.setting;
    return el(
      "button",
      {
        className: `card building-tile status-${building.status}${chosen ? " selected" : ""}`,
        attrs: { type: "button", "data-plot": building.id, "data-focus": `plot:${building.id}`, "aria-label": building.name, "aria-pressed": String(chosen) },
        onClick: () => this.pick(target),
      },
      pictureSlot("tile-picture", (wanted) => pictures.building(look, building, wanted), () => el("span", { className: "tile-blank fell", attrs: { "aria-hidden": "true" } }, building.name.slice(0, 1))),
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
}
