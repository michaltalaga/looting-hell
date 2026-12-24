import type { CampScreenModel } from "../../application/view/viewModel";
import type { Emit } from "../dom/elements";
import { ARROW_ICON, COIN_ICON, actionButton, el, icon } from "../dom/elements";
import { campCard } from "./campCards";
import { isSameTarget } from "./campScene";
import "./camp.css";
import type { CampPictures, CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget } from "./campScene";
import type { CampLooks } from "./road/campLook";

/** A view of the camp the player may switch to, such as the camp itself or the band side by side; loaded only when chosen. */
export interface CampSceneKind {
  readonly id: string;
  readonly name: string;
  load(): Promise<CampSceneMaker>;
}

/** On a screen narrower than this, in pixels, a card lies over the view instead of beside it. */
const WIDE_ENOUGH = 900;

/** What the camp screen is drawn with: the views to switch between, and what each warband's camp is made of. */
export interface CampScreenParts {
  readonly kinds: readonly CampSceneKind[];
  /** The kind shown first, by id. */
  readonly chosen: string;
  /** Keeps the player's choice of kind for next time. */
  readonly remember: (kindId: string) => void;
  /** The kind shown where the one chosen can't be, as the 3D one in a browser that draws no 3D. */
  readonly fallback: string;
  readonly looks: CampLooks;
  readonly pictures: CampPictures;
}

/**
 * The camp between fights: the camp as a scene the player clicks in, with what they pick shown on a
 * card beside it, the coffer, and the way on to the muster. Each view is kept once made, put away
 * while another is looked at, and only told what changed; they are made again when the warband changes.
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
  /** The views made so far of this warband's camp, by kind; null while one is being made. */
  private readonly scenes = new Map<string, CampScene | null>();
  private warband: string | null = null;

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
    for (const scene of this.scenes.values()) scene?.dispose();
    this.scenes.clear();
    this.warband = null;
  }

  /** Shows the view of the kind chosen, made the first time it is; the others are put away. */
  private ensureScene(model: CampScreenModel): void {
    if (model.warbandType !== this.warband) this.dispose();
    this.warband = model.warbandType;
    if (!this.scenes.has(this.kind)) this.make(this.kind, model.warbandType);
    this.showChosen();
  }

  private make(kindId: string, warband: string): void {
    const kind = this.parts.kinds.find((candidate) => candidate.id === kindId);
    if (!kind) return;
    this.scenes.set(kindId, null);
    const setting = this.settingFor(warband);
    const isWanted = () => this.warband === warband && this.scenes.get(kindId) === null;
    kind.load().then((make) => {
      if (!isWanted()) return;
      this.scenes.set(kindId, make(setting, (target) => this.pick(target)));
      this.showChosen();
      if (this.kind === kindId) this.openOn(kindId);
      this.draw();
    }).catch((error: unknown) => {
      console.warn(`The camp couldn't be shown as ${kindId}`, error);
      if (!isWanted()) return;
      this.scenes.delete(kindId);
      if (this.kind === kindId && kindId !== this.parts.fallback) this.turnTo(this.parts.fallback);
    });
  }

  private showChosen(): void {
    const chosen = this.scenes.get(this.kind);
    for (const [kindId, scene] of this.scenes) {
      if (!scene) continue;
      scene.element.hidden = kindId !== this.kind;
      scene.setShown(kindId === this.kind);
    }
    const made = [...this.scenes.values()].flatMap((scene) => (scene ? [scene.element] : []));
    this.stage.replaceChildren(...made, ...(chosen ? [] : [el("p", { className: "camp-loading muted" }, "Setting up camp…")]));
  }

  private settingFor(warband: string): CampSetting {
    return { look: this.parts.looks.lookFor(warband), pictures: this.parts.pictures };
  }

  /** The board of missions, wherever a scene has it standing, leaves the camp as the button does; anything else shows its card. */
  private pick(target: CampTarget): void {
    if (target.kind === "missions") {
      if (this.model) this.emit(this.model.toMissions.intent);
    } else {
      this.select(target);
    }
  }

  private select(target: CampTarget | null): void {
    this.selected = target;
    this.draw();
  }

  private switchTo(kindId: string): void {
    if (kindId === this.kind) return;
    this.parts.remember(kindId);
    this.turnTo(kindId);
  }

  private turnTo(kindId: string): void {
    this.kind = kindId;
    if (this.model) this.ensureScene(this.model);
    this.openOn(kindId);
    this.draw();
  }

  /** A view that leaves room for a card at its side opens with one, so the player sees at once what a card tells. */
  private openOn(kindId: string): void {
    const scene = this.scenes.get(kindId);
    if (!this.model || !scene || this.element.clientWidth < WIDE_ENOUGH) return;
    this.selected = scene.opensOn(sceneModelOf(this.model, this.selected));
  }

  private draw(): void {
    const model = this.model;
    if (!model) return;
    const card = this.selected ? campCard(this.selected, model, this.emit, this.settingFor(model.warbandType)) : null;
    if (this.selected && !card) this.selected = null;
    this.scenes.get(this.kind)?.show(sceneModelOf(model, this.selected));
    const parts = [
      el("div", { className: "camp-title" }, el("h1", { className: "fell" }, model.homeName), el("p", { className: "camp-band-label" }, el("span", { className: "fell" }, model.rosterHeading), el("span", { className: "muted small" }, model.bandLabel)), model.capacityLabel && el("p", { className: "small" }, model.capacityLabel)),
      this.kindSwitch(),
      this.coffer(model),
      el("div", { className: "camp-actions" }, actionButton(model.toGames, this.emit, "button button-quiet"), this.toMissions(model)),
      card ? el("aside", { className: "camp-card-slot", attrs: { "aria-label": "Chosen" } }, card, this.closeButton()) : null,
    ];
    this.hud.replaceChildren(...parts.filter((part): part is HTMLElement => part !== null));
  }

  private kindSwitch(): HTMLElement {
    return el(
      "div",
      { className: "camp-switch", attrs: { role: "group", "aria-label": "What is shown" } },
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

  /** Leaves for the board of missions. */
  private toMissions(model: CampScreenModel): HTMLButtonElement {
    const button = actionButton(model.toMissions, this.emit, "button button-primary button-wide");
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
    band: model.roster.map(({ fighterId, recruitId, figure, recovering, owed, level, wounds }) => ({ id: fighterId, recruitId, figure, recovering, owed, level, wounds })),
    // The band has no cap, so one place to hire into is always shown while anyone can be hired.
    freePlaces: model.freePlaces,
    selected,
  };
}
