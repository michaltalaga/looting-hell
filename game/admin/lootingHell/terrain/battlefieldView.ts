import { NOTHING_LIT } from "../../../src/application/view/battle/boardHighlights.ts";
import type { EmptyBattlefield } from "../../../src/composition/composeBattlefield.ts";
import { BattleViewport } from "../../../src/presentation/battle/battleViewport.ts";
import type { BoardLook } from "../../../src/presentation/battle/boardLook.ts";
import type { GridStage } from "../../../src/presentation/battle/boardStage.ts";
import { elementOf } from "../../../src/presentation/dom/ui/pageSurface.ts";
import { pageView } from "../../../src/presentation/dom/ui/pageView.ts";
import type { EngineCanvasMaker } from "../../../src/presentation/engine/engineCanvas.ts";
import { button, h } from "../../editor/view/dom.ts";

/** How the camera is moved, as in the battle itself. */
const CONTROLS = "Drag to move, right-drag to look from another side, wheel to zoom";
/** The field's hexes, none of them lit, as nobody is there. */
const HEXES = { ...NOTHING_LIT, hasLines: true };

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

  constructor(host: HTMLElement, drawOn: EngineCanvasMaker, look: BoardLook, turns: BattlefieldTurns, { sizes, versions }: BattlefieldSwitches) {
    this.look = look;
    this.viewport = new BattleViewport({ seenIn: pageView, drawOn }, look.stage, { tip: CONTROLS, keysOnlyThere: true });
    this.back = button("‹", () => turns.back(), { className: "small", attrs: { "aria-label": "Previous battlefield" } });
    const next = button("Next battlefield ›", () => turns.next(), { className: "small primary" });
    this.hexes = button("Blocked hexes", () => this.showHexes(!this.hexesShown), { className: "small", attrs: { "aria-pressed": "false", title: "Shows where fighters can walk and where they can't" } });
    this.element = h("div", { className: "stage battlefield", attrs: { "data-state": "loading" } }, elementOf(this.viewport.piece), h("div", { className: "version-bar" }, h("div", { className: "version-switch battlefield-sizes", attrs: { role: "group", "aria-label": "Size" } }, sizes), versions), h("div", { className: "stage-bar" }, this.back, this.name, next, this.hexes, this.status));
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
    this.element.setAttribute("data-pieces", String(field.field.board.pieces.length));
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
    const { field, space, props } = this.field;
    const { stage } = this.viewport;
    const board = this.look.boardAs?.(field.board) ?? field.board;
    stage.draw({ field: { ...field, board }, props, figureOf: () => null });
    stage.drawCells(space, this.hexesShown ? { ...HEXES, open: space.cells, closed: space.closed } : HEXES);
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
