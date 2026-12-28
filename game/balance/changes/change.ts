/** Stands for any id, or any name of a field. */
const ANY = "*";
const FORM = /^([^.=]+)\.([^=]+)=(x?)(-?\d+(?:\.\d+)?)$/;

/** A number of the game's content tried otherwise, to see what would come of it: nothing is written anywhere. */
export interface Change {
  /** The ids that lead to what it is of, the last one its own: a name such as an arquebusier's may stand in two warbands. */
  readonly of: readonly string[];
  /** Where in that the number stands. */
  readonly field: readonly string[];
  readonly to: number;
  /** Whether `to` says how many times what it is now, and not what it is to be. */
  readonly isTimes: boolean;
}

/** Reads a change as it is typed: `archer.cost=80`, `landsknechts/arquebusier.wage.mission=24`, or `*.reward.0.*=x1.2` for everything that has such a number. */
export function readChange(text: string): Change {
  const [, of, field, times, to] = FORM.exec(text) ?? [];
  if (!of || !field || to === undefined) throw new Error(`"${text}" is no change: write it as archer.cost=80, or archer.cost=x1.2 for so many times what it is`);
  return { of: of.split("/"), field: field.split("."), to: Number(to), isTimes: times === "x" };
}

export function describeChange({ of, field, to, isTimes }: Change): string {
  return `${of.join("/")}.${field.join(".")}=${isTimes ? "x" : ""}${to}`;
}

/** The content with these numbers changed, all the rest of it the very same. A change that finds nothing to change, or can't tell which of several things is meant, is refused. */
export function changed<T>(content: T, changes: readonly Change[]): T {
  return changes.reduce((so, change) => {
    const found: string[] = [];
    const after = within(so, change, [], found);
    const isForMany = [...change.of, ...change.field].includes(ANY);
    if (found.length === 0) throw new Error(`Nothing has the number that ${describeChange(change)} changes`);
    if (found.length > 1 && !isForMany) throw new Error(`${describeChange(change)} may mean any of these: ${found.join(", ")}`);
    return after as T;
  }, content);
}

/** This part of the content with the change made wherever its ids lead; `trail` is the ids on the way here, and what was changed is noted in `found`. */
function within(part: unknown, change: Change, trail: readonly string[], found: string[]): unknown {
  if (typeof part !== "object" || part === null) return part;
  const id = !Array.isArray(part) && "id" in part && typeof part.id === "string" ? part.id : null;
  const here = id === null ? trail : [...trail, id];
  const below = overEach(part, (each) => within(each, change, here, found));
  return id !== null && leadsTo(here, change.of) ? put(below, change.field, change, () => found.push(here.join("/"))) : below;
}

/** Whether the last of these ids is the one asked for, and those asked for before it come before it. */
function leadsTo(trail: readonly string[], of: readonly string[]): boolean {
  const isIt = (id: string | undefined, asked: string | undefined) => asked === ANY || id === asked;
  if (!isIt(trail.at(-1), of.at(-1))) return false;
  let asked = of.length - 2;
  for (let at = trail.length - 2; at >= 0 && asked >= 0; at -= 1) if (isIt(trail[at], of[asked])) asked -= 1;
  return asked < 0;
}

function put(part: unknown, [name, ...rest]: readonly string[], change: Change, note: () => void): unknown {
  if (name === undefined) {
    if (typeof part !== "number") return part;
    note();
    const to = change.isTimes ? part * change.to : change.to;
    return change.isTimes && Number.isInteger(part) ? Math.round(to) : to;
  }
  if (typeof part !== "object" || part === null) return part;
  return overEach(part, (each, key) => (name === ANY || name === key ? put(each, rest, change, note) : each));
}

/** The same object or list with each of its values as this makes it: the very same one where nothing came out otherwise. */
function overEach(part: object, make: (value: unknown, key: string) => unknown): unknown {
  const before = Object.entries(part);
  const after = before.map(([key, value]) => [key, make(value, key)] as const);
  if (after.every(([, value], index) => value === before[index]?.[1])) return part;
  return Array.isArray(part) ? after.map(([, value]) => value) : Object.fromEntries(after);
}
