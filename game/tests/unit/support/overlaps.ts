import type { Drawn, Solid } from "./solids";
import { shared } from "./solids";

/** A sleeve may brush against a skirt: two aren't in each other before they share so many small cubes. A fist is 8 of them. */
const BRUSH = 6;

/** Somebody or something that nobody is to be in: what they are made of, by name. */
export interface Present {
  readonly name: string;
  readonly body: Solid;
  /** What they hold; nothing where it lies on the ground, for others to step over. */
  readonly held?: Solid;
}

export const present = (name: string, { body, held }: Drawn, holds = true): Present => (holds ? { name, body, held } : { name, body });

/** Keeps a list of who was found in whom or in what, so that a test can say all of it at once. */
export class Overlaps {
  private readonly found = new Map<string, { readonly cubes: number; readonly when: string }>();

  /** Looks at everybody and everything there is at a moment. `may`: whether these two are to touch, or how many more cubes than a brush they may share. */
  look(when: string, people: readonly Present[], things: readonly Present[] = [], may: (one: string, other: string) => boolean | number = () => false): void {
    people.forEach((one, index) => {
      for (const other of [...people.slice(index + 1), ...things]) {
        const allowed = may(one.name, other.name);
        if (allowed === true) continue;
        for (const [what, mine, theirs] of [["", one.body, other.body], ["what is held by ", one.held, other.body], ["held things: ", one.body, other.held], ["held things of both: ", one.held, other.held]] as const) {
          if (mine && theirs) this.note(`${what}${one.name} in ${other.name}`, shared(mine, theirs) - Number(allowed), when);
        }
      }
    });
  }

  get all(): readonly string[] {
    return [...this.found].map(([what, { cubes, when }]) => `${what}: ${cubes} cubes, ${when}`);
  }

  private note(what: string, cubes: number, when: string): void {
    if (cubes >= BRUSH && cubes > (this.found.get(what)?.cubes ?? 0)) this.found.set(what, { cubes, when });
  }
}
