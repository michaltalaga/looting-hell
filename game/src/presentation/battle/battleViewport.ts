import type { BattleFighter } from "../../domain/battle/battleState";
import { listenForClicks } from "../dom/clicks";
import { el } from "../dom/elements";
import type { EngineFactory } from "./babylon/battleStage";
import { retireEngine } from "./babylon/retireEngine";
import type { BoardStage } from "./boardStage";
import { FrameRateMeter } from "./frameRate";
import type { FrameRateReading } from "./frameRate";

const MS_PER_SECOND = 1000;
/** How fast held keys move the camera: its aim in metres a second, its turn in radians a second, its zoom in steps a second (see BattleStage.zoom). */
const PAN_SPEED = 14;
const TURN_SPEED = 1.6;
const ZOOM_SPEED = 1.2;
/** What each key moves while it is held: the aim to the right and forward, the turn, the zoom. */
interface CameraMove {
  readonly right?: number;
  readonly forward?: number;
  readonly turn?: number;
  readonly zoom?: number;
}
const CAMERA_KEYS: Readonly<Record<string, CameraMove>> = {
  KeyW: { forward: 1 },
  ArrowUp: { forward: 1 },
  KeyS: { forward: -1 },
  ArrowDown: { forward: -1 },
  KeyA: { right: -1 },
  ArrowLeft: { right: -1 },
  KeyD: { right: 1 },
  ArrowRight: { right: 1 },
  KeyQ: { turn: 1 },
  KeyE: { turn: -1 },
  Equal: { zoom: 1 },
  NumpadAdd: { zoom: 1 },
  Minus: { zoom: -1 },
  NumpadSubtract: { zoom: -1 },
};

/** What the player does on the board, beyond moving the camera. */
export interface BoardInput {
  /** A press that didn't drag, at these canvas pixels, with Shift held or not. */
  click(x: number, y: number, add: boolean): void;
  /** A key the camera doesn't use was pressed on the board; true when it was used, so the page doesn't act on it too. */
  key(code: string): boolean;
  /** Keys that do something for as long as they are down, which the screen asks about (see `isHeld`). */
  readonly holdable: readonly string[];
}

/** Makes the stage that draws the board, on the viewport's engine. */
export type StageFactory<Stage extends BoardStage> = (engine: ReturnType<EngineFactory>) => Stage;

/**
 * The 3D board of a battle screen: its canvas, the stage drawn on it, a camera moved by the mouse and
 * held keys, name tags over fighters, and the frame rate. A screen lays these out among its panels.
 */
export class BattleViewport<Stage extends BoardStage> {
  readonly canvas: HTMLCanvasElement;
  readonly tags: HTMLElement;
  readonly frameRate: HTMLElement;
  readonly engine: ReturnType<EngineFactory>;
  private shown: Stage;
  private readonly resizes: ResizeObserver | null;
  private readonly meter = new FrameRateMeter();
  private readonly held = new Set<string>();
  /** Camera keys pressed since the last frame: one let go before a slow frame comes still moves the camera for that frame. */
  private readonly pressed = new Set<string>();
  private readonly listening = new AbortController();
  private input: BoardInput | null = null;

  /** `keysFrom` is where held keys are heard: the board alone, or the whole page where nothing else needs them, so that they work after a click on a panel too. */
  constructor(makeEngine: EngineFactory, makeStage: StageFactory<Stage>, keysFrom?: GlobalEventHandlers) {
    this.canvas = el("canvas", { className: "battle-canvas", attrs: { "data-testid": "battlefield", tabindex: "0" } });
    this.tags = el("div", { className: "battle-tags" });
    this.frameRate = el("div", { className: "frame-rate", attrs: { "data-testid": "frame-rate", title: "Frame rate" } });
    this.engine = makeEngine(this.canvas);
    this.shown = makeStage(this.engine);
    const View = this.canvas.ownerDocument.defaultView;
    this.resizes = View && "ResizeObserver" in View ? new View.ResizeObserver(() => this.engine.resize()) : null;
    this.resizes?.observe(this.canvas);
    this.listen(keysFrom ?? this.canvas);
  }

  get stage(): Stage {
    return this.shown;
  }

  /** Draws the board on another stage from now on; the one before is taken down. */
  restage(makeStage: StageFactory<Stage>): void {
    this.shown.dispose();
    this.shown = makeStage(this.engine);
  }

  /** The canvas's size on the page, in pixels. */
  get width(): number {
    return this.canvas.clientWidth;
  }

  get height(): number {
    return this.canvas.clientHeight;
  }

  /** Passes what the player does on the board to this input from now on. */
  attach(input: BoardInput): void {
    this.input = input;
  }

  /** Whether this key, the camera's or one of the input's holdable ones, is down now. */
  isHeld(code: string): boolean {
    return this.held.has(code);
  }

  /** Calls `frame` before every picture from now on, with the seconds since the last one. */
  run(frame: (seconds: number) => void): void {
    // The canvas was made before the page laid it out: without its true size, the first frame would choose the camera's view for a small default one.
    this.engine.resize();
    this.engine.runRenderLoop(() => frame(this.engine.getDeltaTime() / MS_PER_SECOND));
  }

