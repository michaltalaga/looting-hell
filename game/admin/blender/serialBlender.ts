import type { Blender } from "./blender.ts";

/**
 * Runs one script at a time, since one Blender may load the whole machine: a script asked for while
 * another runs waits its turn, and says so.
 */
export class SerialBlender implements Blender {
  private readonly blender: Blender;
  private queue: Promise<void> = Promise.resolve();
  private waiting = 0;

  constructor(blender: Blender) {
    this.blender = blender;
  }

  async run(script: string, args: readonly string[], say: (line: string) => void): Promise<void> {
    if (this.waiting > 0) say("Waiting for Blender to finish the model before this one…");
    this.waiting += 1;
    const turn = this.queue.then(() => this.blender.run(script, args, say)).finally(() => (this.waiting -= 1));
    this.queue = turn.catch(() => undefined);
    await turn;
  }
}
