import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import { pointsTold } from "./pointsTold";

/** Why what the player ordered ahead is called off: something happened that they couldn't have reckoned with. */
export type CalledOff = "sighted" | "joined" | "struck" | "fallen" | "hindered";

const CALLED_OFF: Readonly<Record<CalledOff, string>> = {
  sighted: "Somebody new is in sight",
  joined: "More of the enemy join the fight",
  struck: "They were struck at",
  fallen: "One of yours has fallen",
  hindered: "It can't be done any more",
};

/** Tells the player that their orders are called off, and why. */
export function describeCalledOff(why: CalledOff): string {
  return `${CALLED_OFF[why]}: what you had ordered ahead is called off.`;
}

/** A sentence a player can read for any refusal in a turn-based battle. */
export function describeTacticalRefusal(refusal: TacticalRefusal): string {
  switch (refusal.code) {
    case "wrongPhase":
      return "That can't be done now.";
    case "notYourTurn":
      return "It isn't your turn.";
    case "enemyStanding":
      return "Some of the enemy are still standing.";
    case "stillMoving":
      return "Wait until they have finished moving.";
    case "nobodySent":
      return "Nobody can get there.";
    case "permitShown":
      return "They want to see your permit first.";
    case "stillFought":
      return "Not with the enemy at their backs: first deal with whoever fights you.";
    case "nothingToBreakDown":
      return "There is nothing to break down.";
    case "notAtDoor":
      return "Only somebody right beside a door can open or close it.";
    case "doorwayTaken":
      return "Somebody stands in the doorway.";
    case "unknownDoor":
      return "There is no such door.";
    case "unknownFind":
      return "There is no such thing there.";
    case "noRoom":
      return "They have no room for that beside what they carry.";
    case "handsFull":
      return "Both their hands are full: they have to put it down first.";
    case "handsFree":
      return "They have nothing in both hands.";
    case "notInFight":
      return "That fighter doesn't know of the fight.";
    case "alreadyActed":
      return "That fighter has already acted this round.";
    case "anotherActing":
      return "Another fighter is acting: end its activation first.";
    case "notActing":
      return "Choose a fighter to act first.";
    case "alreadyBegun":
      return "They have begun to act: end their activation to be done with them.";
    case "tooFar":
      return "That is out of reach.";
    case "tooFewPoints":
      return `That takes ${pointsTold(refusal.needs)}, and they have fewer left.`;
    case "unknownTrait":
      return "They can't do that.";
    case "nothingToLoad":
      return "It is loaded already.";
    case "alreadyUsed":
      return "They have done that once this turn already.";
    case "stunnedLately":
      return "They have been stunned, and can't be again before they have acted.";
    case "nothingLeft":
      return "That fighter can do nothing more this turn.";
    case "unknownSide":
      return "There is no such side.";
    case "unknownFighter":
      return "That fighter isn't on the board.";
    case "notYourFighter":
      return "That fighter isn't yours to command.";
    case "fighterDown":
      return "That fighter is down.";
    case "notAnEnemy":
      return "That fighter is on the same side.";
  }
}