  /** A frame's upkeep before the battle moves on: the frame rate is counted and the camera follows held keys. */
  tick(seconds: number): void {
    const reading = this.meter.tick(seconds);
    if (reading) this.showFrameRate(reading);
    for (const key of new Set([...this.held, ...this.pressed])) this.moveCamera(CAMERA_KEYS[key] ?? {}, seconds);
    this.pressed.clear();
  }

  /** Puts a tag over the head of each of these fighters, made by `label` and redrawn only when `shown` changes. */
  placeTags(fighters: readonly BattleFighter[], shown: (fighter: BattleFighter) => string, label: (fighter: BattleFighter) => readonly (Node | string)[]): void {
    const spots = this.stage.screenSpots(fighters, this.width, this.height);
    while (this.tags.children.length > spots.length) this.tags.lastElementChild?.remove();
    spots.forEach((spot, index) => {
      const fighter = fighters[index] as BattleFighter;
      let tag = this.tags.children[index] as HTMLElement | undefined;
      if (!tag) tag = this.tags.appendChild(el("span", { className: "fighter-tag", attrs: { "data-testid": "fighter-tag" } }));
      const text = shown(fighter);
      if (tag.dataset["shown"] !== text) {
        tag.dataset["shown"] = text;
        tag.replaceChildren(...label(fighter));
      }
      tag.dataset["fighter"] = fighter.id;
      tag.style.left = `${spot.x}px`;
      tag.style.top = `${spot.y}px`;
    });
  }

  dispose(): void {
    this.listening.abort();
    this.resizes?.disconnect();
    retireEngine(this.engine, () => this.stage.dispose());
  }

  private showFrameRate({ perSecond, frameMs }: FrameRateReading): void {
    this.frameRate.replaceChildren(el("strong", {}, `${Math.round(perSecond)} FPS`), el("span", {}, `${frameMs.toFixed(1)} ms`));
  }

  private moveCamera({ right = 0, forward = 0, turn = 0, zoom = 0 }: CameraMove, seconds: number): void {
    this.stage.pan(right * PAN_SPEED * seconds, forward * PAN_SPEED * seconds);
    this.stage.turn(turn * TURN_SPEED * seconds);
    this.stage.zoom(zoom * ZOOM_SPEED * seconds);
  }

  /** Clicks on the board are passed on; a press that drags turns the camera instead. */
  private listen(keys: GlobalEventHandlers): void {
    const { signal } = this.listening;
    this.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    listenForClicks(this.canvas, (event) => this.input?.click(event.offsetX, event.offsetY, event.shiftKey));
    keys.addEventListener("keydown", (event) => this.keyDown(event), { signal });
    keys.addEventListener("keyup", (event) => {
      // Let go on its own, Alt opens the browser's menu.
      if (this.held.delete(event.code) && isAlt(event.code)) event.preventDefault();
    }, { signal });
    for (const left of [keys, this.canvas.ownerDocument.defaultView]) left?.addEventListener("blur", () => this.held.clear(), { signal });
    // Firefox may open its menu all the same, and then the page never hears that Alt was let go: the mouse tells.
    this.canvas.addEventListener("pointermove", (event) => {
      if (!event.altKey) { for (const code of [...this.held].filter(isAlt)) this.held.delete(code); }
    });
  }

  private keyDown(event: KeyboardEvent): void {
    const { code } = event;
    const movesCamera = code in CAMERA_KEYS;
    if (movesCamera || this.input?.holdable.includes(code)) {
      this.held.add(code);
      if (movesCamera) this.pressed.add(code);
      // Held with Alt, these keys are the browser's too: its menu, the page before this one, the address bar.
      if (event.altKey) event.preventDefault();
    } else if (event.target === this.canvas && this.input?.key(code)) event.preventDefault();
  }
}

function isAlt(code: string): boolean {
  return code.startsWith("Alt");
}

/** Up to this many wounds are drawn one dot each; more would wrap into rows, so they are drawn as a bar. */
const MOST_WOUND_DOTS = 6;

/**
 * A fighter's wounds: a few as dots, full for those left and hollow for those lost; many (Warcry's 8 to 30)
 * as the number left beside a bar filled as far as they go. Both are drawn shapes, so no font can change them.
 */
export function woundMeter(left: number, total: number, className = "wound-dots"): HTMLElement {
  const label = { role: "img", "aria-label": `${left} of ${total} wounds` };
  if (total <= MOST_WOUND_DOTS) {
    const dots = Array.from({ length: total }, (_, index) => el("span", { className: index < left ? "wound-dot" : "wound-dot lost" }));
    return el("span", { className, attrs: label }, ...dots);
  }
  const fill = el("span", { className: "wound-fill" });
  fill.style.width = `${(100 * Math.max(0, left)) / total}%`;
  return el("span", { className, attrs: label }, el("span", { className: "wound-count" }, String(left)), el("span", { className: "wound-bar" }, fill));
}
