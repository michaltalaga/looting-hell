import type { BattleFighter, BattleFighterId } from "../../domain/battle/battleState";
import { hearHeldKeys, HeldKeys, movesCamera } from "../dom/cameraKeys";
import type { CameraMove } from "../dom/cameraKeys";
import { listenForClicks, restingMouse, RIGHT_BUTTON } from "../dom/clicks";
import type { PointerPlace } from "../dom/dragging";
import { listenForDrags } from "../dom/dragging";
import { coverSpots } from "../dom/coverings";
import { el } from "../dom/elements";
import type { EngineFactory } from "./babylon/battleStage";
import { retireEngine } from "./babylon/retireEngine";
import { BoardHand } from "./boardHand";
import type { Picture } from "./clearPart";
import { clearPart } from "./clearPart";
import type { BoardStage, Placed } from "./boardStage";
import { FrameRateMeter } from "./frameRate";
import type { FrameRateReading } from "./frameRate";
import type { BoxInput } from "./pickBox";
import { PickBox } from "./pickBox";
import { signPlace } from "./signPlace";

const MS_PER_SECOND = 1000;
/** How fast held keys move the camera: its aim in metres a second, its turn in radians a second, its zoom in steps a second (see BattleStage.zoom). */
const PAN_SPEED = 14;
const TURN_SPEED = 1.6;
const ZOOM_SPEED = 1.2;

/** A key pressed on the board, and whether Shift was held with it, or Ctrl, which is Command on a Mac. */
export interface KeyPress {
  readonly code: string;
  readonly shift: boolean;
  readonly ctrl: boolean;
}

/** What the player does on the board, beyond moving the camera; where it takes boxes, one is drawn with Shift held. */
export interface BoardInput extends Partial<BoxInput> {
  /** A press that didn't drag, at these canvas pixels, with Shift held or not. */
  click(x: number, y: number, add: boolean): void;
  /** A press of the right button that didn't drag, anywhere on the board. */
  letGo?(): void;
  /** A key the camera doesn't use was pressed on the board, or any with Ctrl; true when it was used, so the page doesn't act on it too. */
  key(press: KeyPress): boolean;
  /** The wheel was turned a step up, or down, with no key held; without this, it goes nearer as it does with Ctrl held. */
  climb?(way: 1 | -1): void;
  /** The player goes nearer or further, by the wheel or with two fingers. */
  nears?(): void;
  /** Keys that do something for as long as they are down, which the screen asks about (see `isHeld`). */
  readonly holdable: readonly string[];
}

/** What tags over fighters say, and who stands out among them. */
export interface FighterTags {
  /** What a tag shows, in words that change whenever it is to be made anew. */
  readonly shown: (fighter: BattleFighter) => string;
  readonly label: (fighter: BattleFighter) => readonly (Node | string)[];
  /** The colour the tag of one whose move it is stands out in; null for anybody else. */
  readonly active: (fighter: BattleFighter) => string | null;
}

/** Words over a spot of the board; `shown` changes whenever they are to be made anew. */
export interface PlacedSign extends Placed {
  readonly shown: string;
  readonly label: () => readonly (Node | string)[];
  /** What kind of sign it is, which its looks go by. */
  readonly kind: string;
  /** Whether it waits at the picture's edge, pointing there, while its spot is out of sight; else it shows only over it. */
  readonly pointsThere: boolean;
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
  /** The light on whoever is pointed at, to lie right over the board. */
  readonly light: HTMLElement;
  readonly frameRate: HTMLElement;
  /** The box being drawn on the board, to lie over it. */
  readonly box: HTMLElement;
  readonly engine: ReturnType<EngineFactory>;
  private shown: Stage;
  private readonly resizes: ResizeObserver | null;
  private readonly meter = new FrameRateMeter();
  private readonly keys = new HeldKeys();
  private readonly hand: BoardHand;
  private readonly mouse: () => PointerPlace | null;
  private readonly names = el("div");
  private readonly signs = el("div");
  private readonly marks = el("div", { attrs: { "aria-hidden": "true" } });
  private readonly lit = el("div", { className: "covering", attrs: { "data-testid": "lit-fighter" } });
  private readonly stopListening: readonly (() => void)[];
  private input: BoardInput | null = null;

