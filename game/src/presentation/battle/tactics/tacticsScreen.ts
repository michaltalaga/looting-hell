import type { Aim, TacticalBattle } from "../../../application/battle/tactics/tacticalBattle";
import type { BattleHistoryModel } from "../../../application/battle/tactics/battleHistory";
import type { BoardIntent, TacticalIntent } from "../../../application/battle/tactics/tacticalIntent";
import type { TacticalBanner, TacticalViewModel } from "../../../application/battle/tactics/tacticalModel";
import type { TacticalView } from "../../../application/battle/tactics/tacticalView";
import type { BattleFighter, BattleFighterId, BattleState } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { Board } from "../../../domain/battle/board";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { PartDefinition } from "../../../domain/model/look";
import type { Unsubscribe } from "../../../domain/ports/eventBus";
import { adminTools, forAdmin } from "../../dom/adminTools";
import { SHOWS_MORE } from "../../dom/cameraKeys";
import { actionButton, bareActionButton, el } from "../../dom/elements";
import type { EngineFactory } from "../babylon/battleStage";
import type { KeyPress } from "../battleViewport";
import { BattleViewport, woundMeter } from "../battleViewport";
import type { BoardLook } from "../boardLook";
import type { GridStage } from "../boardStage";
import type { EndingScript } from "../ending/battleEnding";
import { BattleEnding } from "../ending/battleEnding";
import { EyeOnChosen } from "../eyeOnChosen";
import type { FighterFigure } from "../fighterFigure";
import { sideLight } from "../footLight";
import { ShownStorey, turnsOf } from "../shownStorey";
import { GROUND_IN_VIEW } from "../storeysInView";
import type { CanvasBox } from "../pickBox";
import type { OpeningScript } from "../opening/battleOpening";
import { BattleOpening } from "../opening/battleOpening";
import { FightSign } from "../opening/fightSign";
import { StylePicker } from "../stylePicker";
import { BattleHistoryTray } from "./battleHistoryTray";
import { EndTray } from "./endTray";
import { FighterPortraits } from "./fighterPortraits";
import type { PortraitsHost, PortraitsOf } from "./fighterPortraits";
import { storeyArrow, StoreyPicker } from "./storeyPicker";
import { WalkingSign } from "./walkingSign";
import "../../dom/styles.css";
import "../../dom/uiKit.css";
import "../battleScreen.css";
import "./tactics.css";

const PERCENT = 100;

/** What a turn-based battle's screen draws besides the battle: its grid, and the scenery and parts its models need. */
export interface TacticsScene {
  readonly battle: TacticalBattle;
  readonly space: GridSpace;
  readonly props: readonly PropDefinition[];
  readonly parts: readonly PartDefinition[];
  /** Whoever follows the battle frame by frame as the player sees it, such as its footsteps. */
  readonly follow?: (shown: BattleState) => void;
}

/**
 * The turn-based battle's screen: the 3D board with its hexes filling the window, a bar with the round
 * and the actions of the moment, a panel of the player's fighters, a line saying what clicking does,
 * and a banner when the battle is over. It may open with a splash, which the panels wait for, and end with another, which the banner waits for.
 */
export class TacticsScreen implements TacticalView {
  private readonly element: HTMLElement;
  private readonly viewport: BattleViewport<GridStage>;
  private readonly slots: Record<"bar" | "hint" | "banner", HTMLElement>;
  private readonly drawn = new Map<string, string>();
  private readonly figures = new Map<string, FighterFigure | null>();
  private readonly lookSlot: HTMLElement;
  private readonly optionsSlot: HTMLElement;
  private readonly adminSlot: HTMLElement;
  private readonly endTray = new EndTray((intent) => this.emit(intent));
  private readonly history = new BattleHistoryTray();
  private readonly eye = new EyeOnChosen();
  private readonly shownStorey = new ShownStorey();
  private readonly storeyPicker = new StoreyPicker((turned) => this.shownStorey.turnTo(turned));
  /** What of the board the last frame showed. */
  private storeys = GROUND_IN_VIEW;
  private readonly portraits: Readonly<Record<PortraitsOf, FighterPortraits>>;
  private look: BoardLook;
  private scene: TacticsScene | null = null;
  private stopListening: Unsubscribe | null = null;
  private opening: BattleOpening | null = null;
  private fightSign: FightSign | null = null;
  private readonly walkingSign = new WalkingSign();
  private endingScript: EndingScript | null = null;
  private ending: BattleEnding | null = null;
  /** Whose portrait the mouse is on. */
  private pointedPortrait: BattleFighterId | null = null;
  /** Whom the player had picked as the box being drawn was begun; null while none is. */
  private pickedBefore: readonly BattleFighterId[] | null = null;
  /** The last fighter to fall, for the ending to show; nobody once a side has left the field. */
  private lastFallen: BattleFighterId | null = null;

