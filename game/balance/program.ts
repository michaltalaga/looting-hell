// The simulator's program: asked for a study, it prints it; started as a thread, it plays what it is sent. `run.ts` starts it.

import { availableParallelism } from "node:os";
import { join } from "node:path";
import { isMainThread } from "node:worker_threads";
import { threadsFor } from "./crew/crew.ts";
import { crewOnThreads, playWhatIsSent } from "./crew/threads.ts";
import { lootingHellWorld } from "./lootingHellWorld.ts";
import { battlesInFile } from "./memory/battlesInFile.ts";
import { remembering } from "./memory/remembering.ts";
import { readOptions, USAGE } from "./options.ts";
import { jobPlayer } from "./play/playJob.ts";
import { answer } from "./report/answer.ts";

/** How often it says how far it has come, in milliseconds. */
const SAYS_EVERY = 10_000;
/** The battles that all threads remember, beside the program they were fought by. */
const memory = battlesInFile(join(import.meta.dirname, "battles.db"));

if (isMainThread) await main();
else playWhatIsSent(jobPlayer(remembering(lootingHellWorld, memory)));

async function main(): Promise<void> {
  const options = readOptions(process.argv.slice(2));
  if (!options) {
    console.log(USAGE);
    return;
  }
  const crew = crewOnThreads(new URL(import.meta.url), options.threads ?? threadsFor(availableParallelism()));
  let said = Date.now();
  try {
    const text = await answer(crew, lootingHellWorld, options, (what, done, all) => {
      if (Date.now() - said < SAYS_EVERY) return;
      said = Date.now();
      console.error(`${what}: ${done} of ${all}`);
    });
    console.log(text);
  } finally {
    await crew.dismiss();
  }
}
