import type { BattleFighter } from "../../domain/battle/battleState";
import type { Point } from "../../domain/battle/point";
import type { Skirmish } from "../../application/battle/skirmish";
import type { SkirmishIntent } from "../../application/battle/skirmishIntent";
import type { ChoiceModel, FighterCardModel, RecruitCardModel, SideModel, SkirmishViewModel } from "../../application/battle/skirmishModel";
import type { SkirmishView } from "../../application/battle/skirmishView";
import { el } from "../dom/elements";
import type { ArtStyle } from "./babylon/artStyle";
import { BattleStage } from "./babylon/battleStage";
import type { EngineFactory, StageLooks } from "./babylon/battleStage";
import type { ReadModel } from "./babylon/modelLibrary";
import { SIDE_COLOURS } from "./babylon/markers";
import type { FighterFigure } from "./fighterFigure";
import { figureOf } from "./fighterFigure";
import { BattleViewport, woundMeter } from "./battleViewport";
import type { ModelUrl } from "./modelCatalogue";
import { ChoiceTray } from "./choiceTray";
import { StylePicker } from "./stylePicker";
import "../dom/styles.css";
import "./skirmish.css";

/**
 * The skirmish screen: the 3D battlefield filling the window, with a bar on top that picks the board,
 * a panel for each side, a line saying what clicking does, and name tags over chosen fighters.
 */
export class SkirmishScreen implements SkirmishView {
  private readonly element: HTMLElement;
  private readonly viewport: BattleViewport<BattleStage>;
  private readonly sections = new Map<string, { key: string; node: HTMLElement }>();
  private readonly slots: Record<"bar" | "first" | "second" | "hint" | "banner", HTMLElement>;
  /** Takes clicks on the board in place of choosing and ordering fighters, while set: a tool that puts things down. */
  boardTool: ((at: Point) => void) | null = null;
  /** How fast the battle runs against real time. */
  timeScale = 1;
  private readonly modelUrl: ModelUrl;
  private readonly figures = new Map<string, FighterFigure | null>();
  private readonly lookSlot: HTMLElement;
  private readonly boards = new ChoiceTray({ label: "Board", title: "Fight on another board", trayLabel: "Boards" }, "board-picker");
  private skirmish: Skirmish | null = null;
  private stopListening: (() => void) | null = null;
  private readonly backAddress: string;

  /** The back link leads to backAddress: the page the player came from, such as their camp, or else the title screen. */
  constructor(root: HTMLElement, makeEngine: EngineFactory, read: ReadModel, modelUrl: ModelUrl, looks: StageLooks, backAddress = "./") {
    this.modelUrl = modelUrl;
    this.backAddress = backAddress;
    this.viewport = new BattleViewport(makeEngine, (engine) => new BattleStage(engine, read, modelUrl, looks));
    this.slots = {
      bar: el("div", { className: "skirmish-bar-slot" }),
      first: el("div", { className: "side-slot first" }),
      second: el("div", { className: "side-slot second" }),
      hint: el("div", { className: "skirmish-hint-slot" }),
      banner: el("div", { className: "skirmish-banner-slot" }),
    };
    // The bar is drawn again whenever what it shows changes; the pickers of the board and the look move into each new bar, keeping their state.
    this.lookSlot = el("div", { className: "skirmish-look-slot" });
    const { canvas, tags, frameRate } = this.viewport;
    this.element = el("div", { className: "skirmish", attrs: { "data-state": "loading" } }, canvas, tags, this.slots.bar, this.slots.first, this.slots.second, this.slots.hint, this.slots.banner, frameRate);
    root.append(this.element);
    this.viewport.attach({
      click: (x, y, add) => this.clickAt(x, y, add),
      key: (code) => this.key(code),
    });
  }

  /** The 3D board, for tools that change how it is shown. */
  get stage(): BattleStage {
    return this.viewport.stage;
  }

  /** Starts drawing this skirmish and passing it what the player does. */
  connect(skirmish: Skirmish): void {
    this.skirmish = skirmish;
    this.stopListening = skirmish.listen((event) => {
      if (event.type === "bombed") this.stage.blast(event.at);
    });
    const engine = this.viewport.engine;
    engine.runRenderLoop(() => this.frame(engine.getDeltaTime() / 1000));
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
    this.boards.close();
    this.viewport.dispose();
    this.element.remove();
  }

