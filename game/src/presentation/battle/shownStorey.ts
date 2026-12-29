import type { FighterShown } from "../../application/view/battle/battlePicture";
import { isStanding } from "../../application/view/battle/battlePicture";
import type { HouseStoreys, Level } from "../../domain/battle/storeys";
import { isOnFloor, levelOf } from "../../domain/battle/storeys";
import type { House } from "./storeysInView";
import { GROUND_IN_VIEW, housesIn, StoreysInView } from "./storeysInView";

/** What the houses are turned to when nothing is taken off them. */
export const ROOFS = "roofs";
/** What the houses of a board can be turned to: a storey, with all over it taken off, or the roofs. */
export type Turned = Level | typeof ROOFS;

/** What the houses of a board can be turned to, from the top down: nothing where there are none. */
export function turnsOf({ floors }: Pick<HouseStoreys, "floors">): readonly Turned[] {
  return floors.length === 0 ? [] : [ROOFS, ...[...new Set(floors.map(({ at }) => levelOf(at)))].toSorted((one, other) => other - one)];
}

/** Somebody, and where they are. */
type Somebody = Pick<FighterShown, "id" | "at">;

/**
 * What of the houses is shown. By itself, each is open to the storey of whoever in sight is in it, those picked before others, and whole
 * where nobody is. The player may turn all of them to one storey, or to their roofs, until they pick somebody who isn't on that one.
 */
export class ShownStorey {
  /** The storey of those picked. */
  private level: Level = 0;
  /** What the player has turned to. */
  private chosen: Turned | null = null;
  /** Those who were picked when last looked at, and on which storey each was. */
  private followed = "";
  /** Those whose house is seen from inside, if they are in any: those picked, or whom the player went to since. */
  private leading: ReadonlySet<string> = new Set();
  /** Whether any of these is in a house, on the storey shown. */
  private isInside = false;
  private board: HouseStoreys | null = null;
  private houses: readonly House[] = [];
  private shown = "";
  private view = GROUND_IN_VIEW;

  /** Several who are on different storeys leave the one that is shown, as long as one of them is on it. */
  follow(picked: readonly Somebody[]): void {
    const now = picked.map(({ id, at }) => `${id} ${levelOf(at)}`).join();
    if (now === this.followed) return;
    this.followed = now;
    this.lead(picked);
  }

  /** Goes to those picked once more, although they are the same as before and on the same storeys. */
  followAnew(): void {
    this.followed = "";
  }

  /** Shows somebody the player goes to, picked or not. */
  goTo(fighter: Somebody): void {
    this.chosen = null;
    this.lead([fighter]);
  }

  /** Turns all houses to this. Turned to the roofs while nobody picked is in a house, they are left to open by themselves again, or whoever is seen in one would stay hidden under its roof. */
  turnTo(turned: Turned): void {
    this.chosen = turned === ROOFS && !this.isInside ? null : turned;
  }

  /** What is shown, among what the houses can be turned to. */
  get turned(): Turned {
    return this.chosen ?? (this.isInside ? this.level : ROOFS);
  }

  /** What is in view of this board now, with these fighters in sight: the same as before for as long as nothing changes. */
  inView(board: HouseStoreys, inSight: readonly FighterShown[]): StoreysInView {
    if (board !== this.board) this.houses = housesIn(board);
    const base = this.chosen === null ? this.level : this.chosen === ROOFS ? 0 : this.chosen;
    this.isInside = inSight.some((fighter) => this.leading.has(fighter.id) && levelOf(fighter.at) === this.level && this.houses.some((house) => isIn(house, fighter)));
    const open = new Map(this.houses.flatMap((house) => {
      const level = this.openTo(house, base, inSight);
      return level === null ? [] : [[house, level] as const];
    }));
    const shown = `${base} ${this.houses.map((house) => open.get(house)).join()}`;
    if (board !== this.board || shown !== this.shown) this.view = new StoreysInView(board, base, open);
    this.board = board;
    this.shown = shown;
    return this.view;
  }

  private lead(fighters: readonly Somebody[]): void {
    this.leading = new Set(fighters.map(({ id }) => id));
    const levels = fighters.map(({ at }) => levelOf(at));
    if (levels.length === 0) return;
    if (!levels.includes(this.level)) this.level = levels[0] as Level;
    if (!levels.some((level) => level === this.chosen)) this.chosen = null;
  }

  /** The storey that a house is open to; null for one shown whole. */
  private openTo(house: House, base: Level, inSight: readonly FighterShown[]): Level | null {
    // Under the ground, all cellars show.
    if (this.chosen !== null || base < 0) return this.chosen !== ROOFS && house.levels.includes(base) ? base : null;
    const inside = inSight.filter((fighter) => (isStanding(fighter) || this.leading.has(fighter.id)) && isIn(house, fighter));
    const leading = inside.filter(({ id }) => this.leading.has(id));
    const levels = (leading.length > 0 ? leading : inside).map(({ at }) => levelOf(at));
    if (levels.length === 0) return null;
    return leading.length > 0 && levels.includes(base) ? base : Math.max(0, ...levels);
  }
}

const isIn = ({ floors }: House, { at }: FighterShown): boolean => floors.some((floor) => isOnFloor(floor, at));
