import type { SourceFiles } from "../../../admin/editor/sourceFiles.ts";

/** Files kept in memory: each added one is named after the file, or refused when told to. */
export class MemorySourceFiles implements SourceFiles {
  refuse: string | null = null;
  added: string[] = [];

  add(collectionId: string, recordId: string, _file: Blob, name: string): Promise<string> {
    if (this.refuse) return Promise.reject(new Error(this.refuse));
    const path = `${collectionId}/${recordId}/${name.toLowerCase()}`;
    this.added.push(path);
    return Promise.resolve(path);
  }

  url(path: string): string {
    return `/sources/${path}`;
  }
}
