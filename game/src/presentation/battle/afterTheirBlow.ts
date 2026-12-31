import type { FighterShown } from "../../application/view/battle/battlePicture";
import type { Sight } from "./boardSight";
import { isSameSight } from "./boardSight";

/** How long what came of a blow is still looked at once whoever struck it is done, in seconds. */
const LINGERS = 0.8;

/** Somebody looked at who has struck a blow or shot: for how long they have been done with it, and how the board was looked at as they were. */
interface Struck {
  readonly id: string;
  doneFor: number;
  seenFrom: Sight | null;
}

/** Notices when somebody who is looked at has struck a blow or shot, and what came of it has been seen: they may be far from whom they shot at, and what they can do next is told and asked for over their head. A player who moves the view after the blow wants to look elsewhere. */
export class AfterTheirBlow {
  private struck: Struck | null = null;

  /** The player has asked to look at somebody, who is not to be left again by itself. */
  forget(): void {
    this.struck = null;
  }

  /** One frame, with those looked at now and how the board is looked at: says whether it is time to go back to whoever struck. */
  isOver(seconds: number, chosen: readonly FighterShown[], sight: Sight | null): boolean {
    const striker = chosen.find(({ blow }) => blow);
    if (striker) {
      this.struck = { id: striker.id, doneFor: 0, seenFrom: null };
      return false;
    }
    const { struck } = this;
    if (!struck || !sight) return false;
    struck.seenFrom ??= sight;
    struck.doneFor += seconds;
    const isLeft = !chosen.some(({ id }) => id === struck.id) || !isSameSight(sight, struck.seenFrom);
    const isOver = struck.doneFor >= LINGERS;
    if (isLeft || isOver) this.struck = null;
    return isOver && !isLeft;
  }
}
