import type { BattleFighter } from "../../../../domain/battle/battleState";
import { pointsOf } from "../../../../domain/battle/strikes";
import type { TacticalState } from "../../../../domain/battle/tacticalState";
import { toLoad } from "../../../../domain/battle/toLoad";
import type { AskShown } from "../../../view/battle/battlePicture";
import { pointsTold } from "../pointsTold";
import type { TacticalContext } from "../tacticalCommands";
import { handleTacticalCommand } from "../tacticalCommands";
import { describeTacticalRefusal } from "../whyNot";

/** The one acting told to load, for each weapon they have shot with: it stands there too when they have too few points left for it, as the sign that it is empty. */
export function loadingShown(state: TacticalState, fighter: BattleFighter, context: TacticalContext): readonly AskShown[] {
  const { id: fighterId, sideId } = fighter;
  return toLoad(state, fighter, context).map(({ weapon, points }) => {
    const intent = { type: "load", fighterId, weaponId: weapon.id } as const;
    const outcome = handleTacticalCommand(state, { ...intent, sideId }, context);
    return {
      fighterId,
      label: "Load",
      cost: pointsTold(points),
      intent,
      enabled: outcome.ok,
      reason: outcome.ok ? null : describeTacticalRefusal(outcome.refusal),
      tells: `The ${weapon.name} is empty. It is loaded by itself as the turn ends, if ${pointsTold(points)} are left by then. If not, the next shot takes ${pointsTold(pointsOf(weapon, fighter, context).points)}.`,
      isAsked: false,
    };
  });
}
