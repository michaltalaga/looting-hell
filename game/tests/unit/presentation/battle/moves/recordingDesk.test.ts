import { afterAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../../../src/composition/campLooks";
import { FIGURE_SETS } from "../../../../../src/composition/figureSets";
import { RecordingDesk } from "../../../../../src/presentation/battle/babylon/moves/recordingDesk";
import { movesDoing } from "../../../../../src/presentation/camp/people/bandMoves";
import type { CampFigure } from "../../../../../src/presentation/camp/road/campLook";
import type { MovesAsked, RecordedMove } from "../../../../../src/presentation/figures/moves/recordedMove";
import { AS_MODELLED, numbersOf } from "../../../../../src/presentation/figures/moves/recordedMove";
import { readModel } from "../../../support/publicFiles";
import { tinyPart } from "../../../admin/stage/tinyModels";
import { asked } from "../../../support/someMoves";

const look = campLooks(FIGURE_SETS.pixel).lookFor("mad-megs-mob");
const figureOf = (recruitId: string) => look.figureOf({ recruitId }) as CampFigure;
const desks: RecordingDesk[] = [];
const desk = (read = readModel) => {
  const made = new RecordingDesk(read);
  desks.push(made);
  return made;
};
afterAll(() => desks.forEach((each) => each.dispose()));

const sameMove = (one: RecordedMove | undefined, other: RecordedMove | undefined) => {
  if (!one || !other) throw new Error("not recorded");
  expect(one.rows).toBe(other.rows);
  expect(numbersOf(one)).toEqual(numbersOf(other));
};

describe("recording moves where nothing is drawn", () => {
  /** An archer, whose arrow is put away far under the ground between shots, and who is lent the camp's moves. */
  const archer = figureOf("archer");
  const kneeling = movesDoing("tend", archer);

  it("records a move alike whatever was played before it, one that another model lends too", async () => {
    const fresh = await desk().record(kneeling);
    const used = desk();
    await used.record(asked(archer.body, ["attack", "death"]));
    sameMove((await used.record(kneeling)).get("tend"), fresh.get("tend"));
    expect(fresh.get("tend")?.isLent).toBe(true);
  });

  it("gives a body's own moves from the body, leaves out those neither has, and only their beginnings where nobody moves", async () => {
    const lent = kneeling.lent as NonNullable<MovesAsked["lent"]>;
    const here = desk();
    const moves = await here.record(asked(archer.body, ["idle", "tend", "somersault"], { lent }));
    expect([...moves.keys()]).toEqual(["idle", "tend"]);
    expect([...moves.values()].map(({ isLent }) => isLent)).toEqual([false, true]);
    const still = await here.record(asked(archer.body, ["idle"], { still: true }));
    expect(still.get("idle")?.rows).toBeLessThan(moves.get("idle")?.rows ?? 0);
  });

  it("records how a body stands as modelled where it has none of the moves", async () => {
    const moves = await desk().record(asked(archer.body, ["somersault"]));
    expect([...moves].map(([clip, { rows }]) => [clip, rows])).toEqual([[AS_MODELLED, 1]]);
  });

  it("fails for a model without bones, and reads one again that couldn't be read", async () => {
    await expect(desk(() => Promise.resolve(tinyPart() as Uint8Array<ArrayBuffer>)).record(asked("chest", ["idle"]))).rejects.toThrow();
    let isOnline = false;
    const flaky = desk((url) => (isOnline ? readModel(url) : Promise.reject(new Error("offline"))));
    await expect(flaky.record(asked(archer.body, ["idle"]))).rejects.toThrow();
    isOnline = true;
    expect((await flaky.record(asked(archer.body, ["idle"]))).has("idle")).toBe(true);
  });
});
