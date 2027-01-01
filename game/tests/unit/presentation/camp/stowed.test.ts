import { describe, expect, it } from "vitest";
import type { StowedModel } from "../../../../src/application/view/stowedModel";
import { CampBearers } from "../../../../src/presentation/camp/components/bearers";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import type { CampModels } from "../../../../src/presentation/camp/stage/campModels";
import { Stowed } from "../../../../src/presentation/camp/stage/stowed";

const PLAN = layRoad([]);
/** Each of them has places of their own, by how far along the camp these are. */
const PLACES = { farmer: [4, 6], guard: [-4] } as const;

let nth = 0;
const thing = (ownerId: string, propId: string): StowedModel => ({ id: `mission ${(nth += 1)}`, ownerId, propId });

/** A camp in which these have places to put things away, with what stands there written down. */
function camp(places: Readonly<Record<string, readonly number[]>> = PLACES) {
  const there = new Map<string, { readonly x: number; readonly model: string; isSeen: boolean }>([["barrel", { x: 0, model: "barrel", isSeen: true }]]);
  const models = {
    place: (name: string, { x, model }: { readonly x: number; readonly model: string }) => void there.set(name, { x, model, isSeen: there.get(name)?.isSeen ?? true }),
    show: (name: string, isSeen: boolean) => void there.set(name, { ...there.get(name)!, isSeen }),
    isShown: (name: string) => there.get(name)?.isSeen ?? false,
    keepOnly: (kept: (name: string) => boolean) => {
      for (const name of [...there.keys()]) if (!kept(name)) there.delete(name);
    },
  };
  const bearers = new CampBearers();
  const lay = (now: Readonly<Record<string, readonly number[]>>) => bearers.settle(Object.entries(now).flatMap(([whose, along]) => along.map((x) => ({ id: `${whose} ${x}`, components: { stows: { whose } }, standing: () => ({ x, z: -5, turn: 0 }) }))));
  lay(places);
  const stowed = new Stowed({ models: models as unknown as CampModels, plan: PLAN, look: { sceneryModel: (model) => model }, bearers });
  return { stowed, lay, seen: () => [...there.values()].filter(({ isSeen, model }) => isSeen && model !== "barrel").map(({ x, model }) => `${model} at ${x}`).toSorted(), hasTheRest: () => there.has("barrel") };
}

describe("what those who live in the camp keep", () => {
  it("stands in its owner's own places, filled in the order it came", () => {
    const { stowed, seen } = camp();
    stowed.settle([thing("farmer", "chest"), thing("guard", "seal"), thing("farmer", "hoard")]);
    expect(seen()).toEqual(["props/chest at 4", "props/hoard at 6", "props/seal at -4"]);
    expect(stowed.names).toHaveLength(3);
  });

  it("isn't seen in its place while its owner still brings it there, and all else is", () => {
    const { stowed, seen } = camp();
    stowed.settle([thing("farmer", "chest"), thing("farmer", "hoard"), thing("guard", "seal")]);
    stowed.keepOut(["farmer"]);
    expect(seen()).toEqual(["props/chest at 4", "props/seal at -4"]);
    expect(stowed.names).toHaveLength(2);
    expect(stowed.placeOf("farmer")).toMatchObject({ x: 6, z: -5 });
    stowed.keepOut([]);
    expect(seen()).toContain("props/hoard at 6");
  });

  it("isn't seen where there is no place for it, and whoever is brought it knows of none, but those before it stay", () => {
    const { stowed, seen } = camp();
    stowed.settle([thing("guard", "seal"), thing("guard", "form"), thing("nobody", "chest")]);
    expect(seen()).toEqual(["props/seal at -4"]);
    expect([stowed.placeOf("guard"), stowed.placeOf("nobody"), stowed.placeOf("farmer")]).toEqual([null, null, null]);
    stowed.keepOut(["guard"]);
    expect(seen()).toEqual(["props/seal at -4"]);
  });

  it("goes where its place goes, and is gone with it, or once it is theirs no more, with nothing else touched", () => {
    const { stowed, lay, seen, hasTheRest } = camp();
    const chest = thing("farmer", "chest");
    stowed.settle([chest]);
    lay({ farmer: [9] });
    stowed.settle([chest]);
    expect(seen()).toEqual(["props/chest at 9"]);
    lay({});
    stowed.settle([chest]);
    expect(seen()).toEqual([]);
    lay(PLACES);
    stowed.settle([chest]);
    stowed.settle([]);
    expect([seen(), stowed.names, hasTheRest()]).toEqual([[], [], true]);
  });
});
