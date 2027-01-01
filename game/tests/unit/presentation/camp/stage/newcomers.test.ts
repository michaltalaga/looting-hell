import { beforeEach, describe, expect, it } from "vitest";
import type { WaitingModel } from "../../../../../src/application/view/campGrowthModel";
import { CampBearers } from "../../../../../src/presentation/camp/components/bearers";
import type { Kept } from "../../../../../src/presentation/camp/onFoot/going/goer";
import { layRoad } from "../../../../../src/presentation/camp/road/roadPlan";
import { Newcomers } from "../../../../../src/presentation/camp/stage/newcomers";
import type { Line } from "../../../../../src/presentation/speech/speech";
import { CAMP_PLACES } from "../../../support/campPlaces";
import { building } from "../campFixtures";

const PLAN = layRoad([], CAMP_PLACES[0]!);
const waiting = (villagerId: string, isNew = true): WaitingModel => ({ villagerId, name: villagerId, trade: "Smith", asks: `${villagerId} asks`, needs: "Needs a thing", isNew, thing: null });
const plot = (id: string, whose: WaitingModel | null) => building(id, 0, { waiting: whose, comer: whose?.villagerId ?? null });

let came: { readonly ids: readonly string[]; readonly by: (nth: number) => Kept }[];
let said: Line[];
let there: Set<string>;
let isBandAtTheGate: boolean;
let bearers: CampBearers;
let newcomers: Newcomers;

beforeEach(() => {
  [came, said, there, isBandAtTheGate, bearers] = [[], [], new Set(), false, new CampBearers()];
  const goings = { comeIn: (ids: readonly string[], by: (nth: number) => Kept) => void came.push({ ids, by }), isInPlace: (id: string) => there.has(id) };
  newcomers = new Newcomers({ plan: PLAN, goings, bearers, speech: { say: (lines) => void said.push(...lines) }, isBandAtTheGate: () => isBandAtTheGate });
});

describe("somebody who turned up while the band was away", () => {
  it("comes up from down the road as the band comes home, and says what they need once they are there, once", () => {
    newcomers.come([plot("forge", waiting("smith")), plot("inn", waiting("alewife", false)), plot("stall", null)]);
    expect(came.flatMap(({ ids }) => ids)).toEqual(["smith"]);
    expect(came[0]!.by(0).start.z).toBeLessThan(PLAN.gathers.z);
    newcomers.pass();
    expect(said).toEqual([]);
    there.add("smith").add("alewife");
    newcomers.pass();
    newcomers.pass();
    expect(said).toEqual([{ by: "smith", words: "smith asks" }]);
  });

  it("is there already to buy what the band brings, and says so only once it is through at the gate", () => {
    bearers.settle([{ id: "stall", components: { buys: { wide: 2 } }, standing: () => ({ x: 0, z: 0, turn: 0 }) }]);
    isBandAtTheGate = true;
    there.add("fence");
    newcomers.come([plot("stall", waiting("fence"))]);
    newcomers.pass();
    expect([came.flatMap(({ ids }) => ids), said]).toEqual([[], []]);
    isBandAtTheGate = false;
    newcomers.pass();
    expect(said.map(({ by }) => by)).toEqual(["fence"]);
  });

  it("says nothing any more once the player has seen the camp otherwise", () => {
    newcomers.come([plot("forge", waiting("smith"))]);
    newcomers.end();
    there.add("smith");
    newcomers.pass();
    expect(said).toEqual([]);
  });
});
