import type { Crew, Hand } from "../../balance/crew/crew.ts";
import { crewOf } from "../../balance/crew/crew.ts";
import type { Job, TaleOf } from "../../balance/play/job.ts";

/** What one of the crew sends back: what a job came to, or what went wrong with it. */
export type Answer = { readonly tale: TaleOf<Job> } | { readonly error: string };

/** A crew of threads in this browser, and how to have them drop everything. */
export interface BrowserCrew extends Crew {
  readonly dismiss: () => void;
}

/** How often a thread whose files don't come is hired anew before its job is given up: one of hundreds may fail to come on a busy machine. */
const HIRES = 3;

/** A thread, and what became of it if it broke: why, or nothing where it could never be loaded, as the browser then says no more. */
interface Thread {
  readonly worker: Worker;
  readonly breaking: Promise<{ readonly broke: string }>;
}

/** A crew of so many threads, each made anew by `hire`. Once dismissed, whatever they were at never ends. */
export function crewInBrowser(hire: () => Worker, threads: number): BrowserCrew {
  const workers = Array.from({ length: threads }, () => onThread(hire));
  return { ...crewOf(workers.map(({ hand }) => hand)), dismiss: () => workers.forEach(({ dismiss }) => dismiss()) };
}

/** One of the crew, who gets another thread whenever theirs breaks. */
function onThread(hire: () => Worker): { readonly hand: Hand; readonly dismiss: () => void } {
  let thread = threadOf(hire());
  const hand = async <J extends Job>(job: J): Promise<TaleOf<J>> => {
    for (let hires = 1;; hires += 1) {
      const answer = await Promise.race([thread.breaking, answerOf(thread.worker, job)]);
      if ("tale" in answer) return answer.tale as TaleOf<J>;
      if ("error" in answer) throw new Error(answer.error);
      thread.worker.terminate();
      thread = threadOf(hire());
      if (answer.broke) throw new Error(answer.broke);
      if (hires === HIRES) throw new Error("the browser could not load what plays the campaigns");
    }
  };
  return { hand, dismiss: () => thread.worker.terminate() };
}

/** Listens from the start, as a thread may break before it has anything to do. */
function threadOf(worker: Worker): Thread {
  return {
    worker,
    breaking: new Promise((resolve) => {
      worker.onerror = ({ message }) => resolve({ broke: message ?? "" });
    }),
  };
}

function answerOf(worker: Worker, job: Job): Promise<Answer> {
  return new Promise((resolve) => {
    worker.onmessage = ({ data }: MessageEvent<Answer>) => resolve(data);
    worker.postMessage(job);
  });
}
