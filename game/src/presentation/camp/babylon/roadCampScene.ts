import { Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, Texture } from "@babylonjs/core";
import { softSpot } from "../../battle/babylon/atmosphere/softSpots";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { el } from "../../dom/elements";
import { isSameTarget, modelOfBuilding } from "../campScene";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding } from "../campScene";
import type { CampLook } from "../road/campLook";
import { listenForDrags } from "../road/dragging";
import type { RoadPlan } from "../road/roadPlan";
import { layRoad } from "../road/roadPlan";
import { pointAt } from "./campModels";
import { CampStage } from "./campStage";
import type { FighterPlace } from "./campStage";
import { Overlay } from "./overlay";
import type { Ringed } from "./rings";

/** Makes the engine that draws on the canvas: WebGL in the browser. */
export type CampEngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;

/** How tall the mission board is to the pointer, in metres. */
const BOARD_TALL = 2.4;
/** How wide the rings are round what can be picked, in metres. */
const RING = { fighter: 1.15, hire: 1, board: 2.3, building: 6.2 } as const;
/** How high over a building's top its plate hangs, in metres. */
const PLATE_ABOVE = 0.35;
/** What a wheel's notch walks up the road, in metres. */
const NOTCH = 4;
/** Frames further apart than this many seconds are drawn as if they weren't. */
const LONGEST_FRAME = 0.1;
const MS = 1000;
/** How often a camp put away checks whether Babylon has finished its work in flight, and how long it waits at most, in ms. */
const SETTLE = { every: 50, atMost: 10_000 } as const;

/**
 * The camp in 3D: the band gathered in front, and beyond the bridge the road climbing past the buildings to the gate
 * of Hell. The player walks up and down the road by dragging or with the wheel, and picks whatever stands there by
 * buttons laid over the picture, so the camp also works with a keyboard and a screen reader.
 */
export function roadCampScene(makeEngine: CampEngineFactory, readModel: ReadModel): CampSceneMaker {
  return (setting, pick) => new RoadCampScene(setting, pick, makeEngine, readModel);
}

/** Something the player can pick: its button, and the ring that shows it picked. */
interface Pickable extends Ringed {
  readonly target: CampTarget;
  readonly button: HTMLButtonElement;
}

class RoadCampScene implements CampScene {
  readonly element: HTMLElement;
  private readonly look: CampLook;
  private readonly pick: (target: CampTarget) => void;
  private readonly engine: AbstractEngine;
  private readonly scene: Scene;
  private readonly canvas: HTMLCanvasElement;
  private readonly overlay: Overlay;
  private readonly spot: Texture;
  private readonly library: ModelLibrary;
  private readonly resize = new ResizeObserver(() => this.fit());
  private readonly stopListening: () => void;
  private readonly pickables = new Map<string, Pickable>();
  private readonly makeStage: (plan: RoadPlan) => CampStage;
  private stage: CampStage | null = null;
  private stageKey = "";
  private model: CampSceneModel | null = null;
  private pointed: CampTarget | null = null;
  private stale = true;
  private last = performance.now();

  constructor({ look }: CampSetting, pick: (target: CampTarget) => void, makeEngine: CampEngineFactory, readModel: ReadModel) {
    this.look = look;
    this.pick = pick;
    this.canvas = el("canvas", { className: "camp-canvas", attrs: { "aria-hidden": "true" } });
    const layer = el("div", { className: "camp-overlay" });
    this.element = el("div", { className: "camp-scene road", attrs: { "data-testid": "camp-scene", "data-scene": "camp", "data-state": "loading" } }, this.canvas, layer);
    this.overlay = new Overlay(layer);
    this.engine = makeEngine(this.canvas);
    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.spot = softSpot(this.scene);
    this.library = new ModelLibrary(this.scene, readModel);
    this.makeStage = (plan) => new CampStage(this.scene, plan, look, this.library, this.spot, () => {
      this.stale = true;
    });
    this.stopListening = listenForDrags(this.element, {
      drag: (right, down) => {
        const metres = this.stage?.camera.metresPerPixel(this.element.clientHeight) ?? 0;
        this.stage?.camera.move(down * metres * 2, -right * metres);
      },
      nearer: (notches) => this.stage?.camera.move(notches * NOTCH, 0),
    });
    this.resize.observe(this.element);
    this.setShown(true);
  }

