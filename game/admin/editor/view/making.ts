import type { JobSummary } from "../jobs.ts";
import type { MakingNow } from "./madeFileBar.ts";

/** What a part of the page that has the local server make things needs of the page around it. */
export interface JobsHost {
  /** The server's jobs as last read, so that what a job makes that this page didn't start shows as being made too. */
  jobs(): readonly JobSummary[];
  /** Lists a job this page started. */
  watch(jobId: string): void;
  /** Called when something was made, so that the page reads the server's jobs again. */
  afterMake(): Promise<void>;
}

/** A part of the page that shows what the local server makes for the place shown. */
export interface MakingPart {
  /** Draws again whatever has changed of what it shows. */
  draw(): void;
  /** The page shows something else now. */
  leave(): void;
  /** Forgets how ended work went, as when the page goes elsewhere. */
  forgetEnded(): void;
  /** Takes in what a job made that has ended since the page last looked, as after the page was opened again meanwhile. */
  jobEnded(job: JobSummary): Promise<void>;
}

/** One kind of work the server does, by what it is done for (`collection/record`): how what this page started goes or went, and how a job goes that it didn't start. */
export class WorkNow {
  private readonly task: string;
  private readonly host: JobsHost;
  private readonly told = new Map<string, MakingNow>();

  constructor(task: string, host: JobsHost) {
    this.task = task;
    this.host = host;
  }

  of(key: string): MakingNow | null {
    const job = this.host.jobs().find((candidate) => candidate.task === this.task && candidate.state === "running" && keyOf(candidate) === key);
    return this.told.get(key) ?? (job ? { busy: true, line: job.lines.at(-1) ?? "Starting…" } : null);
  }

  tell(key: string, now: MakingNow): void {
    this.told.set(key, now);
  }

  forgetEnded(): void {
    for (const [key, now] of this.told) if (!now.busy) this.told.delete(key);
  }
}

const keyOf = ({ collection, recordId }: JobSummary) => `${collection}/${recordId}`;
