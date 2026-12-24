import type { BattleFighter } from "../../domain/battle/battleState";
import { el } from "../dom/elements";
import type { EngineFactory } from "./babylon/battleStage";
import { retireEngine } from "./babylon/retireEngine";
import type { BoardStage } from "./boardStage";
import { FrameRateMeter } from "./frameRate";
import type { FrameRateReading } from "./frameRate";

/** How far a press may move and still count as a click rather than turning the camera, in pixels. */
const CLICK_SLOP = 6;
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
  private press: { x: number; y: number } | null = null;
  private input: BoardInput | null = null;

  constructor(makeEngine: EngineFactory, makeStage: StageFactory<Stage>) {
    this.canvas = el("canvas", { className: "skirmish-canvas", attrs: { "data-testid": "battlefield", tabindex: "0" } });
    this.tags = el("div", { className: "skirmish-tags" });
    this.frameRate = el("div", { className: "frame-rate", attrs: { "data-testid": "frame-rate", title: "Frame rate" } });
    this.engine = makeEngine(this.canvas);
    this.shown = makeStage(this.engine);
    const View = this.canvas.ownerDocument.defaultView;
    this.resizes = View && "ResizeObserver" in View ? new View.ResizeObserver(() => this.engine.resize()) : null;
    this.resizes?.observe(this.canvas);
    this.listen();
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

  /** Clicks on the board are passed on; a press that drags turns the camera instead, and so does a second finger, wherever it lands. */
  private listen(): void {
    this.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    this.canvas.addEventListener("pointerdown", (event) => {
      this.press = event.isPrimary ? { x: event.offsetX, y: event.offsetY } : null;
    });
    this.canvas.addEventListener("pointerup", (event) => {
      const press = this.press;
      this.press = null;
      if (!press || Math.hypot(event.offsetX - press.x, event.offsetY - press.y) > CLICK_SLOP) return;
      this.input?.click(event.offsetX, event.offsetY, event.shiftKey);
    });
    this.canvas.addEventListener("keydown", (event) => {
      if (event.code in CAMERA_KEYS) {
        this.held.add(event.code);
        this.pressed.add(event.code);
      } else if (this.input?.key(event.code)) event.preventDefault();
    });
    this.canvas.addEventListener("keyup", (event) => this.held.delete(event.code));
    this.canvas.addEventListener("blur", () => this.held.clear());
  }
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