  show(model: CampSceneModel): void {
    this.model = model;
    const plan = this.planFor(model.buildings);
    const stage = this.stage;
    if (!stage) return;
    const { band, places, beds } = stage.settle(model, this.look, plan);
    this.showBuildings(model.buildings, plan);
    beds.forEach((bed, index) => stage.models.place(`bed ${index}`, { ...bed, model: this.look.models.bed, height: plan.heightAt(bed) }));
    stage.models.keepOnly((name) => !name.startsWith("bed ") || Number(name.slice("bed ".length)) < beds.length);
    stage.band.show(band);
    const present = new Set(["missions", ...model.buildings.map(({ id }) => `building ${id}`), ...places.map(({ id }) => `fighter ${id}`), ...(model.freePlaces > 0 ? ["hire"] : [])]);
    for (const place of places) this.showFighter(place);
    if (model.freePlaces > 0) this.showHire(pointAt(this.look.gathering.hire, plan.heightAt(this.look.gathering.hire)));
    this.showBoard(plan);
    for (const [name, { button }] of this.pickables) {
      if (present.has(name)) continue;
      this.overlay.take(button);
      this.pickables.delete(name);
    }
    this.markPicked();
    this.stale = true;
    this.sayState();
  }

  setShown(shown: boolean): void {
    this.engine.stopRenderLoop();
    if (!shown) return;
    this.last = performance.now();
    this.stale = true;
    this.engine.runRenderLoop(() => this.draw());
  }

  opensOn({ selected }: CampSceneModel): CampTarget | null {
    return selected;
  }

  dispose(): void {
    this.resize.disconnect();
    this.stopListening();
    this.engine.stopRenderLoop();
    this.element.remove();
    this.disposeWhenSettled(0);
  }

  /** Babylon finishes loading models and compiling their shaders after the call that started them, and then draws with the engine: it goes only once that work has ended. */
  private disposeWhenSettled(waited: number): void {
    const busy = this.library.loading || !this.engine.areAllEffectsReady();
    if (busy && waited < SETTLE.atMost) {
      setTimeout(() => this.disposeWhenSettled(waited + SETTLE.every), SETTLE.every);
      return;
    }
    this.scene.dispose();
    this.engine.dispose();
  }

  /** The lie of the camp, the same as long as its buildings are: raising one leaves the rest where they were. */
  private planFor(buildings: readonly SceneBuilding[]): RoadPlan {
    const key = buildings.map(({ id }) => id).join();
    if (!this.stage || key !== this.stageKey) {
      this.stageKey = key;
      this.stage = this.makeStage(layRoad(buildings.map(({ id }) => ({ id, heals: (this.look.lifeAt(id).beds?.length ?? 0) > 0 }))));
    }
    return this.stage.plan;
  }

  private draw(): void {
    const now = performance.now();
    const seconds = Math.min(LONGEST_FRAME, (now - this.last) / MS);
    this.last = now;
    const stage = this.stage;
    if (!stage) return;
    const moved = stage.update(seconds, this.engine.getRenderWidth() / this.engine.getRenderHeight());
    this.scene.render();
    if (moved || this.stale) this.layButtons();
    this.sayState();
  }

  /** The plates go over their buildings' tops once those are known. */
  private layButtons(): void {
    this.stale = false;
    for (const plot of this.stage?.plan.plots ?? []) {
      const placed = this.pickables.get(`building ${plot.id}`);
      const top = this.stage?.models.topOf(`building ${plot.id}`);
      if (placed && top !== null && top !== undefined) this.overlay.lay(placed.button, new Vector3(plot.x, top + PLATE_ABOVE, plot.z), 0);
    }
    if (this.stage) this.overlay.arrange(this.scene, this.stage.camera.camera, this.element.clientWidth, this.element.clientHeight);
  }

  private fit(): void {
    // Put away, it has no size, and keeps the one it had.
    if (this.element.clientWidth === 0) return;
    this.engine.resize();
    this.stale = true;
  }

