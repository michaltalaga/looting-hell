import type { BattleFighter } from "../../domain/battle/battleState";
import type { Point } from "../../domain/battle/point";
import type { Skirmish } from "../../application/battle/skirmish";
import type { SkirmishIntent } from "../../application/battle/skirmishIntent";
import type { ChoiceModel, FighterCardModel, RecruitCardModel, SideModel, SkirmishViewModel } from "../../application/battle/skirmishModel";
import type { SkirmishView } from "../../application/battle/skirmishView";
import { el } from "../dom/elements";
import type { ArtStyle } from "../../domain/model/artStyle";
import { AS_MADE } from "../../domain/model/artStyle";
import { dressedIn, outfitIn } from "./artStyles";
import { BattleStage } from "./babylon/battleStage";
import type { EngineFactory, StageLooks } from "./babylon/battleStage";
import type { ReadModel } from "./babylon/modelLibrary";
import { SIDE_COLOURS } from "./babylon/markers";
import type { FighterFigure } from "./fighterFigure";
import { figureOf } from "./fighterFigure";
import { FrameRateMeter } from "./frameRate";
import type { FrameRateReading } from "./frameRate";
import type { ModelUrl } from "./modelCatalogue";
import { StylePicker } from "./stylePicker";
import "../dom/styles.css";
import "./skirmish.css";

/** How far a press may move and still count as a click rather than turning the camera, in pixels. */
const CLICK_SLOP = 6;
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

/**
 * The skirmish screen: the 3D battlefield filling the window, with a bar of board choices on top,
 * a panel for each side, a line saying what clicking does, and name tags over chosen fighters.
 */
export class SkirmishScreen implements SkirmishView {
  private readonly element: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly tags: HTMLElement;
  private readonly sections = new Map<string, { key: string; node: HTMLElement }>();
  private readonly slots: Record<"bar" | "first" | "second" | "hint" | "banner", HTMLElement>;
  private readonly engine: ReturnType<EngineFactory>;
  private readonly resizes: ResizeObserver | null;
  /** The 3D board, for tools that change how it is shown. */
  readonly stage: BattleStage;
  /** Takes clicks on the board in place of choosing and ordering fighters, while set: a tool that puts things down. */
  boardTool: ((at: Point) => void) | null = null;
  /** How fast the battle runs against real time. */
  timeScale = 1;
  private readonly modelUrl: ModelUrl;
  private readonly figures = new Map<string, FighterFigure | null>();
  private style: ArtStyle = AS_MADE;
  private readonly frameRate: HTMLElement;
  private readonly lookSlot: HTMLElement;
  private readonly meter = new FrameRateMeter();
  private readonly held = new Set<string>();
  private skirmish: Skirmish | null = null;
  private stopListening: (() => void) | null = null;
  private press: { x: number; y: number; button: number } | null = null;
  private readonly backAddress: string;

  /** The back link leads to backAddress: the page the player came from, such as their camp, or else the title screen. */
  constructor(root: HTMLElement, makeEngine: EngineFactory, read: ReadModel, modelUrl: ModelUrl, looks: StageLooks, backAddress = "./") {
    this.modelUrl = modelUrl;
    this.backAddress = backAddress;
    this.canvas = el("canvas", { className: "skirmish-canvas", attrs: { "data-testid": "battlefield", tabindex: "0" } });
    this.tags = el("div", { className: "skirmish-tags" });
    this.slots = {
      bar: el("div", { className: "skirmish-bar-slot" }),
      first: el("div", { className: "side-slot first" }),
      second: el("div", { className: "side-slot second" }),
      hint: el("div", { className: "skirmish-hint-slot" }),
      banner: el("div", { className: "skirmish-banner-slot" }),
    };
    this.frameRate = el("div", { className: "frame-rate", attrs: { "data-testid": "frame-rate", title: "Frame rate" } });
    // The bar is drawn again whenever what it shows changes; the look's picker moves into each new bar, keeping its state.
    this.lookSlot = el("div", { className: "skirmish-look-slot" });
    this.element = el("div", { className: "skirmish", attrs: { "data-state": "loading" } }, this.canvas, this.tags, this.slots.bar, this.slots.first, this.slots.second, this.slots.hint, this.slots.banner, this.frameRate);
    root.append(this.element);
    this.engine = makeEngine(this.canvas);
    this.stage = new BattleStage(this.engine, read, modelUrl, looks);
    const View = root.ownerDocument.defaultView;
    this.resizes = View && "ResizeObserver" in View ? new View.ResizeObserver(() => this.engine.resize()) : null;
    this.resizes?.observe(this.canvas);
    this.listen();
  }

