import { availableParallelism } from "node:os";
import { parentPort, Worker } from "node:worker_threads";
import type { Job, TaleOf } from "../play/job.ts";
import type { Crew, Hand } from "./crew.ts";
import { crewOf } from "./crew.ts";

/** A crew on so many threads of this computer, each running this same program, and how to send them home. */
export function crewOnThreads(program: URL, threads = availableParallelism()): Crew & { readonly dismiss: () => Promise<void> } {
  const workers = Array.from({ length: threads }, () => new Worker(program));
  const hands = workers.map((worker): Hand => <J extends Job>(job: J) =>
    new Promise<TaleOf<J>>((resolve, reject) => {
      const onTale = (tale: TaleOf<J>) => {
        worker.off("error", onError);
        resolve(tale);
      };
      const onError = (error: Error) => {
        worker.off("message", onTale);
        reject(error);
      };
      worker.once("message", onTale);
      worker.once("error", onError);
      worker.postMessage(job);
    })
  );
  const dismiss = async () => {
    await Promise.all(workers.map((worker) => worker.terminate()));
  };
  return { ...crewOf(hands), dismiss };
}

/** What such a thread does: plays whatever job it is sent. */
export function playWhatIsSent(play: Hand): void {
  parentPort?.on("message", (job: Job) => {
    play(job).then(
      (tale) => parentPort?.postMessage(tale),
      // Thrown outside of the promise, so that it ends the thread and whoever sent the job hears of it.
      (error: unknown) => setImmediate(() => {
        throw error;
      }),
    );
  });
}
