import type { MakeResult } from "../madeFiles.ts";
import type { MakingNow } from "./madeFileBar.ts";

/** Tells on the page how a job goes: that it starts, each line it says, and how it ended, with these words where it did what it was asked. True if it did. */
export async function tellOfJob(run: (onLine: (line: string) => void) => Promise<MakeResult>, done: string, tell: (now: MakingNow) => void): Promise<boolean> {
  tell({ busy: true, line: "Starting…" });
  const result = await run((line) => tell({ busy: true, line }));
  tell({ busy: false, line: "made" in result ? done : `Failed: ${result.failed}` });
  return "made" in result;
}
