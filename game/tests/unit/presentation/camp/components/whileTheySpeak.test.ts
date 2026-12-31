import { expect, it } from "vitest";
import type { Bearer } from "../../../../../src/presentation/camp/components/bearers";
import { CampBearers } from "../../../../../src/presentation/camp/components/bearers";
import type { Components } from "../../../../../src/presentation/camp/components/components";
import { WhileTheySpeak } from "../../../../../src/presentation/camp/components/whileTheySpeak";
import { POSES } from "../../../../../src/presentation/camp/road/poses";
import { Speech } from "../../../../../src/presentation/speech/speech";

const bearer = (id: string, components: Components): Bearer => ({ id, components, standing: () => ({ x: 0, z: 0, turn: 0 }) });

it("has only whoever does something else while they speak do that, as high up as they are and for as long as they are heard, once they have the move at hand", () => {
  const [speech, bearers] = [new Speech(), new CampBearers()];
  bearers.settle([bearer("hermit", { whenSpeaking: { doing: "refuse" } }), bearer("clerk", { whenSpeaking: { doing: "keep-desk" } }), bearer("porter", {})]);
  let isReady = false;
  const speaking = new WhileTheySpeak(bearers, speech, () => isReady);
  const arms = { ...POSES["fold-arms"], raised: 1.2 };
  expect(speaking.posed("hermit", arms)).toBe(arms);
  speech.say([{ by: "hermit", words: "Hands off!" }]);
  speech.say([{ by: "porter", words: "Hot today." }]);
  expect(speaking.posed("hermit", arms)).toBe(arms);
  isReady = true;
  expect(speaking.posed("hermit", arms)).toEqual({ ...POSES.refuse, raised: 1.2 });
  expect([speaking.isNow("hermit"), speaking.isNow("porter"), speaking.isNow("clerk")]).toEqual([true, false, false]);
  for (const id of ["porter", "clerk"]) expect(speaking.posed(id, arms), id).toBe(arms);
  speech.say([{ by: "clerk", words: "Next!" }]);
  expect(speaking.posed("clerk", POSES["nod-off"])).toEqual(POSES["keep-desk"]);
  speech.pass(10);
  expect(speaking.posed("hermit", arms)).toBe(arms);
});
