import type { Plugin } from "vite";
import { AFTER_SAVE_API } from "../api.ts";
import type { JobBoard } from "./jobBoard.ts";
import { httpReply } from "./reply.ts";
import type { Reply } from "./reply.ts";

/** Does what the content on disk asks for, telling each step; rejects with what couldn't be done. */
export type FollowUp = (say: (line: string) => void) => Promise<void>;

/**
 * Answers `POST /` by starting what has to follow a save as a job on the board. Each save has a job of its own, begun
 * once the one before has ended: work already under way may have read the content before this save.
 */
export class AfterSaveApi {
  private readonly followUp: FollowUp;
  private readonly board: JobBoard;
  private count = 0;
  private last: Promise<void> = Promise.resolve();

  constructor(followUp: FollowUp, board: JobBoard) {
    this.followUp = followUp;
    this.board = board;
  }

  answer(method: string, reply: Reply): void {
    if (method !== "POST") return reply.json(405, { error: `${method} isn't allowed here` });
    this.count += 1;
    const before = this.last;
    const job = this.board.start({ collection: "after-save", recordId: String(this.count), task: "after-save" }, async (say) => {
      await before;
      await this.followUp(say);
    });
    this.last = this.board.ended(job.id);
    reply.json(202, { job: job.id });
  }
}

/** A Vite plugin that serves it on the local dev server. */
export function afterSaveApi(followUp: FollowUp, board: JobBoard): Plugin {
  const api = new AfterSaveApi(followUp, board);
  return {
    name: "after-save-api",
    configureServer(server) {
      server.middlewares.use(AFTER_SAVE_API, (request, response) => api.answer(request.method ?? "GET", httpReply(response)));
    },
  };
}
