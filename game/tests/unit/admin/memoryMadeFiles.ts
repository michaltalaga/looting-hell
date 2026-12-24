import type { Json } from "../../../admin/editor/json.ts";
import type { MadeFiles, MakeResult } from "../../../admin/editor/madeFiles.ts";

/** Made files kept in memory: a make says one line, then succeeds or fails as told once it is released. */
export class MemoryMadeFiles implements MadeFiles {
  readonly made = new Map<string, Map<string, Json>>();
  failWith: string | null = null;
  release: () => void = () => undefined;
  /** Says another line of the make under way. */
  say: (line: string) => void = () => undefined;
  /** The records whose files were asked to be made. */
  readonly asked: string[] = [];

  madeFrom(collectionId: string): Promise<ReadonlyMap<string, Json>> {
    return Promise.resolve(new Map(this.made.get(collectionId)));
  }

  async make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    this.asked.push(recordId);
    this.say = onLine;
    onLine("tuning");
    onJob?.(recordId);
    await new Promise<void>((resolve) => (this.release = resolve));
    if (this.failWith) return { failed: this.failWith };
    this.made.set(collectionId, new Map([...(this.made.get(collectionId) ?? []), [recordId, from]]));
    return { made: true };
  }

  fileUrl(collectionId: string, recordId: string): string {
    return `/files/${collectionId}/${recordId}`;
  }
}
