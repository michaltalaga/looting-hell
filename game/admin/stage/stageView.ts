import type { AbstractEngine } from "@babylonjs/core";
import { retireEngine } from "../../src/presentation/battle/babylon/retireEngine.ts";
import { listenForClicks } from "../../src/presentation/dom/clicks.ts";
import { setTip } from "../../src/presentation/dom/tooltip/tip.ts";
import type { Figure, ModelLoader, Move } from "./figure.ts";
import { ModelStage } from "./modelStage.ts";
import type { Version } from "./versions.ts";

/** Makes the engine that draws on the canvas: WebGL in the browser, a stand-in in tests. */
export type EngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;

/** What is told of the parts of the figures that the user points at, by the names their figures give them. */
export interface PartListener {
  /** The pointer came over this part, or left them all. */
  over(part: string | null): void;
  clicked(part: string): void;
}

/** The least time between two looks at what is under a moving pointer, in ms: each works out where every point of the figures is. */
const LOOK_EVERY_MS = 80;

/** How the camera is moved, the usual way for 3D views. */
const CONTROLS = "Drag to turn, right-drag to move, wheel to zoom";

/**
 * A stage on the page: the canvas, the figures' names over them, a button that brings the camera back, a line
 * that says what is loading or what couldn't be read, and under it all a button for each move the figures can make.
 */
export class StageView {
  private readonly element: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly view: HTMLElement;
  private readonly labels: HTMLElement;
  private readonly moves: HTMLElement;
  private readonly status: HTMLElement;
  private readonly work: HTMLElement;
  private readonly engine: AbstractEngine;
  private readonly load: ModelLoader;
  /** The stage drawn now, in the version its figures were asked for in. */
  private drawn: { readonly stage: ModelStage; readonly version: Version } | null = null;
  private readonly resizes: ResizeObserver | null;
  /** Counts calls to show, so a slower one that was overtaken changes nothing. */
  private turn = 0;
  /** Over once every stage asked to show something has its models, or has given up on them: until then each still draws with the engine. */
  private loading: Promise<unknown> = Promise.resolve();

  constructor(host: HTMLElement, makeEngine: EngineFactory, load: ModelLoader) {
    const document = host.ownerDocument;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "stage-canvas";
    this.canvas.setAttribute("data-testid", "stage-canvas");
    setTip(this.canvas, CONTROLS);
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
    this.work = document.createElement("span");
    this.work.className = "stage-work";
    this.work.setAttribute("role", "status");
    this.work.hidden = true;
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "small stage-reset";
    reset.textContent = "Reset view";
    reset.addEventListener("click", () => this.drawn?.stage.resetView());
    const bar = document.createElement("div");
    bar.className = "stage-bar";
    bar.append(this.status, this.work, reset);
    this.view = document.createElement("div");
    this.view.className = "stage-view";
    this.view.append(this.canvas, this.labels, bar);
    this.element = document.createElement("div");
    this.element.className = "stage";
    this.element.append(this.view, this.moves);
    host.append(this.element);
    this.engine = makeEngine(this.canvas);
    this.load = load;
    this.engine.runRenderLoop(() => this.drawn?.stage.render());
    const View = document.defaultView;
    this.resizes = View && "ResizeObserver" in View ? new View.ResizeObserver(() => this.engine.resize()) : null;
    this.resizes?.observe(this.canvas);
  }

  /** Shows these figures in this version, saying so while their models load and until all of them can be drawn, and which couldn't be read. */
  async show(figures: readonly Figure[], version: Version): Promise<void> {
    const turn = ++this.turn;
    this.element.setAttribute("data-state", "loading");
    this.status.textContent = figures.length === 0 ? "Nothing to show yet." : "Loading…";
    const stage = this.stageFor(version);
    const loaded = stage.show(figures);
    this.loading = Promise.allSettled([this.loading, loaded]);
    const problems = await loaded;
    // Others were asked for meanwhile: what is said of the view is theirs to say.
    if (turn !== this.turn) {
      if (stage !== this.drawn?.stage) stage.dispose();
      return;
    }
    this.turnTo(stage, version);
    this.element.setAttribute("data-version", version.id);
    this.status.textContent = problems.length > 0 || figures.length === 0 ? problems.join(" ") : `${Math.round(stage.triangles()).toLocaleString("en")} triangles`;
    this.drawMoves(stage);
    await stage.ready();
    if (turn !== this.turn) return;
    this.element.setAttribute("data-state", problems.length > 0 ? "problems" : "shown");
    this.element.setAttribute("data-figures", String(figures.length - problems.length));
  }

