import { expect, it, onTestFinished } from "vitest";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { campStageOf } from "../../../support/campStages";
import { sceneOfModels } from "../../../support/sceneOfModels";
import { building, quietCamp, relic } from "../campFixtures";

const KEPT = ["toe-of-st-servatius", "feather-of-gabriel", "arm-of-st-christopher", "coals-of-st-lawrence", "devils-ledger-page"];

/** Mad Meg's camp with its Reliquary, and what of the relics in it is to be seen. `still`: whether what is built stands there at once. */
function reliquary(still = true) {
  const { stage, things, drawn } = campStageOf("mad-megs-mob", sceneOfModels(onTestFinished), { still: () => still });
  const { models, sites } = stage;
  const shown = () => models.names.filter((name) => name.startsWith("relic "));
  return {
    stage,
    drawn,
    shown,
    keep: async (level: number, relics: readonly string[], id = "reliquary") => {
      const buildings = [building(id, level, { relics: relics.map(relic) })];
      stage.build(buildings);
      stage.settle(quietCamp({ buildings, band: [] }), false);
      await drawn();
    },
    /** Where each relic stands, and which model it is, by what it is drawn of. */
    relics: () => shown().map((name) => ({ bounds: models.boundsOf(name)!, corners: things().get(name)!.reduce((sum, mesh) => sum + mesh.getTotalVertices(), 0) })),
    house: () => {
      const corners = sites.cornersOf("reliquary");
      return { min: corners.reduce((one, other) => Vector3.Minimize(one, other)), max: corners.reduce((one, other) => Vector3.Maximize(one, other)) };
    },
  };
}

const middle = ({ min, max }: { readonly min: Vector3; readonly max: Vector3 }) => Vector3.Center(min, max);

it("shows the relics a band keeps in the building they lie in, each in a window of its own, those there first left where they were", async () => {
  const { keep, relics, house } = reliquary();
  await keep(1, KEPT.slice(0, 2));
  const [first, second, ...none] = relics();
  expect(none).toEqual([]);
  await keep(1, KEPT.slice(0, 3));
  const after = relics();
  expect(after).toHaveLength(3);
  expect(after.slice(0, 2)).toEqual([first, second]);
  const { min, max } = house();
  for (const { bounds } of after) {
    for (const axis of ["x", "y", "z"] as const) {
      expect(bounds.min[axis]).toBeGreaterThan(min[axis]);
      expect(bounds.max[axis]).toBeLessThan(max[axis]);
    }
    for (const other of after) if (other.bounds !== bounds) expect(Vector3.Distance(middle(bounds), middle(other.bounds))).toBeGreaterThan(0.5);
  }
});

it("goes by the order they came in alone, whatever they are", async () => {
  const { keep, relics } = reliquary();
  const [toe, feather] = KEPT as [string, string];
  await keep(1, [toe, feather]);
  const [one, other] = relics();
  await keep(1, [feather, toe]);
  const turned = relics();
  expect(turned.map(({ corners }) => corners)).toEqual([other!.corners, one!.corners]);
  for (const [index, { bounds }] of turned.entries()) expect(middle(bounds).x).toBeCloseTo(middle([one, other][index]!.bounds).x, 1);
});

it("has room for more of them a level higher, and shows no more than that", async () => {
  const { keep, shown } = reliquary();
  await keep(1, KEPT);
  const few = shown().length;
  expect(few).toBeLessThan(KEPT.length);
  await keep(2, KEPT);
  expect(shown()).toHaveLength(KEPT.length);
});

it("keeps the latest of a kind out of its window while somebody brings it, ready to stand there at once, and knows where that is", async () => {
  const { stage: { relics, models }, keep, shown } = reliquary();
  const [toe, feather] = KEPT as [string, string];
  await keep(1, [toe, feather, toe]);
  const isShown = () => shown().map((name) => models.isShown(name));
  const last = shown()[2]!;
  relics.keepOut(toe);
  expect(isShown()).toEqual([true, true, false]);
  const window = relics.windowOf(toe);
  if (window === null || window === "not yet") throw new Error("It has no window");
  const { min, max } = models.boundsOf(last)!;
  expect([window.x, window.z]).toEqual([expect.closeTo((min.x + max.x) / 2, 1), expect.closeTo((min.z + max.z) / 2, 1)]);
  expect(window.height).toBeCloseTo(min.y, 1);
  expect(window.over).toBeGreaterThan(0.5);
  expect(window.over).toBeLessThan(4);
  relics.keepOut(null);
  expect(isShown()).toEqual([true, true, true]);
});

it("has no window for a relic that isn't there, nor for one too many, and not yet one in a building that goes up", async () => {
  const { stage: { relics }, keep } = reliquary();
  await keep(1, KEPT);
  expect(relics.windowOf(KEPT[4]!)).toBeNull();
  expect(relics.windowOf("nothing")).toBeNull();
  const { stage, keep: raise } = reliquary(false);
  await raise(0, []);
  await raise(1, KEPT.slice(0, 1));
  expect(stage.sites.busy).toBe(true);
  expect(stage.relics.windowOf(KEPT[0]!)).toBe("not yet");
});

it("shows none of them once it is torn down, nor in a building with no windows for them", async () => {
  const { keep, shown } = reliquary();
  await keep(1, KEPT);
  await keep(0, []);
  expect(shown()).toEqual([]);
  await keep(1, KEPT, "cauldron-forge");
  expect(shown()).toEqual([]);
});

it("keeps them out of the way while the building goes up, and shows them once it stands", async () => {
  const { stage, keep, shown } = reliquary(false);
  await keep(0, []);
  await keep(1, KEPT.slice(0, 2));
  let looks = 0;
  for (; stage.sites.busy && looks < 600; looks += 1) {
    expect(shown()).toEqual([]);
    stage.update(0.1, 1, true);
  }
  expect(looks).toBeGreaterThan(10);
  await keep(1, KEPT.slice(0, 2));
  expect(shown()).toHaveLength(2);
});
