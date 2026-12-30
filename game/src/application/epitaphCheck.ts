import type { Epitaphs } from "../domain/model/death";
import { placesIn, UNTOLD_DEATHS } from "../domain/model/death";
import type { WayToDie } from "../domain/rules/deaths";

/** What is wrong with what a theme has written on graves: a kind of death with no line, lines for one there isn't, and a place in a line for what isn't known of that death. */
export function epitaphProblems(epitaphs: Epitaphs, ways: readonly Pick<WayToDie, "kind" | "names">[]): string[] {
  const known = new Map<string, readonly string[]>([...ways.map(({ kind, names }) => [kind, names] as const), ...UNTOLD_DEATHS.map((kind) => [kind, []] as const)]);
  return [
    ...[...known.keys()].filter((kind) => !epitaphs[kind]?.length).map((kind) => `epitaphs: none for a death of the kind "${kind}"`),
    ...Object.keys(epitaphs).filter((kind) => !known.has(kind)).map((kind) => `epitaphs: nobody dies in the way "${kind}"`),
    ...Object.entries(epitaphs).flatMap(([kind, lines]) => lines.flatMap(placesIn).filter((name) => known.has(kind) && !known.get(kind)?.includes(name)).map((name) => `epitaphs: nobody knows "${name}" of a death of the kind "${kind}"`)),
  ];
}
