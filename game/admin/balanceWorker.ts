import { lootingHellWorld } from "../balance/lootingHellWorld.ts";
import { remembering } from "../balance/memory/remembering.ts";
import type { Job } from "../balance/play/job.ts";
import { jobPlayer } from "../balance/play/playJob.ts";
import { battlesInBrowser } from "./balance/battlesInBrowser.ts";
import type { Answer } from "./balance/browserCrew.ts";

/** The composition root of one of the balance page's crew, on a thread of its own: plays whatever job it is sent. It is called by where the crew remembers its battles. */
const play = jobPlayer(remembering(lootingHellWorld, battlesInBrowser(self.name)));

addEventListener("message", ({ data }: MessageEvent<Job>) => {
  const answer = (told: Answer) => postMessage(told);
  play(data).then(
    (tale) => answer({ tale }),
    (error: unknown) => answer({ error: error instanceof Error ? error.message : String(error) }),
  );
});