  constructor(root: HTMLElement, makeEngine: EngineFactory, look: BoardLook) {
    this.look = look;
    this.viewport = new BattleViewport(makeEngine, look.stage, root.ownerDocument);
    // The bar is drawn again whenever what it shows changes; the look's picker, the options and the tools move into each new bar, keeping their state.
    this.lookSlot = el("div", { className: "battle-look-slot" });
    this.optionsSlot = el("div", { className: "battle-options-slot" });
    this.adminSlot = adminTools("battle-options-slot battle-admin trays-left");
    this.slots = {
      bar: el("div", { className: "battle-bar-slot" }),
      hint: el("div", { className: "battle-hint-slot" }),
      banner: el("div", { className: "tactics-banner-slot" }),
    };
    const host: PortraitsHost = {
      emit: (intent) => this.emit(intent),
      goTo: (fighterId) => this.goTo(fighterId),
      pointAt: (fighterId) => {
        this.pointedPortrait = fighterId;
      },
      portraitOf: (fighterId) => this.portraitOf(fighterId),
    };
    this.portraits = { band: new FighterPortraits(host), enemies: new FighterPortraits(host, "enemies") };
    const { canvas, light, box, tags, frameRate } = this.viewport;
    this.element = el("div", { className: "battle-screen tactics in-kit", attrs: { "data-state": "loading", "data-testid": "hex-battle" } }, canvas, light, box, tags, this.slots.bar, el("div", { className: "side-slot first" }, this.portraits.band.element), el("div", { className: "side-slot last" }, this.portraits.enemies.element), this.storeyPicker.element, this.slots.hint, this.walkingSign.element, this.slots.banner, frameRate);
    root.append(this.element);
    this.viewport.attach({ click: (x, y, add) => this.clickAt(x, y, add), canBox: () => !this.isOpening && this.scene?.battle.state.phase === "walking", boxed: (area) => this.pickWithin(area), boxDone: (kept) => this.boxDone(kept), key: (press) => this.key(press), holdable: [SHOWS_MORE] });
  }

  /** The board as drawn now. */
  get stage(): GridStage {
    return this.viewport.stage;
  }

  /** Lets the player choose how the battle is drawn, among these looks from now on: the one of the same name as the last is worn at once. `remember` keeps the choice. */
  offerLooks(looks: readonly BoardLook[], remember: (id: string) => void): void {
    const wear = (id: string) => {
      const look = looks.find((each) => each.id === id);
      if (look) this.wear(look);
    };
    wear(this.look.id);
    const picker = new StylePicker(looks, this.look.id, (id) => {
      wear(id);
      remember(id);
    });
    this.lookSlot.replaceChildren(picker.element);
  }

  /** Opens the battle with a splash and a flight over the board, and each fight in it with a sign; without this, they start at once. */
  openWith(script: OpeningScript): void {
    this.fightSign = new FightSign(script.announce);
    this.element.append(this.fightSign.element);
    this.opening = new BattleOpening(this.element, script);
    this.element.setAttribute("data-opening", this.opening.stage);
  }

  /** Ends the battle with a splash over its last fall; without this, its banner shows at once. */
  endWith(script: EndingScript): void {
    this.endingScript = script;
  }

  /** Puts options that have nothing to do with this battle, such as those of the whole game, in its bar. */
  offerOptions(...options: readonly HTMLElement[]): void {
    this.optionsSlot.replaceChildren(...options);
  }

  /** Starts drawing this battle and passing it what the player does. */
  connect(scene: TacticsScene): void {
    this.scene = scene;
    this.stopListening = scene.battle.listen((event) => this.hear(event));
    this.expectEverybody(scene);
    this.viewport.run((seconds) => this.frame(seconds));
    this.viewport.canvas.focus();
  }

