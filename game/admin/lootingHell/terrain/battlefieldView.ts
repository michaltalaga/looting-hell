import type { TacticalHighlights } from "../../../src/application/battle/tactics/tacticalBattle.ts";
import { NO_GROUND } from "../../../src/application/battle/tactics/tacticalBattle.ts";
import type { EmptyBattlefield } from "../../../src/composition/composeBattlefield.ts";
import { BattleViewport } from "../../../src/presentation/battle/battleViewport.ts";
import type { EngineFactory } from "../../../src/presentation/battle/babylon/battleStage.ts";
import type { BoardLook } from "../../../src/presentation/battle/boardLook.ts";
import type { GridStage } from "../../../src/presentation/battle/boardStage.ts";
import { button, h } from "../../editor/view/dom.ts";

/** How the camera is moved, as in the battle itself. */
const CONTROLS = "Drag to move, right-drag to look from another side, wheel to zoom";
/** Nobody is on the field, so none of its cells are lit. */
const NOTHING_LIT: TacticalHighlights = { ...NO_GROUND, zone: [], walks: [], targets: [], aims: [], acting: null };

/** What the view asks for when its buttons are pressed: the battlefield after the one shown, or the one before it. */
export interface BattlefieldTurns {
  next(): void;
  back(): void;
}

/** What stands over the top of the picture: what switches between the battlefield's sizes, and between the looks it is drawn in. */
export interface BattlefieldSwitches {
  readonly sizes: HTMLElement;
  readonly versions: HTMLElement;
}

/** A battlefield on the page, drawn as the game draws it in the look given, with buttons that go from one to the next. */
export class BattlefieldView {
  private readonly element: HTMLElement;
  private readonly viewport: BattleViewport<GridStage>;
  private readonly name = h("span", { className: "battlefield-number", attrs: { "data-testid": "battlefield-number" } });
  private readonly status = h("span", { className: "stage-status", attrs: { "data-testid": "battlefield-status", role: "status" } });
  private readonly back: HTMLButtonElement;
  private readonly hexes: HTMLButtonElement;
  private look: BoardLook;
  private field: EmptyBattlefield | null = null;

  constructor(host: HTMLElement, makeEngine: EngineFactory, look: BoardLook, turns: BattlefieldTurns, { sizes, versions }: BattlefieldSwitches) {
    this.look = look;
    this.viewport = new BattleViewport(makeEngine, look.stage);
    this.viewport.canvas.title = CONTROLS;
    this.back = button("‹", () => turns.back(), { className: "small", attrs: { "aria-label": "Previous battlefield" } });
    const next = button("Next battlefield ›", () => turns.next(), { className: "small primary" });
    this.hexes = button("Blocked hexes", () => this.showHexes(!this.hexesShown), { className: "small", attrs: { "aria-pressed": "false", title: "Shows where fighters can walk and where they can't" } });
    this.element = h("div", { className: "stage battlefield", attrs: { "data-state": "loading" } }, this.viewport.canvas, h("div", { className: "version-bar" }, h("div", { className: "version-switch battlefield-sizes", attrs: { role: "group", "aria-label": "Size" } }, sizes), versions), h("div", { className: "stage-bar" }, this.back, this.name, next, this.hexes, this.status));
    host.append(this.element);
    this.viewport.run((seconds) => this.frame(seconds));
  }

  /** The shape of the picture: its width over its height. */
  get aspect(): number {
    return this.viewport.width / this.viewport.height || 1;
  }

  /** Draws this battlefield, the one of this number, in place of the one before. */
  show(field: EmptyBattlefield, number: number): void {
    this.field = field;
    this.name.textContent = `No. ${number}`;
    this.back.disabled = number === 1;
    this.element.setAttribute("data-pieces", String(field.state.board.pieces.length));
    this.setReady(false);
  }

  /** Draws in another look from now on, seen from the same spot. */
  wear(look: BoardLook): void {
    if (look === this.look) return;
    this.look = look;
    this.viewport.restage(look.stage);
    this.setReady(false);
  }

  private get hexesShown(): boolean {
    return this.hexes.getAttribute("aria-pressed") === "true";
  }

  /** Lights the hexes nobody can walk on, and the others another way, as a player sees them while holding Alt. */
  private showHexes(shown: boolean): void {
    this.hexes.setAttribute("aria-pressed", String(shown));
  }

  dispose(): void {
    this.viewport.dispose();
    this.element.remove();
  }

  private frame(seconds: number): void {
    this.viewport.tick(seconds);
    if (!this.field) return;
    const { state, space, props } = this.field;
    const { stage } = this.viewport;
    const board = this.look.boardAs?.(state.board) ?? state.board;
    stage.draw({ state: { ...state, board }, chosen: new Set(), acted: new Set(), props, sideIndex: () => 0, figureOf: () => null });
    stage.drawCells(space, this.hexesShown ? { ...NOTHING_LIT, open: space.cells, closed: space.closed } : NOTHING_LIT);
    stage.render();
    this.setReady(stage.isReady);
  }

  private setReady(ready: boolean): void {
    const state = ready ? "shown" : "loading";
    if (this.element.getAttribute("data-state") === state && this.status.textContent !== "") return;
    this.element.setAttribute("data-state", state);
    this.status.textContent = ready ? "" : "Loading…";
  }
}
