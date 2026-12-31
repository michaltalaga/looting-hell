/** Something that a stray dog may drag into a camp, though it isn't his. It is worth nothing: there is only its story. Where he has it from says so itself. */
export interface FindDefinition {
  readonly id: string;
  /** The drollery it is a part of, by id: without that he leaves it where it is. */
  readonly drollery: string;
  /** Whether there is one of each of the dead, from their grave. */
  readonly ofTheDead?: boolean;
  /** What it is called; `{dead}` stands for the name of whoever it was buried with, here and in its story. */
  readonly name: string;
  readonly story: string;
}

/** What stands for the name of whoever a find was buried with. */
const THE_DEAD = "{dead}";

/** What is told of a find from the grave of somebody of this name. */
export const toldOf = (words: string, dead: string): string => words.replaceAll(THE_DEAD, dead);

/** What is wrong with a theme's finds: one that no drollery brings, or that names somebody dead though it is nobody's. */
export function findProblems(finds: readonly FindDefinition[], drolleries: ReadonlySet<string>): string[] {
  return finds.flatMap(({ id, drollery, ofTheDead, name, story }) => [
    ...(drolleries.has(drollery) ? [] : [`find ${id}: unknown drollery "${drollery}"`]),
    ...(!ofTheDead && [name, story].some((words) => words.includes(THE_DEAD)) ? [`find ${id}: tells of somebody dead, but isn't "ofTheDead"`] : []),
  ]);
}
