import type { CampScreenModel } from "../../application/view/viewModel";
import type { Emit } from "../dom/elements";
import { ARROW_ICON, COIN_ICON, actionButton, el, icon } from "../dom/elements";
import { campCard } from "./campCards";
import type { CampArts } from "./campArt";
import type { CampPlanner } from "./campPlan";
import { isSameTarget } from "./campScene";
import "./camp.css";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget } from "./campScene";

/** A way of drawing the camp the player may switch to, such as painted or 3D; loaded only when chosen. */
export interface CampSceneKind {
  readonly id: string;
  readonly name: string;
  load(): Promise<CampSceneMaker>;
}

/** What the camp screen is drawn with: the kinds of scene to switch between, the warbands' camp art and how a camp is laid out. */
export interface CampScreenParts {
  readonly kinds: readonly CampSceneKind[];
  /** The kind shown first, by id. */
  readonly chosen: string;
  /** Keeps the player's choice of kind for next time. */
  readonly remember: (kindId: string) => void;
  readonly arts: CampArts;
  readonly planner: CampPlanner;
}

/**
 * The camp between fights: the camp as a scene the player clicks in, with what they pick shown on a
 * card beside it, the coffer, and the way on to the muster. The scene is kept between redraws and
 * only told what changed; it is made again when the player switches its kind or the warband changes.
 */
export class CampScreen {
  readonly element: HTMLElement;
  private readonly parts: CampScreenParts;
  private readonly stage: HTMLElement;
  private readonly hud: HTMLElement;
  private model: CampScreenModel | null = null;
  private emit: Emit = () => undefined;
  private selected: CampTarget | null = null;
  private kind: string;
  private scene: CampScene | null = null;
  /** The warband and kind the scene is made or being made for, so a late one is dropped. */
  private sceneKey: string | null = null;

