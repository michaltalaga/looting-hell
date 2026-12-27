import type { Drafts } from "../../../admin/editor/drafts.ts";
import type { Json } from "../../../admin/editor/json.ts";
import type { MakeResult } from "../../../admin/editor/madeFiles.ts";

/** Drafts kept in memory: each make adds two, newest first; a keep names the kept file after the draft. */
export class MemoryDrafts implements Drafts {
  readonly lists = new Map<string, string[]>();
  readonly asked: Json[] = [];
  failing: string | null = null;
  refuse: string | null = null;
  private batches = 0;

  list(collectionId: string, recordId: string): Promise<readonly string[]> {
    return Promise.resolve(this.lists.get(`${collectionId}/${recordId}`) ?? []);
  }

  make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void): Promise<MakeResult> {
    this.asked.push(from);
    onLine("painting");
    if (this.failing) return Promise.resolve({ failed: this.failing });
    this.batches += 1;
    const key = `${collectionId}/${recordId}`;
    this.lists.set(key, [`b${this.batches}/1.png`, `b${this.batches}/2.png`, ...(this.lists.get(key) ?? [])]);
    return Promise.resolve({ made: true });
  }

  url(collectionId: string, recordId: string, draft: string): string {
    return `/drafts/${collectionId}/${recordId}/${draft}`;
  }

  keep(collectionId: string, recordId: string, draft: string): Promise<string> {
    return this.refuse ? Promise.reject(new Error(this.refuse)) : Promise.resolve(`${collectionId}/${recordId}/kept-${draft.replace("/", "-")}`);
  }
}
