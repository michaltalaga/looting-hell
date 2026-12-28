import type { TacticalBattle } from "../../../../application/battle/tactics/tacticalBattle";
import type { BoardIntent, TacticalIntent } from "../../../../application/battle/tactics/tacticalIntent";
import type { BattleFighterId } from "../../../../domain/battle/battleState";
import { SHOWS_MORE } from "../../../dom/cameraKeys";
import type { BattleViewport, BoardInput, KeyPress } from "../../battleViewport";
import type { GridStage } from "../../boardStage";
import type { CanvasBox } from "../../pickBox";
import type { Floors } from "./floors";
import type { Interludes } from "./interludes";

/** What the mouse and the keys on the board are turned into orders with. */
export interface OrdersFrom {
  readonly viewport: BattleViewport<GridStage>;
  /** The battle on the board, once there is one. */
  readonly battle: () => TacticalBattle | null;
  readonly interludes: Pick<Interludes, "isOpening" | "hasScreen">;
  readonly floors: Pick<Floors, "inView" | "areOn" | "turn">;
  /** Tells the player why something they did on the board came to nothing; null: there is nothing more to say of it. */
  readonly tell: (why: string | null) => void;
  /** Closes the card with a fighter's details; false if none is open. */
  readonly closeDetails: () => boolean;
  readonly emit: (intent: TacticalIntent) => void;
}

/** Told to whoever turns the wheel where there is no floor further that way: most likely they meant to go nearer, as the wheel does elsewhere. */
const HOW_TO_ZOOM = "Hold Ctrl and turn the wheel to go closer or further away.";

/** What the player asks for with the mouse and the keys on the board. */
export class BoardOrders implements BoardInput {
  readonly holdable = [SHOWS_MORE];
  private readonly from: OrdersFrom;
  /** Whose portrait the mouse is on. */
  private portrait: BattleFighterId | null = null;
  /** Whom the player had picked as the box being drawn was begun; null while none is. */
  private pickedBefore: readonly BattleFighterId[] | null = null;

  constructor(from: OrdersFrom) {
    this.from = from;
  }

  /** Whether a box is being drawn round fighters. */
  get isBoxing(): boolean {
    return this.pickedBefore !== null;
  }

  /** The mouse is on somebody's portrait, or on nobody's any more. */
  pointAtPortrait(fighterId: BattleFighterId | null): void {
    this.portrait = fighterId;
  }

  click(x: number, y: number, add: boolean): void {
    const pointing = this.pointingAt(x, y, add);
    if (pointing) this.from.emit(pointing);
  }

  /** Boxes are drawn only while the band walks about freely. */
  canBox(): boolean {
    return !this.from.interludes.isOpening && this.from.battle()?.state.phase === "walking";
  }

  /** The box being drawn on the board picks whoever of the player's has their middle in it; as long as it is round nobody, those picked before stay so. */
  boxed({ left, top, right, bottom }: CanvasBox): void {
    const { viewport: { stage, width, height }, floors, emit } = this.from;
    const battle = this.from.battle();
    if (!battle) return;
    const before = this.pickedBefore ??= [...battle.pickedNow];
    const own = floors.inView.amongFighters(battle.shown.fighters).filter(({ sideId }) => sideId === battle.sideId);
    const within = stage.screenSpots(own, width, height, "chest").filter(({ x, y }) => x >= left && x <= right && y >= top && y <= bottom);
    const boxed = within.map(({ fighterId }) => fighterId);
    emit({ type: "pickFighters", fighterIds: boxed.length > 0 ? boxed : before });
  }

  boxDone(kept: boolean): void {
    if (!kept && this.pickedBefore) this.from.emit({ type: "pickFighters", fighterIds: this.pickedBefore });
    this.pickedBefore = null;
  }

  /** Closes a fighter's card, or else has the player let go of whoever they have picked, once nothing ordered ahead waits any more: one thing at each press. */
  letGo(): void {
    const { interludes, closeDetails, emit } = this.from;
    if (!interludes.hasScreen && !closeDetails()) emit({ type: "letGo" });
  }

  /** Escape lets go, as the right button does. Tab chooses the next fighter, with Shift the one before, and Ctrl and A picks everybody; any other key with Ctrl is the browser's. Page Up and Page Down turn to the floor above and below. Space stops time and has it go on while nobody fights; in a fight, Space or Enter ends the activation of the fighter acting. */
  key({ code, shift, ctrl }: KeyPress): boolean {
    const { emit, interludes } = this.from;
    if (ctrl && code !== "KeyA") return false;
    if (ctrl || code === "Tab") {
      if (!interludes.hasScreen) emit(ctrl ? { type: "pickEverybody" } : { type: "nextFighter", back: shift });
      return true;
    }
    if (code === "Escape") {
      this.letGo();
      return true;
    }
    if (code === "PageUp" || code === "PageDown") return this.turnFloor(code === "PageUp" ? 1 : -1) !== "noFloors";
    if (code !== "Enter" && code !== "Space") return false;
    const battle = this.from.battle();
    if (battle?.state.phase === "walking") {
      if (code === "Space") emit({ type: "pause", paused: !battle.isPaused });
      return true;
    }
    emit({ type: "endActivation" });
    return true;
  }

  /** The wheel turns to the floor above and below, on every battlefield, so that it never does two things. */
  climb(way: 1 | -1): void {
    if (!this.from.interludes.hasScreen) this.from.tell(this.turnFloor(way) === "turned" ? null : HOW_TO_ZOOM);
  }

  nears(): void {
    this.from.tell(null);
  }

  /** What the mouse rests on, so that the board shows where a click would send them, or whose portrait it is on; nothing while the battle opens or ends. */
  get considered(): BoardIntent | null {
    if (this.from.interludes.hasScreen) return null;
    if (this.portrait !== null) return { type: "pointAtFighter", fighterId: this.portrait };
    const mouse = this.from.viewport.pointedAt;
    return mouse && this.pointingAt(mouse.x, mouse.y);
  }

  /** Whoever points at a fighter of the board picks it, with Shift beside those picked already; at a door that, at a sign what it is over, and anywhere else on the board the spot there. */
  private pointingAt(x: number, y: number, add = false): BoardIntent | null {
    const { viewport } = this.from;
    const battle = this.from.battle();
    const sign = viewport.signAt(x, y);
    const signed = sign === null ? undefined : battle?.signs.find(({ id }) => id === sign);
    if (signed) return signed.on;
    const picked = battle && viewport.stage.pick(x, y, viewport.width, viewport.height, battle.shown.fighters);
    if (!picked) return null;
    if ("fighterId" in picked) return { type: "pointAtFighter", fighterId: picked.fighterId, add };
    if ("doorId" in picked) return { type: "pointAtDoor", doorId: picked.doorId };
    return { type: "pointAtCell", at: picked.ground };
  }

  /** Turns to the floor above or below; tells whether it did, or there is none further that way, or none at all now. */
  private turnFloor(way: 1 | -1): "turned" | "noFurther" | "noFloors" {
    const { interludes, floors } = this.from;
    const board = this.from.battle()?.shown.board;
    if (!board || interludes.hasScreen || !floors.areOn(board)) return "noFloors";
    return floors.turn(way, board) ? "turned" : "noFurther";
  }
}
