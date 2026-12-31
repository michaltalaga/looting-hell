// What `npm run battles` runs, once `run.ts` has put it into one file: reads the logs of battles and says what they tell.

import { openBucket } from "../../infra/r2/openBucket.ts";
import { answer } from "./answer.ts";
import { logsInBucket, logsInFolder, saveIn } from "./logShelf.ts";
import { readOptions, USAGE } from "./options.ts";

const options = readOptions(process.argv.slice(2));
if (options) {
  const { folder, save } = options;
  // npm starts every script in the app's folder.
  const shelf = folder === null ? logsInBucket(openBucket(process.cwd(), "BATTLES")) : logsInFolder(folder);
  console.log(
    await answer(options, {
      shelf,
      now: Date.now(),
      save: async (name, log) => (save === null ? undefined : saveIn(save, name, log)),
      warn: (words) => console.error(words),
    }),
  );
} else console.log(USAGE);
