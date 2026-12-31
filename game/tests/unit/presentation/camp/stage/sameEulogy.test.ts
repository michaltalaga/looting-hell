import { expect, it } from "vitest";
import type { Sex } from "../../../../../src/presentation/camp/road/eulogy";
import { sameForAll } from "../../../../../src/presentation/camp/stage/sameEulogy";
import type { Line } from "../../../../../src/presentation/speech/speech";
import { WOMAN } from "../campFixtures";

const WORDS = { woman: "she", man: "he", neither: "it", both: "both", all: "all" };
const DEAD: Readonly<Record<string, Sex | null>> = { trui: "woman", hans: "man", hound: null };

/** What the priest says over these, one after another, on one day. */
function saidOver(dead: readonly string[], hasWords = true): readonly Line[] {
  const said: Line[] = [];
  const eulogize = sameForAll({ words: hasWords ? WORDS : undefined, figures: { of: (id) => (id in DEAD ? { ...WOMAN, sex: DEAD[id] ?? null } : null) }, speech: { say: (lines) => said.push(...lines) } });
  for (const [before, id] of dead.entries()) eulogize("priest", id, before);
  return said;
}

it.each([["trui", "she"], ["hans", "he"], ["hound", "it"], ["nobody-knows", "it"]])("the priest speaks of %s as what they were", (id, words) => {
  expect(saidOver([id])).toEqual([{ by: "priest", words }]);
});

it("the priest says of the next one buried on the same day that both were, and of any more that all were", () => {
  expect(saidOver(["trui", "hans", "trui", "hans"]).map(({ words }) => words)).toEqual(["she", "both", "all", "all"]);
});

it("the priest says nothing where there are no words for it", () => {
  expect(saidOver(["trui"], false)).toEqual([]);
});