  show(model: TacticalViewModel): void {
    this.element.setAttribute("data-phase", model.phase);
    if (model.banner) this.end(model.banner);
    this.showEndTray(model.endByHand);
    if (model.history) this.offerHistory(model.history);
    this.put("bar", [model.title, model.heading, model.turn, model.actions, model.retreat], () => this.bar(model));
    this.portraits.band.show(model);
    this.portraits.enemies.show({ fighters: model.enemies, label: model.enemiesLabel });
    this.put("hint", [model.hint, model.notice, model.newsLine], () =>
      el(
        "div",
        { className: "tactics-lines" },
        model.newsLine ? el("p", { className: "tactics-news", attrs: { "data-testid": "news-line", role: "log" } }, model.newsLine) : null,
        el("p", { className: `battle-hint${model.notice ? " notice" : ""}`, attrs: { "data-testid": "hint", role: "status" } }, model.notice ?? model.hint),
      ));
    this.put("banner", [model.banner], () => (model.banner ? this.banner(model.banner) : el("span")));
  }

  dispose(): void {
    this.stopListening?.();
    this.opening?.dispose();
    this.fightSign?.dispose();
    this.walkingSign.dispose();
    this.ending?.dispose();
    this.viewport.dispose();
    this.element.remove();
  }

  /** One frame: the battle moves on, the board and its lit cells are drawn, and the tags follow their fighters. */
  frame(seconds: number): void {
    this.viewport.tick(seconds);
    const scene = this.scene;
    if (!scene) return;
    const { battle } = scene;
    // The battle waits until its opening is over, or guards would walk by unseen under it, and while its end is being picked, so that nobody falls meanwhile.
    if (!this.isOpening && !this.endTray.isOpen && !this.history.isOpen) battle.frame(seconds);
    battle.lookOverGround(this.viewport.isHeld(SHOWS_MORE));
    const shown = battle.shown;
    this.playOpening(seconds, shown.board);
    this.playEnding(seconds, shown.board);
    // While the battle ends, the camera has a way of its own; while it opens too, but then nobody new is looked at, as the battle waits.
    // While a box is drawn it stays too, or the box would slip off those it is drawn round.
    if (!this.ending && !this.pickedBefore) this.eye.frame(seconds, this.viewport.stage, shown.fighters.filter(({ id }) => battle.selection.has(id)), this.viewport.width, this.viewport.height);
    scene.follow?.(shown);
    this.showStorey(battle);
    const { storeys } = this;
    const state = this.look.boardAs ? { ...shown, board: this.look.boardAs(shown.board) } : shown;
    this.viewport.stage.draw({ state, active: battle.active, atRest: battle.atRest, bound: battle.bound, lastSeen: battle.lastSeenAt, looksInside: this.viewport.isHeld(SHOWS_MORE) || this.ending !== null, storeys, props: scene.props, sideIndex: (sideId) => battle.sideIndex(sideId), figureOf: (fighter) => this.figureOf(fighter) });
    battle.considers(this.considered());
    const { highlights, pointedFighter } = battle;
    this.viewport.lightUp(pointedFighter?.id ?? null, pointedFighter ? sideLight(battle.sideIndex(pointedFighter.sideId)) : "");
    this.viewport.stage.drawCells(scene.space, highlights);
    const { aims } = highlights;
    const aimAt = (fighter: BattleFighter) => aims.find((aim) => aim.fighterId === fighter.id);
    const isMeant = (fighter: BattleFighter) => battle.selection.has(fighter.id) || fighter.id === pointedFighter?.id || aimAt(fighter) !== undefined;
    // Whoever is on another floor of a house has a short tag too, to be found by.
    const floorsUp = ({ at }: BattleFighter) => storeys.floorsUp(at);
    const tagged = shown.fighters.filter((fighter) => isMeant(fighter) || (isStanding(fighter) && floorsUp(fighter) !== 0));
    this.viewport.placeTags(tagged, {
      shown: (fighter) => `${fighter.name} ${isMeant(fighter) ? `${fighter.woundsLeft}/${fighter.wounds}` : ""} ${oddsLabel(aimAt(fighter))} ${floorsUp(fighter)}`,
      label: (fighter) => {
        const aim = aimAt(fighter);
        const arrow = floorsUp(fighter) === 0 ? [] : [storeyArrow(floorsUp(fighter) > 0)];
        if (!isMeant(fighter)) return [...arrow, fighter.name];
        return [...arrow, `${fighter.name} `, woundMeter(fighter.woundsLeft, fighter.wounds), ...(aim ? [el("span", { className: "tag-odds", attrs: { "data-testid": "hit-chance", title: oddsTitle(aim) } }, oddsLabel(aim))] : [])];
      },
      active: ({ id, sideId }) => (battle.active.has(id) ? sideLight(battle.sideIndex(sideId)) : null),
    });
    this.viewport.placeMarks(shown.fighters.filter((fighter) => battle.active.has(fighter.id) && !tagged.includes(fighter)));
    this.viewport.stage.render();
    const readiness = this.viewport.stage.isReady ? "ready" : "loading";
    if (this.element.getAttribute("data-state") !== readiness) this.element.setAttribute("data-state", readiness);
    this.element.toggleAttribute("data-expecting", this.viewport.stage.isExpecting);
  }

