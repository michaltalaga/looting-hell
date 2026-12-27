import type { BattleFighter, SideId } from "../../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../../domain/battle/battleState";
import type { Point } from "../../../../domain/battle/point";
import type { TacticalCommand } from "../../../../domain/battle/tacticalCommand";
import type { OrdersAhead } from "../ordersAhead";
import type { PointedCell } from "../tacticalHighlights";
import type { BoardIntent } from "../tacticalIntent";
import type { TacticalSession } from "../tacticalSession";
import type { Chosen } from "./chosen";
import type { Sight } from "./sight";

/** What a click on the board has to do with: who stands there, and what it asks of those whom the player commands. */
export class Pointing {
  private readonly session: TacticalSession;
  private readonly sideId: SideId;
  private readonly sight: Sight;
  private readonly chosen: Chosen;
  private readonly orders: OrdersAhead;
  /** What the player points at without clicking. */
  private considered: BoardIntent | null = null;

  constructor(session: TacticalSession, sideId: SideId, { sight, chosen, orders }: { readonly sight: Sight; readonly chosen: Chosen; readonly orders: OrdersAhead }) {
    this.session = session;
    this.sideId = sideId;
    this.sight = sight;
    this.chosen = chosen;
    this.orders = orders;
  }

  /** What the player points at without clicking, or that they point at nothing. */
  considers(pointing: BoardIntent | null): void {
    this.considered = pointing;
  }

  /** Whoever in sight the player points at without clicking, friend or enemy. */
  get fighter(): BattleFighter | null {
    return this.considered && this.whoStandsAt(this.considered);
  }

  /** What a click where the player points would ask. */
  get command(): TacticalCommand | null {
    return this.considered && this.asks(this.considered);
  }

  /** What a click there asks of those picked, or in a fight of the one acting, or chosen to act next; null where it asks nothing of them. */
  asks(pointing: BoardIntent): TacticalCommand | null {
    const { sideId } = this;
    const { picked, acting } = this.chosen;
    const fighterIds = [...picked];
    if (pointing.type === "pointAtDoor") return { type: "useDoor", sideId, fighterIds, doorId: pointing.doorId };
    const isWalking = this.session.state.phase === "walking";
    const there = this.whoStandsAt(pointing);
    if (there) {
      if (there.sideId === sideId) return null;
      if (isWalking) return { type: "attack", sideId, fighterIds, targetId: there.id };
      return acting && { type: "strike", sideId, fighterId: acting.id, targetId: there.id };
    }
    if (pointing.type !== "pointAtCell") return null;
    if (isWalking) return { type: "send", sideId, fighterIds, to: pointing.at };
    return acting && { type: "walk", sideId, fighterId: acting.id, to: pointing.at };
  }

  /** Whoever in sight stands where the player points: the fighter themselves, or, while everybody goes from cell to cell, whoever has the cell, or is to have it by the time of what is ordered next. */
  whoStandsAt(pointing: BoardIntent): BattleFighter | null {
    if (pointing.type === "pointAtFighter") return this.sight.standing.find(({ id }) => id === pointing.fighterId) ?? null;
    if (pointing.type !== "pointAtCell" || this.session.state.phase !== "fighting") return null;
    const { space } = this.session.context;
    return this.orders.outlook.battle.fighters.find((fighter) => isStanding(fighter) && space.sameCell(fighter.at, pointing.at)) ?? null;
  }

  /** The cell that a click would have to do with now, where the player points; none where it would be refused, or only choose one of their own. `walks` and `targets` are where the one acting may walk and strike. */
  cellAmong({ walks, targets }: { readonly walks: readonly Point[]; readonly targets: readonly Point[] }): PointedCell | null {
    const { state, context: { space, walk } } = this.session;
    const { command } = this;
    const isAmong = (cells: readonly Point[], at: Point) => cells.find((cell) => space.sameCell(cell, at)) ?? null;
    const cell = (at: Point | null | undefined, does: PointedCell["does"]) => (at ? { at, does } : null);
    const standsAt = (id: string) => findBattleFighter(state.battle, id)?.at ?? null;
    switch (command?.type) {
      case "send":
        return cell(walk.cellAt(this.sight.battle, command.fighterIds, command.to), "walk");
      case "walk":
        return cell(isAmong(walks, command.to), "walk");
      case "attack":
        return this.chosen.picked.size > 0 ? cell(standsAt(command.targetId), "strike") : null;
      case "strike":
        return cell(isAmong(targets, standsAt(command.targetId) as Point), "strike");
      default:
        return null;
    }
  }
}
