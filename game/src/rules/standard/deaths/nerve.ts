import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import { metresBetween } from "../../../domain/battle/point";
import type { FightCause } from "../../../domain/battle/tacticalEvents";
import type { Fall, WayToDie } from "../../../domain/rules/deaths";
import { allOf, justBefore } from "./lastDeeds";

/** Nobody of their own nearer than this, in metres, and they were on their own. */
const ON_THEIR_OWN = 8;
/** So many of the enemy within this many metres had them surrounded. */
const SURROUNDED_BY = 3;
const AT_CLOSE_QUARTERS = 2.5;

/** Right after opening a door. */
export const openedTheDoor: WayToDie = {
  kind: "opened-the-door",
  names: [],
  told: (fall) => (allOf(fall, "doorOpened").some((happening) => happening.event.by === fall.fighter.id && justBefore(fall, happening)) ? {} : null),
};

/** In a fight they had begun themselves. */
export const startedIt: WayToDie = {
  kind: "started-it",
  names: [],
  told: (fall) => (causeOf(fall, "attacked")?.by === fall.fighter.id ? {} : null),
};

/** In a fight that began because they were seen. */
export const wasNoticed: WayToDie = {
  kind: "was-noticed",
  names: [],
  told: (fall) => (causeOf(fall, "noticed")?.whom === fall.fighter.id ? {} : null),
};

/** With several of the enemy right round them. */
export const surrounded: WayToDie = {
  kind: "surrounded",
  names: ["count"],
  told: ({ fighter, battle }) => {
    const count = battle.battle.fighters.filter((other) => other.sideId !== fighter.sideId && isStanding(other) && metresBetween(other.at, fighter.at) <= AT_CLOSE_QUARTERS).length;
    return count >= SURROUNDED_BY ? { count } : null;
  },
};

/** When everybody else of the band was down already. */
export const wasTheLast: WayToDie = {
  kind: "was-the-last",
  names: [],
  told: (fall) => (friendsStanding(fall).length === 0 && fall.battle.battle.fighters.some(({ id, sideId }) => sideId === fall.fighter.sideId && id !== fall.fighter.id) ? {} : null),
};

/** A long way ahead of all the others. */
export const wentAhead: WayToDie = {
  kind: "went-ahead",
  names: [],
  told: (fall) => {
    const friends = friendsStanding(fall);
    return friends.length > 0 && friends.every(({ at }) => metresBetween(at, fall.fighter.at) > ON_THEIR_OWN) ? {} : null;
  },
};

/** What the fight they died in began with, where it was this. */
function causeOf(fall: Fall, type: FightCause["type"]): FightCause | null {
  const cause = allOf(fall, "fightBegan").at(-1)?.event.cause;
  return cause && cause.type === type ? cause : null;
}

function friendsStanding({ fighter, battle }: Fall): readonly BattleFighter[] {
  return battle.battle.fighters.filter((other) => other.sideId === fighter.sideId && other.id !== fighter.id && isStanding(other));
}