  /** `keysFrom` is where keys are heard: the board alone, or the whole page where nothing else needs them, so that they work after a click on a panel too. */
  constructor(makeEngine: EngineFactory, makeStage: StageFactory<Stage>, keysFrom?: GlobalEventHandlers) {
    this.canvas = el("canvas", { className: "battle-canvas", attrs: { "data-testid": "battlefield", tabindex: "0" } });
    this.tags = el("div", { className: "battle-tags" }, this.marks, this.names, this.signs);
    this.light = el("div", { className: "coverings", attrs: { "aria-hidden": "true" } }, this.lit);
    this.frameRate = el("div", { className: "frame-rate", attrs: { "data-testid": "frame-rate", title: "Frame rate" } });
    this.engine = makeEngine(this.canvas);
    this.shown = makeStage(this.engine);
    const View = this.canvas.ownerDocument.defaultView ?? window;
    this.resizes = "ResizeObserver" in View ? new View.ResizeObserver(() => this.engine.resize()) : null;
    this.resizes?.observe(this.canvas);
    this.hand = new BoardHand(this.canvas, () => this.shown, () => this.input?.nears?.());
    const box = new PickBox(this.canvas, () => this.input);
    this.box = box.element;
    this.mouse = restingMouse(this.canvas);
    listenForClicks(this.canvas, (event) => this.input?.click(event.offsetX, event.offsetY, event.shiftKey));
    listenForClicks(this.canvas, () => this.input?.letGo?.(), RIGHT_BUTTON);
    const listening = new AbortController();
    (keysFrom ?? this.canvas).addEventListener("keydown", (event) => this.keyDown(event), { signal: listening.signal });
    this.stopListening = [
      () => listening.abort(),
      listenForDrags(this.canvas, this.hand, { boxing: box, climbing: { begins: () => this.input?.climb !== undefined, climb: (way) => this.input?.climb?.(way) } }),
      hearHeldKeys(this.keys, { view: View, from: keysFrom ?? this.canvas, holdable: () => this.input?.holdable ?? [] }),
    ];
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

  /** The board's picture with these panels over it, measured as it is asked for. */
  pictureUnder(panels: readonly Element[]): Picture {
    const { canvas, width, height } = this;
    const over = () => {
      const { left, top } = canvas.getBoundingClientRect();
      const boxes = panels.map((panel) => panel.getBoundingClientRect()).filter((box) => box.width > 0 && box.height > 0);
      return boxes.map((box) => ({ left: box.left - left, top: box.top - top, right: box.right - left, bottom: box.bottom - top }));
    };
    return { width, height, over, clear: () => clearPart({ left: 0, top: 0, right: width, bottom: height }, over()) };
  }

  /** Passes what the player does on the board to this input from now on. */
  attach(input: BoardInput): void {
    this.input = input;
  }

  /** What the player points at without pressing anything, in the canvas's pixels; null while they point at nothing on it. */
  get pointedAt(): PointerPlace | null {
    return this.mouse();
  }

  /** Whether this key, the camera's or one of the input's holdable ones, is down now. */
  isHeld(code: string): boolean {
    return this.keys.isHeld(code);
  }

  /** Calls `frame` before every picture from now on, with the seconds since the last one. */
  run(frame: (seconds: number) => void): void {
    // The canvas was made before the page laid it out: without its true size, the first frame would choose the camera's view for a small default one.
    this.engine.resize();
    this.engine.runRenderLoop(() => frame(this.engine.getDeltaTime() / MS_PER_SECOND));
  }

  /** A frame's upkeep before the battle moves on: the frame rate is counted and the camera follows held keys and the wheel. */
  tick(seconds: number): void {
    const reading = this.meter.tick(seconds);
    if (reading) this.showFrameRate(reading);
    const move = this.keys.takeMove();
    if (move) this.moveCamera(move, seconds);
    this.hand.tick(seconds);
  }

  /** Puts a tag over the head of each of these fighters. */
  placeTags(fighters: readonly BattleFighter[], { shown, label, active }: FighterTags): void {
    this.placeOver(this.names, fighters, "fighter-tag", (tag, fighter) => {
      say(tag, shown(fighter), () => label(fighter));
      const colour = active(fighter);
      tag.classList.toggle("active", colour !== null);
      tag.style.setProperty("--side", colour);
    });
  }

  /** Points at each of these fighters from over their head, with no word of who they are. */
  placeMarks(fighters: readonly BattleFighter[]): void {
    this.placeOver(this.marks, fighters, "fighter-mark");
  }

  /** Says each of these over its spot of the board; those that point there do so from the edge of what these panels leave clear while the spot is out of sight. */
  placeSigns(signs: readonly PlacedSign[], panels: readonly Element[]): void {
    const picture = this.pictureUnder(panels);
    const placed = signs.map((sign) => ({ sign, place: signPlace(sign, this.stage, picture) })).filter(({ sign, place }) => sign.pointsThere || "stalk" in place);
    while (this.signs.children.length > placed.length) this.signs.lastElementChild?.remove();
    placed.forEach(({ sign, place }, index) => {
      const tag = tagIn(this.signs, index, "board-sign");
      if (tag.dataset["testid"] !== sign.kind) {
        tag.className = `board-sign ${sign.kind}`;
        tag.dataset["testid"] = sign.kind;
      }
      say(tag, sign.shown, sign.label);
      standAt(tag, sign.id, place);
      tag.classList.toggle("beyond", "points" in place);
      if ("points" in place) tag.style.setProperty("--points", `${place.points}rad`);
      else tag.style.setProperty("--stalk", `${place.stalk}px`);
    });
  }

  /** Whose sign is at this spot of the canvas, by its id; null for none. It stands clear of whoever crowds round what it is over, so a click on it is one on that. */
  signAt(x: number, y: number): string | null {
    const { left, top } = this.canvas.getBoundingClientRect();
    const isOver = (box: DOMRect) => x + left >= box.left && x + left <= box.right && y + top >= box.top && y + top <= box.bottom;
    return ([...this.signs.children] as HTMLElement[]).findLast((sign) => isOver(sign.getBoundingClientRect()))?.dataset["fighter"] ?? null;
  }

  private placeOver(place: HTMLElement, fighters: readonly BattleFighter[], kind: string, dress?: (tag: HTMLElement, fighter: BattleFighter) => void): void {
    const spots = this.stage.screenSpots(fighters, this.width, this.height);
    while (place.children.length > spots.length) place.lastElementChild?.remove();
    spots.forEach((spot, index) => {
      const fighter = fighters[index] as BattleFighter;
      const tag = tagIn(place, index, kind);
      dress?.(tag, fighter);
      standAt(tag, fighter.id, spot);
    });
  }

  /** Lights up this fighter in this colour, as they are drawn now, and nobody else; nobody for null. */
  lightUp(fighterId: BattleFighterId | null, colour = ""): void {
    const isLit = coverSpots(this.lit, fighterId === null ? [] : this.stage.spotsOver(fighterId, this.width, this.height));
    this.lit.classList.toggle("pointed", isLit);
    this.lit.style.setProperty("--glow", colour);
  }

  dispose(): void {
    for (const stop of this.stopListening) stop();
    this.resizes?.disconnect();
    retireEngine(this.engine, () => this.stage.dispose());
  }

  private showFrameRate({ perSecond, frameMs }: FrameRateReading): void {
    this.frameRate.replaceChildren(el("strong", {}, `${Math.round(perSecond)} FPS`), el("span", {}, `${frameMs.toFixed(1)} ms`));
  }

  private moveCamera({ right, forward, turn, zoom }: CameraMove, seconds: number): void {
    this.stage.pan(right * PAN_SPEED * seconds, forward * PAN_SPEED * seconds);
    this.stage.turn(turn * TURN_SPEED * seconds);
    this.stage.zoom(zoom * ZOOM_SPEED * seconds);
  }

  /** A key that isn't one to hold is passed on, pressed on the board or while nothing on the page has the keys; Escape wherever they are, as no button has a use for it. */
  private keyDown(event: KeyboardEvent): void {
    const { code, target, shiftKey: shift, altKey, ctrlKey, metaKey } = event;
    if (code !== "Escape" && target !== this.canvas && target !== this.canvas.ownerDocument.body) return;
    const ctrl = ctrlKey || metaKey;
    // Ctrl with Alt is how Windows tells of AltGr, which types letters.
    if (ctrl ? altKey : movesCamera(code) || this.input?.holdable.includes(code)) return;
    if (this.input?.key({ code, shift, ctrl })) event.preventDefault();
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

/** The tag of this number in a place, made when it is first asked for. */
function tagIn(place: HTMLElement, index: number, kind: string): HTMLElement {
  return (place.children[index] as HTMLElement | undefined) ?? place.appendChild(el("span", { className: kind, attrs: { "data-testid": kind } }));
}

/** Moves a tag to a spot of the picture, and notes whose it is. */
function standAt(tag: HTMLElement, id: string, { x, y }: { readonly x: number; readonly y: number }): void {
  tag.dataset["fighter"] = id;
  tag.style.left = `${x}px`;
  tag.style.top = `${y}px`;
}

/** Puts words on a tag, made anew only when what they say changes. */
function say(tag: HTMLElement, shown: string, label: () => readonly (Node | string)[]): void {
  if (tag.dataset["shown"] === shown) return;
  tag.dataset["shown"] = shown;
  tag.replaceChildren(...label());
}
