import { beforeEach, describe, expect, it } from "vitest";
import type { Answer } from "../../../admin/balance/browserCrew.ts";
import { crewInBrowser, CrewWhenNeeded } from "../../../admin/balance/browserCrew.ts";
import type { Job, MissionJob } from "../../../balance/play/job.ts";

/** A browser's thread that answers right away with the job's own number, or breaks as it is told. */
class Thread {
  static readonly hired: Thread[] = [];
  onmessage: ((event: { data: Answer }) => void) | null = null;
  onerror: ((event: { message?: string }) => void) | null = null;
  isDismissed = false;

  constructor() {
    Thread.hired.push(this);
  }

  postMessage({ seed }: Job): void {
    queueMicrotask(() => {
      if (seed === 13) this.onmessage?.({ data: { error: "nobody fights on the 13th" } });
      else if (seed === 666) this.onerror?.({ message: "the thread broke" });
      else if (seed === 667) this.onerror?.({});
      else this.onmessage?.({ data: { tale: { missionId: String(seed) } as never } });
    });
  }

  terminate(): void {
    this.isDismissed = true;
  }
}

const job = (seed: number): MissionJob => ({ kind: "mission", changes: [], warbandId: "mob", missionId: "gate", team: [], seed });
const crew = () => crewInBrowser(() => new Thread() as unknown as Worker, 3);

beforeEach(() => {
  Thread.hired.length = 0;
});

describe("a crew of a browser's threads", () => {
  it("brings back what came of every job, in the order they were given", async () => {
    expect((await crew().play([5, 4, 3, 2, 1].map(job))).map(({ missionId }) => missionId)).toEqual(["5", "4", "3", "2", "1"]);
  });

  it("tells of a job that can't be played, and of a thread that breaks", async () => {
    await expect(crew().play([1, 13].map(job))).rejects.toThrow("13th");
    await expect(crew().play([job(666)])).rejects.toThrow("broke");
  });

  it("says something of a thread that breaks without a word", async () => {
    await expect(crew().play([job(667)])).rejects.toThrow(/thread/);
  });

  it("plays on after a thread broke", async () => {
    const some = crew();
    await expect(some.play([job(666)])).rejects.toThrow("broke");
    expect(await some.play([1, 2, 3].map(job))).toHaveLength(3);
  });

  it("drops everything once it is dismissed", () => {
    crew().dismiss();
    expect(Thread.hired.map(({ isDismissed }) => isDismissed)).toEqual([true, true, true]);
  });
});

describe("a crew hired when it is needed", () => {
  const hiring = (outcomes: readonly ("comes" | "fails")[]) => {
    let hired = 0;
    const needed = new CrewWhenNeeded(async () => {
      if (outcomes[hired++] === "fails") throw new Error("nobody came");
      return crew();
    });
    return { needed, times: () => hired };
  };

  it("is hired once, for all there is to play", async () => {
    const { needed, times } = hiring(["comes"]);
    expect(times()).toBe(0);
    expect(await Promise.all([needed.get(), needed.get()]).then(([one, other]) => one === other)).toBe(true);
    expect(times()).toBe(1);
  });

  it("is looked for again after it could not be hired", async () => {
    const { needed } = hiring(["fails", "comes"]);
    await expect(needed.get()).rejects.toThrow("nobody came");
    expect(await (await needed.get()).play([job(1)])).toHaveLength(1);
  });

  it("drops everything once it is dismissed, also while still being hired, and another plays after that", async () => {
    const { needed, times } = hiring(["comes", "comes"]);
    const first = needed.get();
    needed.dismiss();
    await first;
    expect(Thread.hired.map(({ isDismissed }) => isDismissed)).toEqual([true, true, true]);
    expect(await (await needed.get()).play([job(1)])).toHaveLength(1);
    expect(times()).toBe(2);
  });

  it("minds nothing where there is no crew to dismiss", async () => {
    const { needed, times } = hiring(["fails"]);
    needed.dismiss();
    expect(times()).toBe(0);
    const failed = needed.get();
    needed.dismiss();
    await expect(failed).rejects.toThrow("nobody came");
  });
});
