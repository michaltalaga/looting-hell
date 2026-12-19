import { el } from "../dom/elements";
import { figureSvg } from "../games/figure";
import type { PaintedBuilding } from "./campArt";
import { FIGURE_HEIGHT, PLOT_DEPTH } from "./campPlan";
import type { CampPlot, ScenePoint } from "./campPlan";
import { isSameTarget } from "./campScene";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding, SceneFighter } from "./campScene";

/** A painted building is drawn this much wider than its plot, which is its foot's width; a stand-in fits its plot. */
const BUILDING_OVER_PLOT = 1.25;
const STAND_IN_OVER_PLOT = 0.8;
/** The foot of a building stands this far into its plot from the middle, towards the viewer, as a share of the plot's depth. */
const FOOT_FORWARD = 0.2;
/** A stand-in building, for one not painted yet, as tall as this share of its width. */
const STAND_IN_HEIGHT = 0.9;
/** A figure's height in the picture's units, as `viewBox` height over width of figureSvg's figures. */
const FIGURE_ASPECT = 40 / 90;
const PERCENT = 100;
/** Layers above every building and fighter: the fire's glow sits among them by its depth. */
const DEPTH_LAYERS = 1000;

/**
 * The camp as one painted picture: the ground painted for the warband, each building painted and cut
 * out standing on its plot once built, and the band as small painted figures round the fire. What isn't
 * painted yet is drawn as a plain stand-in, so the camp works before its art is made. Every building,
 * fighter and the free place is a button.
 */
export const paintedCampScene: CampSceneMaker = (setting, pick) => new PaintedCampScene(setting, pick);

class PaintedCampScene implements CampScene {
  readonly element: HTMLElement;
  private readonly setting: CampSetting;
  private readonly pick: (target: CampTarget) => void;
  private readonly layer: HTMLElement;

  constructor(setting: CampSetting, pick: (target: CampTarget) => void) {
    this.setting = setting;
    this.pick = pick;
    const { art, plan } = setting;
    this.layer = el("div", { className: "camp-things" });
    this.element = el(
      "div",
      { className: `camp-scene painted${art.ground ? "" : " unpainted"}`, attrs: { "data-testid": "camp-scene", "data-scene": "painted", style: `--scene-aspect: ${plan.aspect}` } },
      art.ground ? el("img", { className: "camp-ground", attrs: { src: art.ground.url, alt: "", draggable: "false" } }) : el("div", { className: "camp-ground plain", attrs: { style: `--horizon: ${plan.horizon * PERCENT}%` } }),
      el("div", { className: "camp-fire", attrs: { "aria-hidden": "true", style: `${placeStyle(plan.fire)} z-index: ${depthOf(plan.fire.y)}` } }, el("span", { className: "flame" }), el("span", { className: "flame flame-inner" })),
      this.layer,
    );
  }

  show(model: CampSceneModel): void {
    const { plan, bandPlaces } = this.setting;
    const places = bandPlaces(model.band.length + Math.min(model.freePlaces, 1));
    const things = [
      ...plan.plots.map((plot) => {
        const building = model.buildings.find((candidate) => candidate.id === plot.id);
        return building ? this.building(plot, building, model.selected) : null;
      }),
      ...model.band.map((fighter, index) => this.fighter(fighter, places[index], model.selected)),
      model.freePlaces > 0 ? this.hire(places[model.band.length], model.selected) : null,
    ];
    this.layer.replaceChildren(...things.filter((thing): thing is HTMLElement => thing !== null));
  }

  dispose(): void {
    this.element.remove();
  }

  private building(plot: CampPlot, building: SceneBuilding, selected: CampTarget | null): HTMLElement {
    const target: CampTarget = { kind: "building", id: building.id };
    const built = building.level > 0;
    const painted = this.setting.art.buildings.get(building.id);
    const foot = { x: plot.x, y: plot.y + plot.width * PLOT_DEPTH * this.setting.plan.aspect * FOOT_FORWARD };
    return el(
      "button",
      {
        className: `camp-building ${built ? "built" : "unbuilt"} status-${building.status}${isSameTarget(target, selected) ? " selected" : ""}`,
        attrs: {
          type: "button",
          "data-plot": building.id,
          "data-focus": `plot:${building.id}`,
          "aria-label": building.name,
          "aria-pressed": String(isSameTarget(target, selected)),
          style: `${placeStyle(foot)} width: ${plot.width * (painted && built ? BUILDING_OVER_PLOT : STAND_IN_OVER_PLOT) * PERCENT}%; z-index: ${depthOf(foot.y)}; ${painted && built ? footStyle(painted) : ""}`,
        },
        onClick: () => this.pick(target),
      },
      built ? (painted ? el("img", { className: "building-picture", attrs: { src: painted.url, alt: "", draggable: "false" } }) : standInBuilding(building.level)) : emptyPlot(),
      el("span", { className: "plate" }, building.name),
    );
  }