  constructor(parts: CampScreenParts) {
    this.parts = parts;
    this.kind = parts.kinds.some((kind) => kind.id === parts.chosen) ? parts.chosen : (parts.kinds[0]?.id ?? "");
    this.stage = el("div", { className: "camp-stage" });
    this.hud = el("div", { className: "camp-hud" });
    this.element = el("section", { className: "screen camp", attrs: { "data-testid": "camp-screen", "aria-label": "Camp" } }, this.stage, this.hud);
    this.element.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.selected) this.select(null);
    });
  }

  render(model: CampScreenModel, emit: Emit): HTMLElement {
    this.model = model;
    this.emit = emit;
    this.ensureScene(model);
    this.draw();
    return this.element;
  }

  dispose(): void {
    this.scene?.dispose();
    this.scene = null;
    this.sceneKey = null;
  }

  private ensureScene(model: CampScreenModel): void {
    const key = `${model.warbandType}/${this.kind}`;
    if (key === this.sceneKey) return;
    this.dispose();
    this.sceneKey = key;
    this.stage.replaceChildren(el("p", { className: "camp-loading muted" }, "Setting up camp…"));
    const kind = this.parts.kinds.find((candidate) => candidate.id === this.kind);
    if (!kind) return;
    const setting = this.settingFor(model);
    void kind.load().then((make) => {
      if (this.sceneKey !== key) return;
      this.scene = make(setting, (target) => this.select(isSameTarget(target, this.selected) ? null : target));
      this.stage.replaceChildren(this.scene.element);
      this.draw();
    });
  }

  /** The warband's art and its plan: the painted ground's own, while it has a plot for every building. */
  private settingFor(model: CampScreenModel): CampSetting {
    const { arts, planner } = this.parts;
    const ids = model.improvements.map((improvement) => improvement.improvementId);
    const art = arts.artFor(model.warbandType);
    const painted = art.ground && ids.every((id) => art.ground?.plan.plots.some((plot) => plot.id === id)) ? art.ground : null;
    const plan = painted ? painted.plan : planner.plan(ids);
    return { art: { ...art, ground: painted }, plan, bandPlaces: (count) => planner.bandPlaces(plan, count) };
  }

  private select(target: CampTarget | null): void {
    this.selected = target;
    this.draw();
  }

  private switchTo(kindId: string): void {
    if (kindId === this.kind) return;
    this.kind = kindId;
    this.parts.remember(kindId);
    if (this.model) this.ensureScene(this.model);
    this.draw();
  }

  private draw(): void {
    const model = this.model;
    if (!model) return;
    const card = this.selected ? campCard(this.selected, model, this.emit) : null;
    if (this.selected && !card) this.selected = null;
    this.scene?.show(sceneModelOf(model, this.selected));
    const parts = [
      el("div", { className: "camp-title" }, el("h1", { className: "fell" }, model.homeName), el("p", { className: "muted small" }, model.tagline), model.capacityLabel && el("p", { className: "small" }, model.capacityLabel)),
      this.kindSwitch(),
      this.coffer(model),
      el("p", { className: "camp-band-label" }, el("span", { className: "fell" }, model.rosterHeading), el("span", { className: "muted small" }, model.bandLabel)),
      el("div", { className: "camp-actions" }, actionButton(model.toGames, this.emit, "button button-quiet"), this.toMissions(model)),
      card ? el("aside", { className: "camp-card-slot", attrs: { "aria-label": "Chosen" } }, card, this.closeButton()) : null,
    ];
    this.hud.replaceChildren(...parts.filter((part): part is HTMLElement => part !== null));
  }

  private kindSwitch(): HTMLElement {
    return el(
      "div",
      { className: "camp-switch", attrs: { role: "group", "aria-label": "How the camp is drawn" } },
      ...this.parts.kinds.map((kind) => el("button", { className: kind.id === this.kind ? "switch-on" : "", attrs: { type: "button", "aria-pressed": String(kind.id === this.kind), "data-kind": kind.id }, onClick: () => this.switchTo(kind.id) }, kind.name)),
    );
  }

  private coffer(model: CampScreenModel): HTMLElement {
    const target: CampTarget = { kind: "coffer" };
    return el(
      "button",
      {
        className: `camp-coffer${isSameTarget(target, this.selected) ? " selected" : ""}`,
        attrs: { type: "button", "data-testid": "coffer", "aria-pressed": String(isSameTarget(target, this.selected)), "data-focus": "coffer" },
        onClick: () => this.select(isSameTarget(target, this.selected) ? null : target),
      },
      el("span", { className: "coffer-token" }, icon(COIN_ICON, 26)),
      el("span", { className: "stack" }, el("span", { className: "coffer-label" }, model.ledger.heading), el("span", { className: "coffer-amount" }, model.ledger.total)),
    );
  }

  /** Opens the board of missions on the card beside the scene. */
  private toMissions(model: CampScreenModel): HTMLButtonElement {
    const target: CampTarget = { kind: "missions" };
    const chosen = isSameTarget(target, this.selected);
    const button = el(
      "button",
      { className: "button button-primary button-wide", attrs: { type: "button", "aria-pressed": String(chosen), "data-focus": "missions" }, onClick: () => this.select(chosen ? null : target) },
      model.missionsHeading,
    );
    button.append(icon(ARROW_ICON, 18));
    return button;
  }

  private closeButton(): HTMLButtonElement {
    return el("button", { className: "camp-card-close", attrs: { type: "button", "aria-label": "Close" }, onClick: () => this.select(null) }, "×");
  }
}

/** What the scene shows of the camp's model. */
function sceneModelOf(model: CampScreenModel, selected: CampTarget | null): CampSceneModel {
  return {
    buildings: model.improvements.map((improvement) => ({
      id: improvement.improvementId,
      name: improvement.name,
      kindName: improvement.kindName,
      status: improvement.status,
      level: improvement.level,
      maxLevel: improvement.maxLevel,
      levelLabel: improvement.levelLabel,
    })),
    band: model.roster.map((row) => ({ id: row.fighterId, figure: row.figure, recovering: row.recovering })),
    // The band has no cap, so one place to hire into is always shown while anyone can be hired.
    freePlaces: model.hires.length > 0 ? 1 : 0,
    selected,
  };
}
