/** What one change made happen, in order. Steps are numbered from one, in the order they came. */
export interface Step<Event> {
  readonly number: number;
  readonly events: readonly Event[];
}

/** It all went back to how it stood after an earlier step of its chronicle. Only the chronicle knows what that was. */
export interface WentBack {
  readonly type: "wentBack";
  readonly to: number;
}

/**
 * The steps that led to how things stood after one of them, in order, from the event that opened it all. Going back is
 * a step like any other and nothing is ever struck out, so what was played before going back can be gone back to as
 * well; what was gone back from is left out of the way that led here.
 */
export function wayTo<S extends Step<{ readonly type: string }>>(steps: readonly S[], number: number, opening: string): readonly S[] {
  const byNumber = new Map(steps.map((step) => [step.number, step]));
  const latestFirst: S[] = [];
  let next: number | null = number;
  while (next !== null) {
    const step = byNumber.get(next);
    if (!step) throw new Error(`There is no step ${next}`);
    const from = step.events.findLastIndex(({ type }) => type === "wentBack" || type === opening);
    const last = step.events[from];
    latestFirst.push(last && isWentBack(last) ? { ...step, events: step.events.slice(from + 1) } : { ...step, events: step.events.slice(Math.max(from, 0)) });
    next = last ? before(step.number, last) : step.number - 1;
  }
  return latestFirst.reverse();
}

/** The last step things stand after: where the latest only went back, the one gone back to. */
export function standsAfter<S extends Step<{ readonly type: string }>>(steps: readonly S[]): S | undefined {
  let last = steps.at(-1);
  for (let event = last?.events.at(-1); event && isWentBack(event); event = last?.events.at(-1)) {
    const { to } = event;
    last = steps.find(({ number }) => number === to);
  }
  return last;
}

/** The step to go on from, from one that goes back or opens it all: the one gone back to, or none. */
function before(number: number, event: { readonly type: string }): number | null {
  if (!isWentBack(event)) return null;
  if (event.to >= number) throw new Error(`Step ${number} goes back to a later one`);
  return event.to;
}

function isWentBack(event: { readonly type: string }): event is WentBack {
  return event.type === "wentBack";
}
