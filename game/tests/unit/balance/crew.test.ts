import { describe, expect, it } from "vitest";
import type { Hand } from "../../../balance/crew/crew.ts";
import { crewOf, threadsFor } from "../../../balance/crew/crew.ts";
import type { MissionJob, MissionTale } from "../../../balance/play/job.ts";

const job = (seed: number): MissionJob => ({ kind: "mission", changes: [], warbandId: "mob", missionId: "gate", team: [], seed });

/** A hand that needs so many turns of the event loop for a job, and notes which it did. */
function hand(turns: number, did: number[]): Hand {
  return async (given) => {
    for (let turn = 0; turn < turns; turn += 1) await Promise.resolve();
    did.push(given.seed);
    return { rounds: given.seed } as MissionTale as never;
  };
}

describe("a crew playing jobs", () => {
  it("leaves half of the computer free, but there is always somebody who plays", () => {
    expect([20, 5, 1].map(threadsFor)).toEqual([10, 2, 1]);
  });

  it("gives back what each came to in the order they were given, whoever played which, and says how far it is", async () => {
    const [quick, slow]: [number[], number[]] = [[], []];
    const told: number[] = [];
    const tales = await crewOf([hand(1, quick), hand(50, slow)]).play([1, 2, 3, 4, 5, 6].map(job), (done) => told.push(done));
    expect(tales.map(({ rounds }) => rounds)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(quick.length).toBeGreaterThan(slow.length);
    expect(told).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("fails as soon as a job does", async () => {
    await expect(crewOf([() => Promise.reject(new RangeError("lost"))]).play([job(1)])).rejects.toBeInstanceOf(RangeError);
  });
});
