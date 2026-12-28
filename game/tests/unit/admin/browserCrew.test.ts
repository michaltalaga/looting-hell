import { describe, expect, it } from "vitest";
import type { Answer } from "../../../admin/balance/browserCrew.ts";
import { crewInBrowser } from "../../../admin/balance/browserCrew.ts";
import type { Job, MissionJob } from "../../../balance/play/job.ts";

/** A browser's thread that answers right away with the job's own number, or breaks as it is told. */
class Thread {
  static readonly hired: Thread[] = [];
  onmessage: ((event: { data: Answer }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  isDismissed = false;

  constructor() {
    Thread.hired.push(this);
  }

  postMessage({ seed }: Job): void {
    queueMicrotask(() => {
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

describe("a crew of a browser's threads", () => {
  it("brings back what came of every job, in the order they were given", async () => {
    expect((await crew().play([5, 4, 3, 2, 1].map(job))).map(({ missionId }) => missionId)).toEqual(["5", "4", "3", "2", "1"]);
  });

  it("tells of a job that can't be played, and of a thread that breaks", async () => {
    await expect(crew().play([1, 13].map(job))).rejects.toThrow("13th");
    await expect(crew().play([job(666)])).rejects.toThrow("broke");
  });

  it("drops everything once it is dismissed", () => {
    Thread.hired.length = 0;
    crew().dismiss();
    expect(Thread.hired.map(({ isDismissed }) => isDismissed)).toEqual([true, true, true]);
  });
});
