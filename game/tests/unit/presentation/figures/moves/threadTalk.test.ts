import { describe, expect, it } from "vitest";
import type { MovesAsked, RecordedMoves } from "../../../../../src/presentation/figures/moves/recordedMove";
import type { TalkEnd, ThreadEnd } from "../../../../../src/presentation/figures/moves/threadTalk";
import { ThreadOfMoves, answerWith } from "../../../../../src/presentation/figures/moves/threadTalk";
import { asked, move } from "../../../support/someMoves";

/** The page's end of a thread and the thread's own: what is said at one is heard at the other as a browser hands it over, and `breakDown` ends it. */
function thread() {
  const [page, inThread] = [new EventTarget(), new EventTarget()];
  const saysTo = (other: EventTarget) => (message: unknown, handOver: Transferable[]) => {
    const data: unknown = structuredClone(message, { transfer: handOver });
    queueMicrotask(() => other.dispatchEvent(new MessageEvent("message", { data })));
  };
  return {
    ofPage: Object.assign(page, { postMessage: saysTo(inThread) }) as unknown as ThreadEnd,
    ofThread: Object.assign(inThread, { postMessage: saysTo(page) }) as unknown as TalkEnd,
    breakDown: () => void page.dispatchEvent(new Event("error")),
  };
}

const inFull = (model: string) => `https://site/${model}`;

describe("a thread that records moves", () => {
  it("answers with what was asked of it, in whatever order it is done, its models found where the site serves them", async () => {
    const { ofPage, ofThread } = thread();
    const heard: MovesAsked[] = [];
    const done = new Map<string, (moves: RecordedMoves) => void>();
    answerWith(ofThread, (each) => new Promise((resolve) => {
      heard.push(each);
      done.set(each.model, resolve);
    }));
    const moves = new ThreadOfMoves(ofPage, inFull);
    const hag = moves.record(asked("hag", ["idle"], { lent: { model: "clips", after: "idle" }, leftOut: new Set(["peg"]) }));
    const brute = moves.record(asked("brute", ["idle"]));
    await expect.poll(() => heard).toHaveLength(2);
    expect(heard[0]).toEqual({ ...asked("https://site/hag", ["idle"]), lent: { model: "https://site/clips", after: "idle" }, leftOut: new Set(["peg"]) });
    const recorded = move(8);
    recorded.bones[0]!.set([3, 4]);
    done.get("https://site/brute")!(new Map([["idle", recorded]]));
    done.get("https://site/hag")!(new Map());
    expect((await brute).get("idle")?.bones[0]).toEqual(new Float32Array([3, 4]));
    // Handed over, not copied.
    expect(recorded.bones[0]).toHaveLength(0);
    expect((await hag).size).toBe(0);
  });

  it("says when it couldn't, and goes on", async () => {
    const { ofPage, ofThread } = thread();
    answerWith(ofThread, async ({ model }) => {
      if (model.endsWith("ghost")) throw new Error("no such model");
      return new Map();
    });
    const moves = new ThreadOfMoves(ofPage, inFull);
    await expect(moves.record(asked("ghost", ["idle"]))).rejects.toThrow();
    await expect(moves.record(asked("hag", ["idle"]))).resolves.toEqual(new Map());
  });

  it("fails what is asked of it once it has broken down, before that and after", async () => {
    const { ofPage, breakDown } = thread();
    const moves = new ThreadOfMoves(ofPage, inFull);
    const waiting = moves.record(asked("hag", ["idle"]));
    expect(moves.isBroken).toBe(false);
    breakDown();
    expect(moves.isBroken).toBe(true);
    await expect(waiting).rejects.toThrow();
    await expect(moves.record(asked("hag", ["idle"]))).rejects.toThrow();
  });
});
