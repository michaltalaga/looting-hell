import type { BattleFighter } from "../../domain/battle/battleState";
import type { HouseStoreys, Level } from "../../domain/battle/storeys";
import { levelOf } from "../../domain/battle/storeys";
import { GROUND_IN_VIEW, StoreysInView } from "./storeysInView";

/** The storeys that the houses of a board have, the highest first: the ground alone where nobody can go up or down in any. */
export function levelsOf({ floors }: Pick<HouseStoreys, "floors">): readonly Level[] {
  return [...new Set([0, ...floors.map(({ at }) => levelOf(at))])].toSorted((one, other) => other - one);
}

/** Which storey of the houses is shown: that of whoever is picked, from when they are picked or have gone up or down, until the player turns to another. */
export class ShownStorey {
  private level: Level = 0;
  /** Those who were picked when last looked at, and on which storey each was. */
  private followed = "";
  private board: HouseStoreys | null = null;
  private view = GROUND_IN_VIEW;

  /** Several who are on different storeys leave the one that is shown, as long as one of them is on it. */
  follow(picked: readonly BattleFighter[]): void {
    const now = picked.map(({ id, at }) => `${id} ${levelOf(at)}`).join();
    if (now === this.followed) return;
    this.followed = now;
    const levels = picked.map(({ at }) => levelOf(at));
    if (!levels.includes(this.level)) this.level = levels[0] ?? this.level;
  }

  turnTo(level: Level): void {
    this.level = level;
  }

  /** What is in view of this board now: the same as before for as long as nothing changes. */
  inView(board: HouseStoreys): StoreysInView {
    if (board !== this.board || this.level !== this.view.level) this.view = new StoreysInView(board, this.level);
    this.board = board;
    return this.view;
  }
}