  /** Whether the battle's opening still plays, which nothing of the battle goes on under. */
  private get isOpening(): boolean {
    return this.opening !== null && this.opening.stage !== "over";
  }

  /** Opens the houses to whoever is picked, or, once the battle is over, to the last to fall, unless the player has turned them otherwise since. */
  private showStorey({ shown, followed, state }: TacticalBattle): void {
    const looksAt = this.ending ? state.battle.fighters.filter(({ id }) => id === this.lastFallen) : shown.fighters.filter(({ id }) => followed.has(id));
    this.shownStorey.follow(looksAt);
    this.storeys = this.shownStorey.inView(shown.board, shown.fighters);
    this.storeyPicker.show(turnsOf(shown.board), this.shownStorey.turned);
  }

  /** The opening's part of a frame, while there is one: `data-opening` says how far it is, and hides the panels until it is over. */
  private playOpening(seconds: number, board: Board): void {
    if (!this.opening) return;
    this.opening.frame(seconds, this.viewport.stage, board, this.viewport.width / this.viewport.height);
    if (this.element.getAttribute("data-opening") !== this.opening.stage) this.element.setAttribute("data-opening", this.opening.stage);
    if (!this.opening.isGone) return;
    this.opening.dispose();
    this.opening = null;
  }

  /** Starts the ending of a battle that is over. */
  private end({ won }: TacticalBanner): void {
    if (this.ending || !this.endingScript) return;
    const fallen = this.scene?.battle.state.battle.fighters.find((fighter) => fighter.id === this.lastFallen);
    this.ending = new BattleEnding(this.element, this.endingScript, { won, fallenAt: fallen?.at ?? null });
    this.element.setAttribute("data-ending", this.ending.stage);
  }

  /** The ending's part of a frame, once there is one: `data-ending` says how far it is, and hides the panels, and the banner until the outcome is told. */
  private playEnding(seconds: number, board: Board): void {
    if (!this.ending) return;
    this.ending.frame(seconds, this.viewport.stage, board, this.viewport.width / this.viewport.height);
    if (this.element.getAttribute("data-ending") !== this.ending.stage) this.element.setAttribute("data-ending", this.ending.stage);
  }

  /** The tool that ends the battle by hand, where the player has it. */
  private showEndTray(model: TacticalViewModel["endByHand"]): void {
    const { element } = this.endTray;
    if (!model) {
      this.endTray.close();
      element.remove();
      return;
    }
    this.endTray.show(model);
    if (!this.adminSlot.contains(element)) this.adminSlot.prepend(element);
  }

  private hear(event: TacticalSessionEvent): void {
    this.stage.announce(event);
    if (event.type === "fightBegan") this.fightSign?.show();
    if (event.type === "fightEnded") this.walkingSign.show();
    if (event.type === "fightBegan" || event.type === "battleWon" || event.type === "wentBack") this.walkingSign.takeDown();
    if (event.type === "battleWon" || event.type === "wentBack") this.fightSign?.takeDown();
    if (event.type === "fighterDown") this.lastFallen = event.fighterId;
    if (event.type === "retreated" || event.type === "wentBack") this.lastFallen = null;
    if (event.type === "wentBack") this.takeBackEnding();
  }

  /** The battle isn't over after all: the player went back in it. */
  private takeBackEnding(): void {
    this.ending?.dispose();
    this.ending = null;
    this.element.removeAttribute("data-ending");
  }

  /** The way back to earlier moments, drawn again only when there are others: a list being read stays as it is. */
  private offerHistory(model: BattleHistoryModel): void {
    if (!this.changed("history", [model])) return;
    this.history.render(model, (intent) => this.emit(intent));
    this.adminSlot.append(this.history.element);
  }

