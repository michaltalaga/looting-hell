import { WALKS } from "../../camp/onFoot/rooms";
import { isSamePlace } from "../../camp/onFoot/samePlace";
import { APART, Turns } from "../../camp/onFoot/takingTurns";
import { walks } from "../../camp/onFoot/walking";
import type { Field } from "./field";
import { PACE } from "./field";

/** Whoever isn't in their place goes back to it once done where they are, one after another, so that nobody walks into anybody. */
export function goBack(field: Field, now: number): void {
  const turns = new Turns();
  const away = field.able
    .map((id) => {
      const from = Math.max(now, field.performerOf(id).freeAt);
      return { id, from, at: field.performerOf(id).at(from) };
    })
    .filter(({ id, at }) => !isSamePlace(at, field.homeOf(id)))
    // Those who can go first are sent first, as their turns are reckoned from then on.
    .toSorted((one, other) => one.from - other.from);
  for (const [turn, { id, from, at }] of away.entries()) {
    const there = field.steps(id, at, field.homeOf(id), PACE.usual, now);
    const walking = field.rooms(id, WALKS);
    const { setsOff } = turns.after(Math.max(now + turn * APART, from), { id, there, stays: 0, back: [], rooms: { walking, there: walking } });
    field.performerOf(id).thereafter(setsOff, walks(there));
  }
}