  /** Starts drawing this skirmish and passing it what the player does. */
  connect(skirmish: Skirmish): void {
    this.skirmish = skirmish;
    this.stopListening = skirmish.listen((event) => {
      if (event.type === "bombed") this.stage.blast(event.at);
    });
    this.engine.runRenderLoop(() => this.frame(this.engine.getDeltaTime() / 1000));
  }

  /** Offers these looks for the battlefield, drawn in the one given to start with; `remember` keeps the player's choice. */
  offerStyles(styles: readonly ArtStyle[], start: ArtStyle, remember: (id: string) => void): void {
    this.useStyle(start);
    const picker = new StylePicker(styles, start.id, (id) => {
      const style = styles.find((each) => each.id === id);
      if (!style) return;
      this.useStyle(style);
      remember(id);
    });
    this.lookSlot.replaceChildren(picker.element);
  }

  show(model: SkirmishViewModel): void {
    this.put("bar", JSON.stringify([model.terrains, model.pauseLabel, model.bomb.chosen]), () => this.bar(model));
    this.element.classList.toggle("bombing", model.bomb.chosen);
    for (const side of model.sides) this.put(side.index === 0 ? "first" : "second", JSON.stringify(side), () => this.sidePanel(side));
    this.put("hint", JSON.stringify([model.hint, model.notice]), () => el("p", { className: `skirmish-hint${model.notice ? " notice" : ""}`, attrs: { "data-testid": "hint", role: "status" } }, model.notice ?? model.hint));
    this.put("banner", model.banner ?? "", () => el("div", { className: model.banner ? "skirmish-banner" : "skirmish-banner hidden", attrs: { "data-testid": "banner" } }, model.banner ?? ""));
  }

  dispose(): void {
    this.stopListening?.();
    this.resizes?.disconnect();
    this.engine.stopRenderLoop();
    this.stage.dispose();
    this.engine.dispose();
    this.element.remove();
  }

  /** One frame: the battle moves on, the camera follows held keys, the board is drawn and the tags follow their fighters. */
  frame(seconds: number): void {
    const reading = this.meter.tick(seconds);
    if (reading) this.showFrameRate(reading);
    const skirmish = this.skirmish;
    if (!skirmish) return;
    for (const key of this.held) this.moveCamera(CAMERA_KEYS[key] ?? {}, seconds);
    skirmish.frame(seconds * this.timeScale);
    this.stage.draw({ state: skirmish.state, chosen: skirmish.selection, props: skirmish.props, sideIndex: (sideId) => skirmish.sideIndex(sideId), figureOf: (fighter) => this.figureOf(fighter) });
    this.placeTags(skirmish);
    this.stage.render();
    const state = this.stage.isReady ? "ready" : "loading";
    if (this.element.getAttribute("data-state") !== state) this.element.setAttribute("data-state", state);
  }

  private useStyle(style: ArtStyle): void {
    this.style = style;
    // Fighters are dressed in the style's colours: each is worked out again when next drawn.
    this.figures.clear();
    this.stage.useStyle(style);
    this.element.setAttribute("data-look", style.id);
  }

  private showFrameRate({ perSecond, frameMs }: FrameRateReading): void {
    this.frameRate.replaceChildren(el("strong", {}, `${Math.round(perSecond)} FPS`), el("span", {}, `${frameMs.toFixed(1)} ms`));
  }

  private moveCamera({ right = 0, forward = 0, turn = 0, zoom = 0 }: CameraMove, seconds: number): void {
    this.stage.pan(right * PAN_SPEED * seconds, forward * PAN_SPEED * seconds);
    this.stage.turn(turn * TURN_SPEED * seconds);
    this.stage.zoom(zoom * ZOOM_SPEED * seconds);
  }

