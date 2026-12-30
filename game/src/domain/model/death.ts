/** How one of the band died, as it is told of them for good: which kind of death it was, and the names and numbers that belong to it, such as what they went back for. */
export interface Death {
  readonly kind: string;
  readonly of: Readonly<Record<string, string | number>>;
}

/** In a battle nobody saw, so there is nothing to tell but that. */
export const UNSEEN = "unseen";
/** In a battle saved before anybody noted how the band's dead had died. */
export const UNWRITTEN = "unwritten";
/** In no battle at all. */
export const AT_HOME = "at-home";
/** The deaths that no way to die in a battle accounts for. */
export const UNTOLD_DEATHS: readonly string[] = [UNSEEN, UNWRITTEN, AT_HOME];

/** What may be written on a grave, by the kind of death it was: any of these lines, with the death's names and numbers put where they stand in braces, as in "Went back for {loot}." */
export type Epitaphs = Readonly<Record<string, readonly string[]>>;

/** A name or a number of the death that a line has a place for. */
const PLACE = /\{(\w+)\}/g;

export function placesIn(line: string): readonly string[] {
  return [...line.matchAll(PLACE)].flatMap(([, name]) => name ?? []);
}

/** The line with every place in it filled. */
export function filledIn(line: string, fill: (name: string) => string): string {
  return line.replaceAll(PLACE, (_, name: string) => fill(name));
}
