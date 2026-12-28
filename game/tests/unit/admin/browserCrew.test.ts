import { beforeEach, describe, expect, it } from "vitest";
import type { Answer } from "../../../admin/balance/browserCrew.ts";
import { crewInBrowser } from "../../../admin/balance/browserCrew.ts";
import type { Job, MissionJob } from "../../../balance/play/job.ts";

/** A browser's thread that answers right away with the job's own number, or breaks as it is told. The first `unloaded` of them hired never load. */
class Thread {
  static readonly hired: Thread[] = [];
  static unloaded = 0;
  onmessage: ((event: { data: Answer }) => void) | null = null;
  onerror: ((event: { message?: string }) => void) | null = null;
  isDismissed = false;
  private readonly isLoaded = Thread.hired.length >= Thread.unloaded;

  constructor() {
    Thread.hired.push(this);
    if (!this.isLoaded) queueMicrotask(() => this.onerror?.({}));
  }

  postMessage({ seed }: Job): void {
    queueMicrotask(() => {
      if (!this.isLoaded) return;
      if (seed === 13) this.onmessage?.({ data: { error: "nobody fights on the 13th" } });
      else if (seed === 666) this.onerror?.({ message: "the thread broke" });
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
  Thread.unloaded = 0;
});

describe("a crew of a browser's threads", () => {
  it("brings back what came of every job, in the order they were given", async () => {
    expect((await crew().play([5, 4, 3, 2, 1].map(job))).map(({ missionId }) => missionId)).toEqual(["5", "4", "3", "2", "1"]);
  });

  it("tells of a job that can't be played, and of a thread that breaks", async () => {
    await expect(crew().play([1, 13].map(job))).rejects.toThrow("13th");
    await expect(crew().play([job(666)])).rejects.toThrow("broke");
  });

  it("hires another in place of a thread that could not be loaded, also one that had nothing to do yet", async () => {
    Thread.unloaded = 3;
    const some = crew();
    expect(await some.play([job(1)])).toHaveLength(1);
    expect((await some.play([5, 4, 3].map(job))).map(({ missionId }) => missionId)).toEqual(["5", "4", "3"]);
    expect(Thread.hired).toHaveLength(6);
  });

  it("says so when no thread can be loaded", async () => {
    Thread.unloaded = Infinity;
    await expect(crew().play([job(1)])).rejects.toThrow(/load/);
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
