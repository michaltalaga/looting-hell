import { expect, it } from "vitest";
import type { Bearer } from "../../../../../src/presentation/camp/components/bearers";
import { CampBearers } from "../../../../../src/presentation/camp/components/bearers";
import type { Components } from "../../../../../src/presentation/camp/components/components";
import { Protests } from "../../../../../src/presentation/camp/components/protests";
import { shutIn } from "../../../../../src/presentation/camp/components/shutIn";
import { POSES } from "../../../../../src/presentation/camp/road/poses";
import { Speech } from "../../../../../src/presentation/speech/speech";

const bearer = (id: string, x: number, components: Components): Bearer => ({ id, components, standing: () => ({ x, z: 0, turn: 0 }) });
const opens = (offer: string): Components => ({ opens: { offer } });
const STAYS_IN: Components = { staysIn: { within: 1 } };

function camp(...settled: readonly Bearer[]): CampBearers {
  const bearers = new CampBearers();
  bearers.settle(settled);
  return bearers;
}

it("finds the nearest thing that somebody stays in, and none for whoever is in nothing or has nothing against it", () => {
  const bearers = camp(bearer("far cage", 5, opens("Far")), bearer("cage", 0.8, opens("Open")), bearer("cask", 0.3, opens("Lift")), bearer("hermit", 0, STAYS_IN), bearer("wanderer", 20, STAYS_IN), bearer("guest", 5, {}));
  expect(shutIn(bearers, "hermit")).toEqual({ thing: "cask", offer: "Lift" });
  for (const id of ["wanderer", "guest", "nobody"]) expect(shutIn(bearers, id)).toBeNull();
});

it("has only whoever won't have it opened say no with all of their body, as high up as they are and for as long as they are heard, once they have the move at hand", () => {
  const speech = new Speech();
  let isReady = false;
  const protests = new Protests(camp(bearer("hermit", 0, STAYS_IN), bearer("porter", 0, {})), speech, () => isReady);
  const arms = { ...POSES["fold-arms"], raised: 1.2 };
  expect(protests.posed("hermit", arms)).toBe(arms);
  speech.say([{ by: "hermit", words: "Hands off!" }]);
  speech.say([{ by: "porter", words: "Hot today." }]);
  expect(protests.posed("hermit", arms)).toBe(arms);
  isReady = true;
  expect(protests.posed("hermit", arms)).toEqual({ ...POSES.refuse, raised: 1.2 });
  expect([protests.isBy("hermit"), protests.isBy("porter")]).toEqual([true, false]);
  expect(protests.posed("porter", arms)).toBe(arms);
  speech.pass(10);
  expect(protests.posed("hermit", arms)).toBe(arms);
});