  private sayState(): void {
    const state = this.stage?.loading ? "loading" : "ready";
    if (this.element.dataset["state"] !== state) this.element.dataset["state"] = state;
  }

  private showBuildings(buildings: readonly SceneBuilding[], plan: RoadPlan): void {
    for (const building of buildings) {
      const plot = plan.plots.find(({ id }) => id === building.id);
      if (!plot) continue;
      const height = plan.heightAt(plot);
      this.stage?.models.place(`building ${building.id}`, { x: plot.x, z: plot.z, turn: plot.turn, scale: plot.scale, height, model: modelOfBuilding(this.look, building) });
      const button = this.pickable(`building ${building.id}`, { kind: "building", id: building.id }, "camp-plate", building.name, pointAt(plot, height), RING.building * plot.scale, { "data-plot": building.id, "data-focus": `plot:${building.id}` });
      button.className = `camp-plate status-${building.status}`;
      button.replaceChildren(el("span", { className: "plate" }, building.name, building.level > 0 && el("span", { className: "pips" }, ...Array.from({ length: building.maxLevel }, (_, index) => el("span", { className: index < building.level ? "pip pip-on" : "pip" })))));
      this.overlay.lay(button, pointAt(plot, height), 0);
    }
  }

  private showFighter({ id, foot, tall }: FighterPlace): void {
    const fighter = this.model?.band.find((member) => member.id === id);
    if (!fighter) return;
    const { name, role } = fighter.figure;
    const button = this.pickable(`fighter ${id}`, { kind: "fighter", id }, "camp-figure-button", `${name}, ${role}`, foot, RING.fighter, { "data-fighter": id, "data-focus": `fighter:${id}` });
    button.replaceChildren(el("span", { className: "plate" }, name));
    this.overlay.lay(button, foot, tall);
  }

  private showHire(at: Vector3): void {
    const button = this.pickable("hire", { kind: "hire" }, "camp-hire", "Hire a fighter", at, RING.hire, { "data-focus": "hire" });
    button.replaceChildren(el("span", { className: "hire-mark", attrs: { "aria-hidden": "true" } }, "+"));
    this.overlay.lay(button, at, 0);
  }

  /** The board the missions are nailed to opens them. */
  private showBoard(plan: RoadPlan): void {
    const board = this.look.gathering.scenery.find(({ opens }) => opens === "missions");
    if (!board) return;
    const at = pointAt(board, plan.heightAt(board));
    const button = this.pickable("missions", { kind: "missions" }, "camp-figure-button board", "Mission board", at, RING.board, { "data-focus": "board" });
    button.replaceChildren(el("span", { className: "plate" }, "Missions"));
    this.overlay.lay(button, at, BOARD_TALL);
  }

  /** The button of something that can be picked, made the first time; where it stands may change. */
  private pickable(name: string, target: CampTarget, className: string, label: string, at: Vector3, ring: number, attrs: Readonly<Record<string, string>>): HTMLButtonElement {
    const button = this.pickables.get(name)?.button ?? this.button(target, className, attrs);
    button.setAttribute("aria-label", label);
    this.pickables.set(name, { target, button, at, ring });
    return button;
  }

  private button(target: CampTarget, className: string, attrs: Readonly<Record<string, string>>): HTMLButtonElement {
    const button = el("button", { className, attrs: { type: "button", ...attrs }, onClick: () => this.pick(target) });
    const point = (to: CampTarget | null) => () => {
      this.pointed = to;
      this.markPicked();
    };
    button.addEventListener("pointerenter", point(target));
    button.addEventListener("pointerleave", point(null));
    return button;
  }

  private markPicked(): void {
    const selected = this.model?.selected ?? null;
    const ringOf = (target: CampTarget | null) => [...this.pickables.values()].find((pickable) => target !== null && isSameTarget(pickable.target, target)) ?? null;
    for (const { target, button } of this.pickables.values()) {
      const picked = isSameTarget(target, selected);
      button.classList.toggle("selected", picked);
      button.setAttribute("aria-pressed", String(picked));
    }
    this.stage?.rings.show(ringOf(selected), isSameTarget(this.pointed, selected) ? null : ringOf(this.pointed));
  }
}
