import type { AbstractEngine } from "@babylonjs/core";
import type { Figure, FigureMove, ModelLoader } from "./figure.ts";
import { ModelStage } from "./modelStage.ts";

/** Makes the engine that draws on the canvas: WebGL in the browser, a stand-in in tests. */
export type EngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;

/** How the camera is moved, the usual way for 3D views. */
const CONTROLS = "Drag to turn, right-drag to move, wheel to zoom";
/** How many of the screen's points wide an art pixel is, as in the battle's middle pixel look. */
const ART_PIXEL = 3;

/**
 * A stage on the page: the canvas, the figures' names over them, a button that brings the camera back, a line
 * that says what is loading or what couldn't be read, and under it all a button for each move the figures can make.
 */
export class StageView {
  private readonly element: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly labels: HTMLElement;
  private readonly moves: HTMLElement;
  private readonly status: HTMLElement;
  private readonly engine: AbstractEngine;
  /** The engine's own scale: one drawn point to each of the screen's. */
  private readonly sharp: number;
  private readonly stage: ModelStage;
  private readonly resizes: ResizeObserver | null;
  /** Counts calls to show, so a slower one that was overtaken changes nothing. */
  private turn = 0;

  constructor(host: HTMLElement, makeEngine: EngineFactory, load: ModelLoader) {
    const document = host.ownerDocument;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "stage-canvas";
    this.canvas.setAttribute("data-testid", "stage-canvas");
    this.canvas.title = CONTROLS;
    this.labels = document.createElement("div");
    this.labels.className = "stage-labels";
    this.moves = document.createElement("div");
    this.moves.className = "stage-moves";
    this.moves.setAttribute("role", "group");
    this.moves.setAttribute("aria-label", "Moves");
    this.moves.hidden = true;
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
    bar.append(this.status, reset);
    const view = document.createElement("div");
    view.className = "stage-view";
    view.append(this.canvas, this.labels, bar);
    this.element = document.createElement("div");
    this.element.className = "stage";
    this.element.append(view, this.moves);
    host.append(this.element);
    this.engine = makeEngine(this.canvas);
    this.sharp = this.engine.getHardwareScalingLevel();
    this.stage = new ModelStage(this.engine, load);
    this.stage.scene.onAfterRenderObservable.add(() => this.placeLabels());
    // The wheel zooms the camera and doesn't scroll the page behind it.
    this.stage.camera.attachControl(false);
    this.engine.runRenderLoop(() => this.stage.render());
    const View = document.defaultView;
    this.resizes = View && "ResizeObserver" in View ? new View.ResizeObserver(() => this.engine.resize()) : null;
    this.resizes?.observe(this.canvas);
  }

  /** Shows these figures, saying so while their models load, and which couldn't be read; in square pixels, where they are looked at as pixel art. */
  async show(figures: readonly Figure[], { pixelArt = false }: { readonly pixelArt?: boolean } = {}): Promise<void> {
    const turn = ++this.turn;
    this.element.setAttribute("data-state", "loading");
    this.status.textContent = figures.length === 0 ? "Nothing to show yet." : "Loading…";
    const problems = await this.stage.show(figures);
    // Others were asked for meanwhile: what is said of the view is theirs to say.
    if (turn !== this.turn) return;
    this.element.setAttribute("data-pixel-art", String(pixelArt));
    this.engine.setHardwareScalingLevel(pixelArt ? ART_PIXEL : this.sharp);
    this.status.textContent = problems.length > 0 || figures.length === 0 ? problems.join(" ") : `${Math.round(this.stage.triangles()).toLocaleString("en")} triangles`;
    this.drawMoves();
    this.element.setAttribute("data-state", problems.length > 0 ? "problems" : "shown");
    this.element.setAttribute("data-figures", String(figures.length - problems.length));
  }

  dispose(): void {
    this.turn += 1;
    this.resizes?.disconnect();
    this.engine.stopRenderLoop();
    this.stage.dispose();
    this.engine.dispose();
    this.element.remove();
  }

  private drawMoves(): void {
    const playing = this.stage.playing();
    this.moves.replaceChildren(...this.stage.moves().map((move) => this.moveButton(move, move.id === playing)));
    this.moves.hidden = this.moves.childElementCount === 0;
  }

  private moveButton(move: FigureMove, pressed: boolean): HTMLButtonElement {
    const button = this.canvas.ownerDocument.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = move.label;
    button.setAttribute("aria-pressed", String(pressed));
    button.addEventListener("click", () => {
      this.stage.play(move.id);
      for (const other of this.moves.children) other.setAttribute("aria-pressed", String(other === button));
    });
    return button;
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
