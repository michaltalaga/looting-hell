import type { AbstractEngine } from "@babylonjs/core";
import type { Figure, ModelLoader } from "./figure.ts";
import { ModelStage } from "./modelStage.ts";

/** Makes the engine that draws on the canvas: WebGL in the browser, a stand-in in tests. */
export type EngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;

/** How the camera is moved, the usual way for 3D views. */
const CONTROLS = "Drag to turn, right-drag to move, wheel to zoom";

/**
 * A stage on the page: the canvas, the figures' names over them, a choice of pose, a button that brings
 * the camera back, and a line that says what is loading or what couldn't be read.
 */
export class StageView {
  private readonly element: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly labels: HTMLElement;
  private readonly poseSelect: HTMLSelectElement;
  private readonly status: HTMLElement;
  private readonly engine: AbstractEngine;
  private readonly stage: ModelStage;
  private readonly resizes: ResizeObserver | null;

  constructor(host: HTMLElement, makeEngine: EngineFactory, load: ModelLoader) {
    const document = host.ownerDocument;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "stage-canvas";
    this.canvas.setAttribute("data-testid", "stage-canvas");
    this.canvas.title = CONTROLS;
    this.labels = document.createElement("div");
    this.labels.className = "stage-labels";
    this.poseSelect = document.createElement("select");
    this.poseSelect.setAttribute("aria-label", "Pose");
    this.poseSelect.addEventListener("change", () => this.stage.pose(this.poseSelect.value));
    this.status = document.createElement("span");
    this.status.className = "stage-status";
    this.status.setAttribute("data-testid", "stage-status");
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "small stage-reset";
    reset.textContent = "Reset view";
    reset.addEventListener("click", () => this.stage.resetView());
    const bar = document.createElement("div");
    bar.className = "stage-bar";
    bar.append(this.poseSelect, this.status, reset);
    this.element = document.createElement("div");
    this.element.className = "stage";
    this.element.append(this.canvas, this.labels, bar);
    host.append(this.element);
    this.engine = makeEngine(this.canvas);
    this.stage = new ModelStage(this.engine, load);
    this.stage.scene.onAfterRenderObservable.add(() => this.placeLabels());
    // The wheel zooms the camera and doesn't scroll the page behind it.
    this.stage.camera.attachControl(false);
    this.engine.runRenderLoop(() => this.stage.render());
    const View = document.defaultView;
    this.resizes = View && "ResizeObserver" in View ? new View.ResizeObserver(() => this.engine.resize()) : null;
    this.resizes?.observe(this.canvas);
  }

  /** Shows these figures, saying so while their models load, and which couldn't be read. */
  async show(figures: readonly Figure[]): Promise<void> {
    this.element.setAttribute("data-state", "loading");
    this.status.textContent = figures.length === 0 ? "Nothing to show yet." : "Loading…";
    const problems = await this.stage.show(figures);
    this.status.textContent = problems.length > 0 || figures.length === 0 ? problems.join(" ") : `${Math.round(this.stage.triangles()).toLocaleString("en")} triangles`;
    this.drawPoses();
    this.element.setAttribute("data-state", problems.length > 0 ? "problems" : "shown");
    this.element.setAttribute("data-figures", String(figures.length - problems.length));
  }

  dispose(): void {
    this.resizes?.disconnect();
    this.engine.stopRenderLoop();
    this.stage.dispose();
    this.engine.dispose();
    this.element.remove();
  }

  private drawPoses(): void {
    const poses = this.stage.poses();
    const current = this.poseSelect.value;
    this.poseSelect.replaceChildren(...poses.map((pose) => Object.assign(this.canvas.ownerDocument.createElement("option"), { value: pose, textContent: capitalised(pose) })));
    this.poseSelect.hidden = poses.length === 0;
    if (poses.includes(current)) this.poseSelect.value = current;
    else if (poses.includes("idle")) this.poseSelect.value = "idle";
  }

  private placeLabels(): void {
    const spots = this.stage.labelSpots(this.canvas.clientWidth, this.canvas.clientHeight);
    const document = this.canvas.ownerDocument;
    while (this.labels.children.length < spots.length) this.labels.append(document.createElement("span"));
    while (this.labels.children.length > spots.length) this.labels.lastElementChild?.remove();
    spots.forEach((spot, index) => {
      const label = this.labels.children[index] as HTMLElement;
      label.textContent = spot.label;
      label.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) translate(-50%, -100%)`;
    });
  }
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
