import type { SideId } from "../../../domain/battle/battleState";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { TacticalSession } from "./tacticalSession";

/** Seconds the computer waits between its moves, so the player can follow them. */
export const COMPUTER_PAUSE = 0.35;
/** Most moves the computer makes in one frame, however long the frame took. */
const MOST_MOVES_A_FRAME = 8;
/** Seconds before the computer's first move of a fight: the player looks round who has noticed whom. */
export const FIGHT_OPENS_AFTER = 1.6;

/** Has the computer make its moves whenever it is the turn of a side that isn't the player's, at a pace that can be followed. */
export class ComputersTurns {
  private readonly session: TacticalSession;
  private readonly computer: TacticalController;
  private readonly playersSide: SideId;
  private wait = 0;

  constructor(session: TacticalSession, computer: TacticalController, playersSide: SideId) {
    this.session = session;
    this.computer = computer;
    this.playersSide = playersSide;
  }

  /** A fight has begun. */
  openFight(): void {
    this.wait = FIGHT_OPENS_AFTER;
  }

  /** The battle stands as it did at an earlier moment. */
  startAgain(): void {
    this.wait = COMPUTER_PAUSE;
  }

  /** Lets this many seconds pass. The computer keeps a pace in time, not in frames: a slow frame lets it make every move that fell due in it. */
  pass(seconds: number): void {
    if (!this.isItsTurn) {
      this.wait = Math.max(this.wait, COMPUTER_PAUSE);
      return;
    }
    this.wait -= seconds;
    for (let moves = 0; moves < MOST_MOVES_A_FRAME && this.wait <= 0 && this.isItsTurn; moves += 1) {
      this.wait += COMPUTER_PAUSE;
      const { state, context } = this.session;
      const command = this.computer.decide(state, state.sideToAct, context);
      // A computer with nothing to do hands its turn on, so the battle never stalls.
      this.session.dispatch(command ?? { type: "endActivation", sideId: state.sideToAct });
    }
    this.wait = Math.max(this.wait, 0);
  }

  private get isItsTurn(): boolean {
    const { state, busy } = this.session;
    return state.phase === "fighting" && state.sideToAct !== this.playersSide && !busy;
  }
}
