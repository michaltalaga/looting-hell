import type { Crew, Hand } from "../../balance/crew/crew.ts";
import { crewOf } from "../../balance/crew/crew.ts";
import type { Job, TaleOf } from "../../balance/play/job.ts";

/** What one of the crew sends back: what a job came to, or what went wrong with it. */
export type Answer = { readonly tale: TaleOf<Job> } | { readonly error: string };

/** A crew of threads in this browser, and how to have them drop everything. */
export interface BrowserCrew extends Crew {
  readonly dismiss: () => void;
}

/** A thread, and what became of it if it broke. */
interface Thread {
  readonly worker: Worker;
  readonly breaking: Promise<{ readonly broke: string }>;
}

/** A crew of so many threads, each made anew by `hire`. Once dismissed, whatever they were at never ends. */
export function crewInBrowser(hire: () => Worker, threads: number): BrowserCrew {
  const workers = Array.from({ length: threads }, () => onThread(hire));
  return { ...crewOf(workers.map(({ hand }) => hand)), dismiss: () => workers.forEach(({ dismiss }) => dismiss()) };
}

/** A crew hired once somebody has something for it to play. One that could not be hired is tried again the next time. */
export class CrewWhenNeeded {
  private readonly hire: () => Promise<BrowserCrew>;
  private crew: Promise<BrowserCrew> | null = null;

  constructor(hire: () => Promise<BrowserCrew>) {
    this.hire = hire;
  }

  get(): Promise<BrowserCrew> {
    if (this.crew) return this.crew;
    const crew = this.hire();
    this.crew = crew;
    crew.catch(() => this.forget(crew));
    return crew;
  }

  /** Has it drop everything, also one still being hired. Whoever plays after this gets another. */
  dismiss(): void {
    this.crew?.then(({ dismiss }) => dismiss(), () => undefined);
    this.crew = null;
  }

  private forget(crew: Promise<BrowserCrew>): void {
    if (this.crew === crew) this.crew = null;
  }
}

/** One of the crew, who gets another thread whenever theirs breaks. */
function onThread(hire: () => Worker): { readonly hand: Hand; readonly dismiss: () => void } {
  let thread = threadOf(hire());
  const hand = async <J extends Job>(job: J): Promise<TaleOf<J>> => {
    const answer = await Promise.race([thread.breaking, answerOf(thread.worker, job)]);
    if ("tale" in answer) return answer.tale as TaleOf<J>;
    if ("error" in answer) throw new Error(answer.error);
    thread.worker.terminate();
    thread = threadOf(hire());
    throw new Error(answer.broke);
  };
  return { hand, dismiss: () => thread.worker.terminate() };
}

/** Listens from the start, as a thread may break before it has anything to do. */
function threadOf(worker: Worker): Thread {
  return {
    worker,
    breaking: new Promise((resolve) => {
      // A browser doesn't always say why.
      worker.onerror = ({ message }) => resolve({ broke: message || "a thread of the browser could not go on" });
    }),
  };
}

function answerOf(worker: Worker, job: Job): Promise<Answer> {
  return new Promise((resolve) => {
    worker.onmessage = ({ data }: MessageEvent<Answer>) => resolve(data);
    worker.postMessage(job);
  });
}