  /** Draws the battle this way from now on; it goes on as it was, seen from the same spot. */
  wear(look: BoardLook): void {
    if (look === this.look) return;
    this.look = look;
    this.figures.clear();
    this.viewport.restage(look.stage);
    this.element.setAttribute("data-state", "loading");
    for (const portraits of Object.values(this.portraits)) portraits.redraw();
    if (this.scene) this.expectEverybody(this.scene);
  }

  /** Has the stage make everybody ready who may come into sight, enemies too. */
  private expectEverybody({ battle }: TacticsScene): void {
    this.stage.expect([...new Set(battle.state.battle.fighters.flatMap((fighter) => this.figureOf(fighter) ?? []))]);
  }

  private figureOf(fighter: BattleFighter): FighterFigure | null {
    const scene = this.scene as TacticsScene;
    const key = [fighter.sideId, fighter.recruitId, ...(fighter.lastingInjuries ?? [])].join("/");
    if (!this.figures.has(key)) {
      const warbandTypeId = scene.battle.shown.sides.find((side) => side.id === fighter.sideId)?.warbandTypeId ?? "";
      const fitOf = (partId: string) => scene.parts.find((part) => part.id === partId)?.fit ?? null;
      const kind = scene.battle.kindOf(fighter);
      this.figures.set(key, this.look.figureOf({ fighter, warbandTypeId, figure: kind?.figure ?? null, look: kind?.look ?? null, fitOf }));
    }
    return this.figures.get(key) ?? null;
  }

  private fighterBy(fighterId: BattleFighterId): BattleFighter | undefined {
    return this.scene?.battle.state.battle.fighters.find(({ id }) => id === fighterId);
  }

  private portraitOf(fighterId: BattleFighterId): string | null {
    const fighter = this.fighterBy(fighterId);
    const figure = fighter ? this.figureOf(fighter) : null;
    return (figure && this.look.portraitOf?.(figure)) ?? null;
  }

  private goTo(fighterId: BattleFighterId): void {
    const fighter = this.fighterBy(fighterId);
    if (!fighter) return;
    this.eye.goTo(fighter);
    this.shownStorey.goTo(fighter);
  }

  private readonly emit = (intent: TacticalIntent): void => this.scene?.battle.handle(intent);

  private clickAt(x: number, y: number, add: boolean): void {
    const pointing = this.pointingAt(x, y, add);
    if (pointing) this.emit(pointing);
  }

  /** What the mouse rests on, so that the board shows where a click would send them, or whose portrait it is on; nothing while the battle opens or ends. */
  private considered(): BoardIntent | null {
    if (this.opening || this.ending) return null;
    if (this.pointedPortrait !== null) return { type: "pointAtFighter", fighterId: this.pointedPortrait };
    const mouse = this.viewport.pointedAt;
    return mouse && this.pointingAt(mouse.x, mouse.y);
  }

  /** Whoever points at a fighter of the board picks it, with Shift beside those picked already; at a door that, and anywhere else on the board the spot there. */
  private pointingAt(x: number, y: number, add = false): BoardIntent | null {
    const picked = this.scene && this.viewport.stage.pick(x, y, this.viewport.width, this.viewport.height, this.scene.battle.shown.fighters);
    if (!picked) return null;
    if ("fighterId" in picked) return { type: "pointAtFighter", fighterId: picked.fighterId, add };
    if ("doorId" in picked) return { type: "pointAtDoor", doorId: picked.doorId };
    return { type: "pointAtCell", at: picked.ground };
  }

  /** The box being drawn on the board picks whoever of the player's has their middle in it; as long as it is round nobody, those picked before stay so. */
  private pickWithin({ left, top, right, bottom }: CanvasBox): void {
    const scene = this.scene;
    if (!scene) return;
    const before = this.pickedBefore ??= [...scene.battle.pickedNow];
    const own = this.storeys.amongFighters(scene.battle.shown.fighters).filter(({ sideId }) => sideId === scene.battle.sideId);
    const within = this.viewport.stage.screenSpots(own, this.viewport.width, this.viewport.height, "chest").filter(({ x, y }) => x >= left && x <= right && y >= top && y <= bottom);
    const boxed = within.map(({ fighterId }) => fighterId);
    this.emit({ type: "pickFighters", fighterIds: boxed.length > 0 ? boxed : before });
  }

