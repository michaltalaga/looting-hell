import { exults } from "./acts";
import type { Field } from "./field";

/** Whoever rises a level waits for the one before for so long, or for less where there are many, in seconds. */
const NEXT_RISES = 1.5;
/** Whoever walks nearer than this to somebody, to their left or right, passes in front of them or behind them, in metres; and how often that is looked at, in seconds. */
const PASSING = 0.8;
const LOOKS_EVERY = 0.1;

/** These raise what they hold to the sky, those who can, one after another, each once back in their place with nobody walking past them any more; says when each does. */
export function exult(field: Field, ids: readonly string[], now: number, within: number): ReadonlyMap<string, number> {
  const next = Math.min(NEXT_RISES, within / Math.max(1, ids.length));
  const clear = ids.map((id) => ({ id, at: aloneAt(field, id, now) })).toSorted((a, b) => a.at - b.at);
  let from = now - next;
  return new Map(clear.map(({ id, at }) => {
    from = Math.max(from + next, at);
    const performer = field.performerOf(id);
    if (field.able.includes(id) && !field.isLaden(id)) performer.thereafter(from, exults(performer.at(from)));
    return [id, from];
  }));
}

/** When somebody stands in their place and nobody passes in front of them or behind them any more. */
function aloneAt(field: Field, id: string, now: number): number {
  const performer = field.performerOf(id);
  const { x } = field.homeOf(id);
  const passing = [...field.members.keys()].map((other) => field.performerOf(other)).filter((other) => other !== performer && other.freeAt > now);
  for (let at = field.freeAt; at > performer.freeAt; at -= LOOKS_EVERY) {
    if (passing.some((other) => at < other.freeAt && Math.abs(other.at(at).x - x) < PASSING)) return at + LOOKS_EVERY;
  }
  return Math.max(now, performer.freeAt);
}
