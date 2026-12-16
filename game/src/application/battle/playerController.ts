import type { BattleFighterId, Order } from "../../domain/battle/battleState";
import type { OrderFor, SideController } from "../../domain/battle/ports/sideController";

/** A side commanded by a player on this screen: the orders they click wait here until the battle asks. */
export class PlayerController implements SideController {
  private waiting: OrderFor[] = [];

  give(fighterId: BattleFighterId, order: Order): void {
    this.waiting = [...this.waiting.filter((waiting) => waiting.fighterId !== fighterId), { fighterId, order }];
  }

  decide(): readonly OrderFor[] {
    const orders = this.waiting;
    this.waiting = [];
    return orders;
  }
}
