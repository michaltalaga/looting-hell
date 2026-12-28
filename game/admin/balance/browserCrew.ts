import type { Crew, Hand } from "../../balance/crew/crew.ts";
import { crewOf } from "../../balance/crew/crew.ts";
import type { Job, TaleOf } from "../../balance/play/job.ts";

/** What one of the crew sends back: what a job came to, or what went wrong with it. */
export type Answer = { readonly tale: TaleOf<Job> } | { readonly error: string };

/** A crew of threads in this browser, and how to have them drop everything. */
export interface BrowserCrew extends Crew {
  readonly dismiss: () => void;
}

/** A crew of so many threads, each made anew by `hire`. Once dismissed, whatever they were at never ends. */
export function crewInBrowser(hire: () => Worker, threads: number): BrowserCrew {
  const workers = Array.from({ length: threads }, hire);
  return { ...crewOf(workers.map(handOf)), dismiss: () => workers.forEach((worker) => worker.terminate()) };
}

function handOf(worker: Worker): Hand {
  return <J extends Job>(job: J) =>
    new Promise<TaleOf<J>>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<Answer>) => {
        if ("error" in data) reject(new Error(data.error));
        else resolve(data.tale as TaleOf<J>);
      };
      worker.onerror = ({ message }) => reject(new Error(message));
      worker.postMessage(job);
    });
}
