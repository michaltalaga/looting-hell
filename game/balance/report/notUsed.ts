import type { CommandType } from "../../src/application/commands/command.ts";
import { STANDARD_COMMAND_HANDLERS } from "../../src/application/commands/handlers.ts";
import { HABITS } from "../player/habits.ts";

/** What a player does on every mission, in `play/onAMission.ts`. */
const ON_A_MISSION: readonly CommandType[] = ["chooseMission", "toggleMuster", "joinBattle", "recordBattle", "enterCamp"];
/** What isn't a player's to do, or changes nothing in a campaign: going from screen to screen, and what is there for whoever makes the game. */
const NOT_PLAYING: readonly CommandType[] = ["goTo", "removeImprovement", "grantFunds", "setStatuses", "setMilestones", "keepMoment", "goBack", "updateFighters"];

/** A warning where the game lets a player do something that the simulator's never does, as it is newer than them: what it says of the economy leaves that out. */
export function notUsed(known: readonly CommandType[] = [...ON_A_MISSION, ...NOT_PLAYING, ...HABITS.flatMap(({ gives }) => gives)]): readonly string[] {
  const unknown = Object.keys(STANDARD_COMMAND_HANDLERS).filter((type) => !(known as readonly string[]).includes(type));
  return unknown.length === 0 ? [] : [`Beware: the player of the simulator never does this, which the game allows: ${unknown.join(", ")}. Give them a habit for it (balance/player/habits.ts), or say there that it isn't playing (balance/report/notUsed.ts).`];
}