  /** One frame: the battle moves on, the camera follows held keys, the board is drawn and the tags follow their fighters. */
  frame(seconds: number): void {
    this.viewport.tick(seconds);
    const skirmish = this.skirmish;
    if (!skirmish) return;
    skirmish.frame(seconds * this.timeScale);
    this.stage.draw({ state: skirmish.state, chosen: skirmish.selection, props: skirmish.props, sideIndex: (sideId) => skirmish.sideIndex(sideId), figureOf: (fighter) => this.figureOf(fighter) });
    this.placeTags(skirmish);
    this.stage.render();
    const state = this.stage.isReady ? "ready" : "loading";
    if (this.element.getAttribute("data-state") !== state) this.element.setAttribute("data-state", state);
  }

  private useStyle(style: ArtStyle): void {
    this.stage.useStyle(style);
    this.element.setAttribute("data-look", style.id);
  }

  private figureOf(fighter: BattleFighter): FighterFigure | null {
    const skirmish = this.skirmish as Skirmish;
    const key = `${skirmish.state.sides.find((side) => side.id === fighter.sideId)?.warbandTypeId}/${fighter.recruitId}`;
    if (!this.figures.has(key)) {
      const look = skirmish.lookOf(fighter);
      this.figures.set(key, look ? figureOf(look, this.modelUrl, (partId) => skirmish.parts.find((part) => part.id === partId)?.fit ?? null) : null);
    }
    return this.figures.get(key) ?? null;
  }

  private emit(intent: SkirmishIntent): void {
    this.skirmish?.handle(intent);
  }

  /** Escape lets the chosen fighters go; Space starts or pauses the battle. */
  private key(code: string): boolean {
    if (code === "Escape") this.emit({ type: "deselect" });
    if (code !== "Space") return false;
    this.emit({ type: "togglePause" });
    return true;
  }

  private clickAt(x: number, y: number, add: boolean): void {
    const skirmish = this.skirmish;
    if (!skirmish) return;
    if (this.boardTool) {
      const ground = this.stage.groundPoint(x, y, this.viewport.width, this.viewport.height);
      if (ground) this.boardTool(ground);
      return;
    }
    const picked = this.stage.pick(x, y, this.viewport.width, this.viewport.height, skirmish.state.fighters);
    if (!picked) return;
    if ("fighterId" in picked) this.emit({ type: "pointAtFighter", fighterId: picked.fighterId, add });
    else this.emit({ type: "pointAtGround", at: picked.ground });
  }

  private placeTags(skirmish: Skirmish): void {
    const chosen = skirmish.state.fighters.filter((fighter) => skirmish.selection.has(fighter.id));
    this.viewport.placeTags(chosen, (fighter) => `${fighter.name} ${fighter.woundsLeft}/${fighter.wounds}`, (fighter) => [`${fighter.name} `, woundMeter(fighter.woundsLeft, fighter.wounds)]);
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
    this.boards.show(model.terrains.find((terrain) => terrain.chosen)?.label ?? "", model.terrains.map((terrain) => this.boardChoice(terrain)));
    return el(
      "header",
      { className: "skirmish-bar" },
      el("a", { className: "back-link", attrs: { href: this.backAddress } }, "‹ Back"),
      el("span", { className: "skirmish-title" }, "Skirmish"),
      this.boards.element,
      this.button("New board", model.newBoard, "plain-button"),
      this.lookSlot,
      el("span", { className: "grow" }),
      this.choice(model.bomb, "bomb-button"),
      this.button(model.pauseLabel, model.togglePause, `fight-button${model.paused ? "" : " running"}`),
    );
  }

  private boardChoice(terrain: ChoiceModel): HTMLElement {
    const choice = this.choice(terrain, "terrain-choice");
    choice.addEventListener("click", () => this.boards.close());
    return choice;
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
      woundMeter(fighter.woundsLeft, fighter.wounds, "chip-wounds"),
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
