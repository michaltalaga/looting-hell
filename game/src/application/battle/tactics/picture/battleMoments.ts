import type { BattleState } from "../../../../domain/battle/battleState";
import { findBattleFighter, lastSideStanding } from "../../../../domain/battle/battleState";
import type { TacticalSessionEvent } from "../../../../domain/battle/tacticalEvents";
import type { BattleMoment } from "../../../view/battle/battleToShow";

/** What is shown of something that has just happened in a battle, which stands so now; null for what shows by itself, or not at all. */
export function momentOf(event: TacticalSessionEvent, battle: BattleState): BattleMoment | null {
  switch (event.type) {
    case "fightBegan":
    case "permitAsked":
    case "permitHanded":
    case "permitAccepted":
    case "retreated":
    case "battleWon":
    case "wentBack":
      return { type: event.type };
    case "fightEnded":
      return { type: "fightEnded", isFieldClear: lastSideStanding(battle) !== null };
    case "strikeRolled": {
      const { attackerId, defenderId, wounds, criticals } = event;
      return { type: "blowLanded", attackerId, defenderId, wounds, isCritical: criticals > 0 };
    }
    case "hurt": {
      const { fighterId, by, wounds, how } = event;
      return { type: "hurt", fighterId, byId: by, wounds, crashes: how === "crashed" };
    }
    case "fighterDown":
      return placed("fighterDown", event.fighterId, battle);
    case "prizeCarriedOut":
      return placed("gotAway", event.fighterId, battle);
    case "brokenDown":
      return placed("gaveWay", event.fighterId, battle);
    default:
      return null;
  }
}

/** What happened to a fighter, where they are, or come to lie once they get there. */
function placed(type: "fighterDown" | "gotAway" | "gaveWay", fighterId: string, battle: BattleState): BattleMoment | null {
  const fighter = findBattleFighter(battle, fighterId);
  const at = fighter?.route.at(-1) ?? fighter?.at;
  if (!at) return null;
  return type === "fighterDown" ? { type, fighterId, at } : { type, at };
}