  private figureOf(fighter: BattleFighter): FighterFigure | null {
    const skirmish = this.skirmish as Skirmish;
    const warband = skirmish.state.sides.find((side) => side.id === fighter.sideId)?.warbandTypeId ?? "";
    const key = `${warband}/${fighter.recruitId}`;
    if (!this.figures.has(key)) {
      const look = skirmish.lookOf(fighter);
      const dressed = look ? dressedIn(look, outfitIn(this.style, warband, fighter.recruitId)) : null;
      this.figures.set(key, dressed ? figureOf(dressed, this.modelUrl, (partId) => skirmish.parts.find((part) => part.id === partId)?.fit ?? null) : null);
    }
    return this.figures.get(key) ?? null;
  }

  private emit(intent: SkirmishIntent): void {
    this.skirmish?.handle(intent);
  }

  /** Clicks on the board pick a fighter or a spot; a press that drags turns the camera instead. */
  private listen(): void {
    this.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    this.canvas.addEventListener("pointerdown", (event) => {
      this.press = { x: event.offsetX, y: event.offsetY, button: event.button };
    });
    this.canvas.addEventListener("pointerup", (event) => {
      const press = this.press;
      this.press = null;
      if (!press || Math.hypot(event.offsetX - press.x, event.offsetY - press.y) > CLICK_SLOP) return;
      this.clickAt(event.offsetX, event.offsetY, event.shiftKey);
    });
    this.canvas.addEventListener("keydown", (event) => {
      if (event.code in CAMERA_KEYS) this.held.add(event.code);
      if (event.code === "Escape") this.emit({ type: "deselect" });
      if (event.code === "Space") {
        event.preventDefault();
        this.emit({ type: "togglePause" });
      }
    });
    this.canvas.addEventListener("keyup", (event) => this.held.delete(event.code));
    this.canvas.addEventListener("blur", () => this.held.clear());
  }

  private clickAt(x: number, y: number, add: boolean): void {
    const skirmish = this.skirmish;
    if (!skirmish) return;
    if (this.boardTool) {
      const ground = this.stage.groundPoint(x, y, this.canvas.clientWidth, this.canvas.clientHeight);
      if (ground) this.boardTool(ground);
      return;
    }
    const picked = this.stage.pick(x, y, this.canvas.clientWidth, this.canvas.clientHeight, skirmish.state.fighters);
    if (!picked) return;
    if ("fighterId" in picked) this.emit({ type: "pointAtFighter", fighterId: picked.fighterId, add });
    else this.emit({ type: "pointAtGround", at: picked.ground });
  }

  private placeTags(skirmish: Skirmish): void {
    const chosen = skirmish.state.fighters.filter((fighter) => skirmish.selection.has(fighter.id));
    const spots = this.stage.screenSpots(chosen, this.canvas.clientWidth, this.canvas.clientHeight);
    while (this.tags.children.length > spots.length) this.tags.lastElementChild?.remove();
    spots.forEach((spot, index) => {
      const fighter = chosen[index] as BattleFighter;
      let tag = this.tags.children[index] as HTMLElement | undefined;
      if (!tag) tag = this.tags.appendChild(el("span", { className: "fighter-tag", attrs: { "data-testid": "fighter-tag" } }));
      const shown = `${fighter.name} ${fighter.woundsLeft}/${fighter.wounds}`;
      if (tag.dataset["shown"] !== shown) {
        tag.dataset["shown"] = shown;
        tag.replaceChildren(`${fighter.name} `, woundDots(fighter.woundsLeft, fighter.wounds));
      }
      tag.dataset["fighter"] = fighter.id;
      tag.style.left = `${spot.x}px`;
      tag.style.top = `${spot.y}px`;
    });
  }

  /** Swaps a part of the panels only when what it shows changed, so a click is never lost to a redraw. */
  private put(slot: keyof SkirmishScreen["slots"], key: string, draw: () => HTMLElement): void {
    const current = this.sections.get(slot);
    if (current?.key === key) return;
    const node = draw();
    this.slots[slot].replaceChildren(node);
    this.sections.set(slot, { key, node });
  }

