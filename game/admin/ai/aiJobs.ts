/** Any JSON value: a job's input and output are its kind's own. */
export type AiJson = null | boolean | number | string | readonly AiJson[] | { readonly [key: string]: AiJson };

/** One piece of an AI job: its kind's own input, and the files on this machine it starts from. */
export interface AiTodo {
  readonly input: AiJson;
  readonly files?: readonly string[];
}

/** An AI job: a kind of work, such as `image.generate`, the model that does it, and its todos, all done by one machine. */
export interface AiRequest {
  readonly kind: string;
  readonly model: string;
  readonly todos: readonly AiTodo[];
  /** Words to find the job by, beside the project's own. */
  readonly tags: readonly string[];
  /** Asking again with the same key gives the job already asked for, as after the editor started again, rather than a second one. */
  readonly key: string;
}

/** How one todo ended: the files it made, in the folder given, with its kind's own output and the seed it used; or why it failed. */
export type AiResult = { readonly files: readonly string[]; readonly output: AiJson; readonly seed: number | null } | { readonly failed: string };

/** AI jobs, run on a machine with a GPU: a job is asked for, followed, and its files are fetched into a folder. */
export interface AiJobs {
  /** Runs a job, telling how it goes line by line, and gives each todo's result in order. Fails when the job as a whole fails. */
  run(request: AiRequest, folder: string, say: (line: string) => void): Promise<readonly AiResult[]>;
}

/** Runs a program, telling each line it prints, and fails with its last lines if it ends with an error. */
export type RunCommand = (command: string, args: readonly string[], env: Readonly<Record<string, string>>, say: (line: string) => void) => Promise<void>;
