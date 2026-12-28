import { describe, expect, it } from "vitest";
import type { MoveOrder } from "../../../../../src/presentation/figures/moves/keptMoves";
import { KeptMoves } from "../../../../../src/presentation/figures/moves/keptMoves";
import type { RecordedMoves } from "../../../../../src/presentation/figures/moves/recordedMove";
import { AS_MODELLED } from "../../../../../src/presentation/figures/moves/recordedMove";
import { asked, move } from "../../../support/someMoves";

/** Records every clip that bodies have, by default all asked for, and notes what it was asked. */
function recorder(record: (order: MoveOrder) => Promise<RecordedMoves> = async ({ asked: { clips } }) => new Map([...clips.keys()].map((clip) => [clip, move()]))) {
  const orders: MoveOrder[] = [];
  return {
    orders,
    /** The clips of each order. */
    clips: () => orders.map(({ asked: { clips } }) => [...clips.keys()]),
    record: (order: MoveOrder) => {
      orders.push(order);
      return record(order);
    },
  };
}

describe("the moves that are kept", () => {
  it("are recorded once each, whoever asks for them, and only those not asked for yet", async () => {
    const recorders = recorder();
    const moves = new KeptMoves(recorders);
    const [first, second] = await Promise.all([moves.recorded(asked("hag", ["idle", "walk"])), moves.recorded(asked("hag", ["walk", "run"]))]);
    expect(recorders.clips()).toEqual([["idle", "walk"], ["run"]]);
    expect(second.get("walk")).toBe(first.get("walk"));
    expect([...(await moves.recorded(asked("hag", ["run", "idle"]))).keys()]).toEqual(["run", "idle"]);
    expect(recorders.orders).toHaveLength(2);
  });

  it("are other ones for another body, another thickness, or only the beginning of each", async () => {
    const recorders = recorder();
    const moves = new KeptMoves(recorders);
    for (const other of [asked("hag", ["idle"]), asked("brute", ["idle"]), asked("hag", ["idle"], { leftOut: new Set(["peg"]) }), asked("hag", ["idle"], { still: true })]) await moves.recorded(other);
    expect(recorders.orders).toHaveLength(4);
  });

  it("are a body's own whatever it is lent, while those of a lender are only for whoever is lent the same", async () => {
    const recorders = recorder(async ({ asked: { clips } }) => new Map([...clips.keys()].map((clip) => [clip, move(4, clip === "kneel")])));
    const moves = new KeptMoves(recorders);
    const lent = { model: "camp clips", after: "idle" };
    await moves.recorded(asked("hag", ["idle", "kneel"], { lent }));
    await moves.recorded(asked("hag", ["idle"]));
    expect(recorders.clips()).toEqual([["idle", "kneel"]]);
    await moves.recorded(asked("hag", ["kneel"], { lent: { ...lent, model: "other clips" } }));
    expect(recorders.clips()).toEqual([["idle", "kneel"], ["kneel"]]);
  });

  it("are the body as it is modelled where it has none of those asked for", async () => {
    const recorders = recorder(async ({ asked: { clips } }) => new Map(clips.has(AS_MODELLED) ? [[AS_MODELLED, move()]] : []));
    const moves = new KeptMoves(recorders);
    expect([...(await moves.recorded(asked("chest", ["idle"]))).keys()]).toEqual([AS_MODELLED]);
    await moves.recorded(asked("chest", ["idle"]));
    expect(recorders.orders).toHaveLength(2);
  });

  it("are recorded in the background when asked for ahead, until a picture waits for them", async () => {
    const { promise, resolve } = Promise.withResolvers<RecordedMoves>();
    const recorders = recorder(() => promise);
    const moves = new KeptMoves(recorders);
    moves.ahead(asked("hag", ["unpack"]));
    expect(recorders.orders.map(({ isAwaited }) => isAwaited)).toEqual([false]);
    const awaited = moves.recorded(asked("hag", ["unpack"]));
    expect(recorders.orders.map(({ isAwaited }) => isAwaited)).toEqual([true]);
    resolve(new Map([["unpack", move()]]));
    expect((await awaited).has("unpack")).toBe(true);
  });

  it("are recorded again once that has failed", async () => {
    let isBroken = true;
    const recorders = recorder(async () => {
      if (isBroken) throw new Error("offline");
      return new Map([["idle", move()]]);
    });
    const moves = new KeptMoves(recorders);
    moves.ahead(asked("hag", ["idle"]));
    await expect(moves.recorded(asked("hag", ["idle"]))).rejects.toThrow();
    isBroken = false;
    expect((await moves.recorded(asked("hag", ["idle"]))).has("idle")).toBe(true);
  });

  it("make room for new ones, those not asked for the longest first", async () => {
    const recorders = recorder(async ({ asked: { clips } }) => new Map([...clips.keys()].map((clip) => [clip, move(400)])));
    const moves = new KeptMoves(recorders, 1000);
    for (const model of ["a", "b", "a", "c"]) await moves.recorded(asked(model, ["idle"]));
    expect(recorders.orders).toHaveLength(3);
    await moves.recorded(asked("a", ["idle"]));
    expect(recorders.orders).toHaveLength(3);
    await moves.recorded(asked("b", ["idle"]));
    expect(recorders.orders).toHaveLength(4);
  });
});