  private bar(model: SkirmishViewModel): HTMLElement {
    return el(
      "header",
      { className: "skirmish-bar" },
      el("a", { className: "back-link", attrs: { href: this.backAddress } }, "‹ Back"),
      el("span", { className: "skirmish-title" }, "Skirmish"),
      el("nav", { className: "terrain-choices", attrs: { "aria-label": "Board" } }, ...model.terrains.map((choice) => this.choice(choice, "terrain-choice"))),
      this.button("New board", model.newBoard, "plain-button"),
      this.lookSlot,
      el("span", { className: "grow" }),
      this.choice(model.bomb, "bomb-button"),
      this.button(model.pauseLabel, model.togglePause, `fight-button${model.paused ? "" : " running"}`),
    );
  }

  private sidePanel(side: SideModel): HTMLElement {
    const colour = SIDE_COLOURS[side.index % SIDE_COLOURS.length] as string;
    return el(
      "section",
      { className: "side-panel", attrs: { "data-side": side.id, "aria-label": `${side.title} side`, style: `--side: ${colour}` } },
      el("div", { className: "side-head" }, el("span", { className: "side-crest", attrs: { "aria-hidden": "true" } }), el("div", { className: "stack" }, el("span", { className: "side-title" }, side.title), el("span", { className: "side-warband" }, side.warbandName))),
      el("div", { className: "segmented", attrs: { role: "group", "aria-label": `${side.title} commanded by` } }, ...side.commanders.map((choice) => this.choice(choice, "segment"))),
      el("div", { className: "segmented", attrs: { role: "group", "aria-label": `${side.title} warband` } }, ...side.warbands.map((choice) => this.choice(choice, "segment"))),
      el("h3", { className: "panel-heading" }, "Set down"),
      el("div", { className: "recruit-cards" }, ...side.recruits.map((recruit) => this.recruitCard(recruit))),
      el("div", { className: "spread" }, el("h3", { className: "panel-heading" }, "On the field"), el("span", { className: "side-count", attrs: { "data-testid": `${side.id}-count` } }, side.standingLabel)),
      el("div", { className: "fighter-chips" }, ...side.fighters.map((fighter) => this.fighterChip(fighter))),
      el("div", { className: "side-actions" }, side.selectAll ? this.button("Choose all", side.selectAll, "plain-button") : null, side.fighters.length > 0 ? this.button("Clear", side.clear, "plain-button") : null),
    );
  }

  private recruitCard(recruit: RecruitCardModel): HTMLElement {
    return el(
      "button",
      { className: "recruit-card", attrs: { type: "button", title: `Set down a ${recruit.name}` }, onClick: () => this.emit(recruit.intent) },
      el("span", { className: "recruit-name" }, recruit.name),
      el("span", { className: "recruit-stats" }, ...recruit.stats.map((stat) => el("span", { className: "stat-pip", attrs: { title: stat.label } }, el("span", { className: "stat-letter" }, stat.label.slice(0, 1)), String(stat.value)))),
    );
  }

  private fighterChip(fighter: FighterCardModel): HTMLElement {
    const chip = el(
      "button",
      { className: `fighter-chip activity-${fighter.activity}${fighter.chosen ? " chosen" : ""}`, attrs: { type: "button", title: fighter.kind, "data-fighter": fighter.id, "aria-pressed": String(fighter.chosen) } },
      el("span", { className: "chip-name" }, fighter.name),
      woundDots(fighter.woundsLeft, fighter.wounds, "chip-wounds"),
      el("span", { className: "chip-doing" }, fighter.doing),
    );
    chip.addEventListener("click", (event) => this.emit({ ...fighter.intent, add: event.shiftKey } as SkirmishIntent));
    return chip;
  }

  private choice(choice: ChoiceModel, className: string): HTMLElement {
    return el("button", { className: `${className}${choice.chosen ? " chosen" : ""}`, attrs: { type: "button", "aria-pressed": String(choice.chosen) }, onClick: () => this.emit(choice.intent) }, choice.label);
  }

  private button(label: string, intent: SkirmishIntent, className: string): HTMLElement {
    return el("button", { className, attrs: { type: "button" }, onClick: () => this.emit(intent) }, label);
  }
}

/** A fighter's wounds as dots, full for those left and hollow for those lost: drawn shapes, so no font can change them. */
function woundDots(left: number, total: number, className = "wound-dots"): HTMLElement {
  const dots = Array.from({ length: total }, (_, index) => el("span", { className: index < left ? "wound-dot" : "wound-dot lost" }));
  return el("span", { className, attrs: { role: "img", "aria-label": `${left} of ${total} wounds` } }, ...dots);
}