  private boxDone(kept: boolean): void {
    if (!kept && this.pickedBefore) this.emit({ type: "pickFighters", fighterIds: this.pickedBefore });
    this.pickedBefore = null;
  }

  /** Tab chooses the next fighter, with Shift the one before, and Ctrl and A picks everybody; any other key with Ctrl is the browser's. Page Up and Page Down turn to the floor above and below. Space stops time and has it go on while nobody fights; in a fight, Space or Enter ends the activation of the fighter acting. */
  private key({ code, shift, ctrl }: KeyPress): boolean {
    if (ctrl && code !== "KeyA") return false;
    if (ctrl || code === "Tab") {
      if (!this.opening && !this.ending) this.emit(ctrl ? { type: "pickEverybody" } : { type: "nextFighter", back: shift });
      return true;
    }
    if (code === "PageUp" || code === "PageDown") return this.turnStorey(code === "PageUp" ? 1 : -1);
    if (code !== "Enter" && code !== "Space") return false;
    const battle = this.scene?.battle;
    if (battle?.state.phase === "walking") {
      if (code === "Space") this.emit({ type: "pause", paused: !battle.isPaused });
      return true;
    }
    this.emit({ type: "endActivation" });
    return true;
  }

  /** Turns to the next storey up or down that a house has, or to the roofs, where there are any. */
  private turnStorey(way: 1 | -1): boolean {
    const board = this.scene?.battle.shown.board;
    if (!board || this.opening || this.ending) return false;
    const turns = turnsOf(board);
    const next = turns[turns.indexOf(this.shownStorey.turned) - way];
    if (next !== undefined) this.shownStorey.turnTo(next);
    return turns.length > 0;
  }

  /** Swaps a part of the screen only when what it shows changed, so a click is never lost to a redraw. */
  private put(slot: keyof TacticsScreen["slots"], shows: readonly unknown[], draw: () => HTMLElement): void {
    if (this.changed(slot, shows)) this.slots[slot].replaceChildren(draw());
  }

  /** Whether a part of the screen shows something else than when it was last asked about. */
  private changed(part: string, shows: readonly unknown[]): boolean {
    const key = JSON.stringify(shows);
    if (this.drawn.get(part) === key) return false;
    this.drawn.set(part, key);
    return true;
  }

  private bar(model: TacticalViewModel): HTMLElement {
    return el(
      "header",
      { className: "battle-bar" },
      el("span", { className: "battle-title" }, model.title),
      el("span", { className: "tactics-heading", attrs: { "data-testid": "round" } }, model.heading),
      model.turn ? el("span", { className: `tactics-turn${model.yourTurn ? " yours" : ""}`, attrs: { "data-testid": "turn" } }, model.turn) : null,
      this.lookSlot,
      el("span", { className: "grow" }),
      this.optionsSlot,
      model.retreat ? actionButton(model.retreat, this.emit, "destroy") : null,
      ...model.actions.map((action) => actionButton(action, this.emit, model.phase === "fighting" ? "onward" : "other")),
      this.adminSlot,
    );
  }

  private banner(banner: TacticalBanner): HTMLElement {
    return el(
      "div",
      { className: "box tactics-banner", attrs: { "data-testid": "banner", role: "dialog", "aria-label": banner.title } },
      // The ending's splash says it already.
      this.ending ? null : el("h2", { className: "heading big" }, banner.title),
      el("p", { className: "tactics-banner-detail" }, banner.detail),
      banner.goBack && adminTools("banner-admin", forAdmin(bareActionButton(banner.goBack, this.emit))),
      actionButton(banner.leave, (intent) => this.leave(intent), "onward"),
    );
  }

  /** Leaves the field, which goes dark first. */
  private leave(intent: TacticalIntent): void {
    if (this.ending) this.ending.leave(() => this.emit(intent));
    else this.emit(intent);
  }
}

/** The chance each attack of the strike on offer hits, as the tag over its target shows it. */
function oddsLabel(aim: Aim | undefined): string {
  return aim ? `${Math.round(aim.odds.hitChance * PERCENT)}%` : "";
}

/** The strike on offer in full, for a pointer resting on the tag. */
function oddsTitle({ odds }: Aim): string {
  return `${odds.weapon.name}: ${odds.attacks} attacks, each hits ${oddsLabel({ fighterId: "", odds })}, ${odds.damage} wounds a hit, ${odds.criticalDamage} a critical`;
}
