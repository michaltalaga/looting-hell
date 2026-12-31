import type { BattleLine, LoggedBattle } from "../../src/domain/battle/battleLine.ts";
import type { TacticalFact } from "../../src/domain/battle/tacticalEvents.ts";
import { battleCourse } from "../../src/domain/battle/applyTacticalEvent.ts";

export type LoggedStep = Extract<BattleLine, { step: unknown }>;
export type LoggedRefusal = Extract<BattleLine, { refused: unknown }>;

/** A battle that somebody fought, as its log has it. */
export interface PlayedBattle {
  /** The log's name. */
  readonly name: string;
  readonly about: LoggedBattle;
  /** Everything in the order it came, what was later gone back from too. */
  readonly lines: readonly (LoggedStep | LoggedRefusal)[];
  readonly steps: readonly LoggedStep["step"][];
}

/** How a battle came to its end; `brokenOff`: nobody saw it, as the player had left the page. */
export type Outcome = "won" | "lost" | "retreated" | "endedByHand" | "brokenOff";

/** The battle a log tells of, or null where there is too little of it. */
export function readBattle(name: string, log: string): PlayedBattle | null {
  const [first, ...rest] = log.split("\n").filter((line) => line !== "").map((line) => JSON.parse(line) as BattleLine);
  const lines = rest.flatMap((line) => ("battle" in line ? [] : [line]));
  const steps = lines.flatMap((line) => ("step" in line ? [line.step] : []));
  if (!first || !("battle" in first) || steps[0]?.events[0]?.type !== "battleOpened") return null;
  return { name, about: first.battle, lines, steps };
}

/** All that happened in it, without what was gone back from. */
export const courseOf = ({ steps }: PlayedBattle): readonly TacticalFact[] => battleCourse(steps, steps.length);

/** How long it was played for, in milliseconds. */
export const lengthOf = ({ lines }: PlayedBattle): number => lines.at(-1)?.at ?? 0;

export function outcomeOf(course: readonly TacticalFact[], sideId: string): Outcome {
  const came = new Set(course.map(({ type }) => type));
  if (came.has("endedByHand")) return "endedByHand";
  // Leaving the field wins it for the other side.
  if (came.has("retreated")) return "retreated";
  const winner = course.findLast((event) => event.type === "battleWon")?.sideId;
  return winner === undefined ? "brokenOff" : winner === sideId ? "won" : "lost";
}