  /** Says under the figures what is being done to them while they show as they were; nothing when there are no words. */
  sayWork(words: string): void {
    this.work.textContent = words;
    setTip(this.work, words);
    this.work.hidden = words === "";
  }

  /** Lays a list over the left of the view, such as what a figure has on, and has the figures stand beside it. */
  layList(element: HTMLElement): void {
    this.view.classList.add("beside-list");
    this.view.append(element);
  }

  /** Tells what part of a figure the pointer is over, showing that it can be clicked, and which was clicked; a press that drags turns the camera. */
  listenForParts(listener: PartListener): void {
    let pointedAt: string | null = null;
    let looked = -LOOK_EVERY_MS;
    const turnTo = (part: string | null) => {
      if (part === pointedAt) return;
      pointedAt = part;
      this.canvas.classList.toggle("over-part", part !== null);
      listener.over(part);
    };
    const partAt = ({ offsetX, offsetY }: PointerEvent) => this.drawn?.stage.partAt(offsetX, offsetY) ?? null;
    this.canvas.addEventListener("pointermove", (event) => {
      if (event.buttons !== 0 || event.timeStamp - looked < LOOK_EVERY_MS) return;
      looked = event.timeStamp;
      turnTo(partAt(event));
    });
    this.canvas.addEventListener("pointerleave", () => turnTo(null));
    listenForClicks(this.canvas, (event) => {
      const part = event.button === 0 ? partAt(event) : null;
      if (part !== null) listener.clicked(part);
    });
  }

  dispose(): void {
    this.turn += 1;
    this.resizes?.disconnect();
    this.element.remove();
    this.engine.stopRenderLoop();
    void this.loading.then(() => retireEngine(this.engine, () => this.drawn?.stage.dispose()));
  }

  /** The stage that shows things in this version: the one drawn now, or a new one that looks at them the same way. */
  private stageFor(version: Version): ModelStage {
    if (this.drawn?.version === version) return this.drawn.stage;
    const stage = new ModelStage(this.engine, this.load, version.look);
    const sight = this.drawn?.stage.sight;
    if (sight) stage.lookAs(sight);
    return stage;
  }

  /** Draws this stage from now on, moved by the mouse, in place of the one before. */
  private turnTo(stage: ModelStage, version: Version): void {
    const before = this.drawn?.stage;
    if (before === stage) return;
    this.drawn = { stage, version };
    before?.dispose();
    stage.scene.onAfterRenderObservable.add(() => this.placeLabels(stage));
    // The wheel zooms the camera and doesn't scroll the page behind it.
    stage.camera.attachControl(false);
  }

  private drawMoves(stage: ModelStage): void {
    const playing = stage.playing();
    this.moves.replaceChildren(...stage.moves().map((move) => this.moveButton(stage, move, move.id === playing)));
    this.moves.hidden = this.moves.childElementCount === 0;
  }

  private moveButton(stage: ModelStage, move: Move, pressed: boolean): HTMLButtonElement {
    const button = this.canvas.ownerDocument.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = move.short ?? move.label;
    if (move.short) {
      button.setAttribute("aria-label", move.label);
      setTip(button, move.label);
    }
    button.setAttribute("aria-pressed", String(pressed));
    button.addEventListener("click", () => {
      stage.play(move.id);
      for (const other of this.moves.children) other.setAttribute("aria-pressed", String(other === button));
    });
    return button;
  }

  private placeLabels(stage: ModelStage): void {
    const spots = stage.labelSpots(this.canvas.clientWidth, this.canvas.clientHeight);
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
