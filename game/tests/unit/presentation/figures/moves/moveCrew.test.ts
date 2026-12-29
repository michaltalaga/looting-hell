import { describe, expect, it } from "vitest";
import { MoveCrew } from "../../../../../src/presentation/figures/moves/moveCrew";
import type { MovesAsked, RecordedMoves } from "../../../../../src/presentation/figures/moves/recordedMove";
import { asked } from "../../../support/someMoves";

interface Task {
  readonly thread: number;
  readonly model: string;
  readonly done: () => void;
  readonly fail: () => void;
  readonly breakDown: () => void;
}

/** A crew whose threads work only as they are told, and what they have been given. */
function crewOf(most: number) {
  const tasks: Task[] = [];
  let started = 0;
  const crew = new MoveCrew(() => {
    const thread = started++;
    const its = {
      isBroken: false,
      record: ({ model }: MovesAsked) => new Promise<RecordedMoves>((resolve, reject) => {
        const fail = () => reject(new Error("failed"));
        const breakDown = () => {
          its.isBroken = true;
          fail();
        };
        tasks.push({ thread, model, done: () => resolve(new Map()), fail, breakDown });
      }),
    };
    return its;
  }, most);
  return { crew, tasks, threads: () => started, given: () => tasks.map(({ thread, model }) => `${thread}: ${model}`) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve));
const order = (model: string, isAwaited = true) => ({ asked: asked(model, ["idle"]), isAwaited });

describe("the threads that record moves", () => {
  it("are started as there is work for them, never more than may be", async () => {
    const { crew, threads, given, tasks } = crewOf(2);
    expect(threads()).toBe(0);
    void crew.record(order("a"));
    await settle();
    expect(given()).toEqual(["0: a"]);
    for (const model of ["b", "c"]) void crew.record(order(model));
    await settle();
    expect(given()).toEqual(["0: a", "1: b"]);
    tasks[1]!.done();
    await settle();
    expect(given()).toEqual(["0: a", "1: b", "1: c"]);
    expect(threads()).toBe(2);
  });

  it("do what a picture waits for first, even if it comes to wait for it later", async () => {
    const { crew, given, tasks } = crewOf(1);
    const later = order("later", false);
    for (const each of [order("first"), order("ahead", false), later, order("awaited")]) void crew.record(each);
    later.isAwaited = true;
    for (const _ of [1, 2, 3, 4]) {
      await settle();
      tasks.at(-1)!.done();
    }
    expect(given()).toEqual(["0: first", "0: later", "0: awaited", "0: ahead"]);
  });

  it("get bodies whose models they have read, and otherwise one nobody has yet", async () => {
    const { crew, given, tasks } = crewOf(2);
    for (const model of ["a", "b", "b", "a", "c"]) void crew.record(order(model));
    await settle();
    tasks[0]!.done();
    await settle();
    tasks[1]!.done();
    await settle();
    tasks[2]!.done();
    await settle();
    expect(given()).toEqual(["0: a", "1: b", "0: a", "1: b", "0: c"]);
  });

  it("go on after one has failed", async () => {
    const { crew, given, tasks } = crewOf(1);
    const failed = crew.record(order("a"));
    const next = crew.record(order("b"));
    await settle();
    tasks[0]!.fail();
    await expect(failed).rejects.toThrow();
    await settle();
    expect(given()).toEqual(["0: a", "0: b"]);
    tasks[1]!.done();
    await next;
  });

  it("have another take the place of one that has broken down", async () => {
    const { crew, given, tasks } = crewOf(1);
    const lost = crew.record(order("a"));
    const next = crew.record(order("b"));
    await settle();
    tasks[0]!.breakDown();
    await expect(lost).rejects.toThrow();
    await settle();
    expect(given()).toEqual(["0: a", "1: b"]);
    tasks[1]!.done();
    await next;
  });
});
