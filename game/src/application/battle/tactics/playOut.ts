import type { SideId } from "../../../domain/battle/battleState";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { TacticalSession } from "./tacticalSession";

/** Seconds of battle that pass between two looks at it: as long as nobody comes past a guard unnoticed. */
const LOOK = 0.1;
/** Seconds of battle after which nothing more will come of it, such as with somebody nobody can get to: the player's side is done there, or leaves the field. */
const LONG_ENOUGH = 1200;

/** Seconds that giving an order counts for: in a fight where nobody can do anything no time passes by itself, and it would go on for good. */
const AN_ORDER = 0.5;

/** Who gives a side its orders. */
export interface LedSide {
  readonly sideId: SideId;
  readonly commander: TacticalController;
}

/**
 * Plays a battle to its end with nobody looking on: the first of these walks about and is asked for its orders all along; in a fight
 * each is asked as its turn comes. Nothing here knows the rules: it only passes on what the two decide.
 */
export function playOut(session: TacticalSession, own: LedSide, rival: LedSide): void {
  let passed = 0;
  while (session.state.phase !== "over") {
    if (passed > LONG_ENOUGH) {
      if (!session.dispatch({ type: "finish", sideId: own.sideId }).ok) session.dispatch({ type: "retreat", sideId: own.sideId });
      return;
    }
    if (session.state.phase === "walking") giveOrder(session, own);
    while (session.state.phase === "fighting" && !session.busy && passed <= LONG_ENOUGH && takeTurn(session, session.state.sideToAct === own.sideId ? own : rival)) passed += AN_ORDER;
    session.advance(LOOK);
    passed += LOOK;
  }
}

/** Has a side do what its commander says; whether it did anything. */
function giveOrder(session: TacticalSession, { sideId, commander }: LedSide): boolean {
  const order = commander.decide(session.state, sideId, session.context);
  return order !== null && session.dispatch(order).ok;
}

/** The same in a fight, where whoever has nothing to do, or can't do it, hands the turn on, so that it never stalls. */
function takeTurn(session: TacticalSession, side: LedSide): boolean {
  return giveOrder(session, side) || session.dispatch({ type: "endActivation", sideId: side.sideId }).ok;
}
