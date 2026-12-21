import { el } from "../dom/elements";
import { figureSvg } from "../games/figure";
import type { PaintedPiece } from "./campArt";
import { FIGURE_HEIGHT, PLOT_DEPTH } from "./campPlan";
import type { CampPlot, CampSpot, ScenePoint } from "./campPlan";
import { isSameTarget } from "./campScene";
import { plotRing, standInBuilding, standInFire } from "./standIns";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding, SceneFighter } from "./campScene";

/**
 * How a thing stands on its plot: as wide as this share of the plot, and its foot this far in front of
 * the plot's middle, as a share of the way to its front edge. A painted building stands on its base's
 * middle, a little wider than the plot; a stand-in house is smaller; an empty plot is its ring.
 */
const SEATS = {
  painted: { width: 1.2, forward: 0.3 },
  standIn: { width: 0.8, forward: 0.4 },
  empty: { width: 1, forward: 0 },
} as const;
/** A figure's height in the picture's units, as `viewBox` height over width of figureSvg's figures. */
const FIGURE_ASPECT = 40 / 90;
const PERCENT = 100;
/** Layers above every building and fighter: the fire's glow sits among them by its depth. */
const DEPTH_LAYERS = 1000;

/**
 * The camp as one painted picture: the bare ground painted for the warband, and on it the campfire,
 * each building once built and the camp's clutter, each painted and cut out on its own and stood where
 * the camp's plan puts it, and the band as small figures round the fire. Clutter is scattered over its
 * spots in turn, every other round mirrored. What isn't painted yet is drawn as a plain stand-in (no
 * clutter at all), so the camp works before its art is made. Every building, fighter and the free place
 * is a button.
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
      el("div", { className: "camp-scenery", attrs: { "aria-hidden": "true" } }, this.fire(), ...this.clutter()),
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
    const painted = built ? this.setting.art.buildings.get(building.id) : undefined;
    const seat = painted ? SEATS.painted : built ? SEATS.standIn : SEATS.empty;
    const halfDepth = (plot.width * PLOT_DEPTH * this.setting.plan.aspect) / 2;
    const foot = { x: plot.x, y: plot.y + halfDepth * seat.forward };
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
          style: `${placeStyle(foot)} width: ${plot.width * seat.width * PERCENT}%; z-index: ${depthOf(foot.y)}; ${painted ? footStyle(painted) : ""}`,
        },
        onClick: () => this.pick(target),
      },
      built ? (painted ? pictureOf(painted, "building-picture") : standInBuilding(building.level)) : plotRing(),
      el("span", { className: "plate" }, building.name),
    );
  }

  /** The campfire, painted, or a plain stand-in. */
  private fire(): HTMLElement {
    const { fire } = this.setting.plan;
    const painted = this.setting.art.fire;
    return el("div", { className: "camp-fire", attrs: { "data-scenery": "fire", style: spotStyle(fire, painted, false) } }, painted ? pictureOf(painted) : standInFire());
  }

  /** The camp's clutter, scattered over its spots in turn, every other round mirrored so a thing seen twice differs. */
  private clutter(): readonly HTMLElement[] {
    const { clutter } = this.setting.art;
    if (clutter.length === 0) return [];
    return this.setting.plan.clutterSpots.flatMap((spot, index) => {
      const painted = clutter[index % clutter.length];
      if (!painted) return [];
      const mirrored = Math.floor(index / clutter.length) % 2 === 1;
      return [el("div", { className: `camp-clutter${mirrored ? " mirrored" : ""}`, attrs: { "data-scenery": "clutter", style: spotStyle(spot, painted, mirrored) } }, pictureOf(painted))];
    });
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

/** Where the picture's foot is, so the piece stands on its spot there; a mirrored picture's foot is mirrored too. */
function footStyle(painted: PaintedPiece, mirrored = false): string {
  const footX = mirrored ? 1 - painted.footX : painted.footX;
  return `--foot-x: ${footX * PERCENT}%; --foot-y: ${painted.footY * PERCENT}%; aspect-ratio: ${painted.width} / ${painted.height};`;
}

/** A piece of scenery standing with its foot on its spot, as wide as the spot, drawn over what lies behind it. */
function spotStyle(spot: CampSpot, painted: PaintedPiece | null, mirrored: boolean): string {
  return `${placeStyle(spot)} width: ${spot.width * PERCENT}%; z-index: ${depthOf(spot.y)}; ${painted ? footStyle(painted, mirrored) : ""}`;
}

function pictureOf(painted: PaintedPiece, className = "piece-picture"): HTMLElement {
  return el("img", { className, attrs: { src: painted.url, alt: "", draggable: "false" } });
}

/** Things lower on the picture are nearer, so drawn over those above them. */
function depthOf(y: number): number {
  return Math.round(y * DEPTH_LAYERS);
}
