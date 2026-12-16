/** How a job stands: still at work, done, or failed. */
export type JobState = "running" | "done" | "failed";

/**
 * Work the local server does in the background for a record, such as making its 3D model or asking
 * for pictures: it goes on when the page is closed, and the page finds it again when it opens.
 */
export interface JobSummary {
  readonly id: string;
  readonly collection: string;
  readonly recordId: string;
  /** Which of the record's work it is, such as its made file or its drafts. */
  readonly task: string;
  readonly state: JobState;
  /** How many lines it has said, and the last few of them. */
  readonly said: number;
  readonly lines: readonly string[];
  /** Why it failed; null while it runs and when it was done. */
  readonly error: string | null;
}

/** The jobs on the local server, newest first: those still at work and those ended lately. */
export interface Jobs {
  list(): Promise<readonly JobSummary[]>;
}

/** The task of making a record's file. */
export const MAKE_TASK = "made";