  private fighter(fighter: SceneFighter, place: ScenePoint | undefined, selected: CampTarget | null): HTMLElement | null {
    if (!place) return null;
    const target: CampTarget = { kind: "fighter", id: fighter.id };
    return el(
      "button",
      {
        className: `camp-fighter${fighter.recovering ? " recovering" : ""}${isSameTarget(target, selected) ? " selected" : ""}`,
        attrs: { type: "button", "data-fighter": fighter.id, "data-focus": `fighter:${fighter.id}`, "aria-label": `${fighter.figure.name}, ${fighter.figure.role}`, "aria-pressed": String(isSameTarget(target, selected)), style: this.figureStyle(place) },
        onClick: () => this.pick(target),
      },
      figureSvg(fighter.figure, PERCENT),
    );
  }

  private hire(place: ScenePoint | undefined, selected: CampTarget | null): HTMLElement | null {
    if (!place) return null;
    const target: CampTarget = { kind: "hire" };
    return el(
      "button",
      {
        className: `camp-hire${isSameTarget(target, selected) ? " selected" : ""}`,
        attrs: { type: "button", "aria-label": "Hire a fighter", "data-focus": "hire", "aria-pressed": String(isSameTarget(target, selected)), style: this.figureStyle(place) },
        onClick: () => this.pick(target),
      },
      el("span", { className: "hire-mark", attrs: { "aria-hidden": "true" } }, "+"),
    );
  }

  private figureStyle(place: ScenePoint): string {
    const { plan } = this.setting;
    const height = FIGURE_HEIGHT * PERCENT;
    const width = (FIGURE_HEIGHT * FIGURE_ASPECT * PERCENT) / plan.aspect;
    return `${placeStyle(place)} width: ${width}%; height: ${height}%; z-index: ${depthOf(place.y)};`;
  }
}

function placeStyle(point: ScenePoint): string {
  return `left: ${point.x * PERCENT}%; top: ${point.y * PERCENT}%;`;
}

/** Where the picture's foot is, so the building stands on its plot there. */
function footStyle(painted: PaintedBuilding): string {
  return `--foot-x: ${painted.footX * PERCENT}%; --foot-y: ${painted.footY * PERCENT}%; aspect-ratio: ${painted.width} / ${painted.height};`;
}

/** Things lower on the picture are nearer, so drawn over those above them. */
function depthOf(y: number): number {
  return Math.round(y * DEPTH_LAYERS);
}

/** A plain house in the camp's own colours, for a building not painted yet, with a banner per level. */
function standInBuilding(level: number): SVGSVGElement {
  const height = Math.round(PERCENT * STAND_IN_HEIGHT);
  const banners = Array.from({ length: level }, (_, index) => `<path d="M${30 + index * 14} 14 v14 l5 -3 l5 3 v-14 z" class="banner" />`).join("");
  return svgOf(
    `0 0 ${PERCENT} ${height}`,
    `<path class="wall" d="M12 ${height - 4} V44 H88 V${height - 4} Z" /><path class="roof" d="M4 48 L50 10 L96 48 Z" /><path class="door" d="M42 ${height - 4} V62 Q50 54 58 62 V${height - 4} Z" />${banners}`,
  );
}

/** An empty plot: bare ground pegged out, waiting for its building. */
function emptyPlot(): SVGSVGElement {
  return svgOf(
    "0 0 100 40",
    `<ellipse class="plot" cx="50" cy="26" rx="46" ry="12" /><path class="peg" d="M8 26 v-10 M92 26 v-10 M50 14 v-10 M50 38 v-8" /><path class="hammer" d="M44 14 l12 -8 M50 10 l6 8" />`,
  );
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svgOf(viewBox: string, inner: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "stand-in");
  svg.innerHTML = inner;
  return svg;
}
