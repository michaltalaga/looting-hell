import type { OpenSections } from "../openSections.ts";

/** Where the browser keeps the sections left open, under one key, so they stay as they were after a reload. */
const STORAGE_KEY = "editor-open-sections";

/** Open sections kept in the browser's own storage; storage that can't be read or written keeps them for the page only. */
export class BrowserOpenSections implements OpenSections {
  private readonly storage: Pick<Storage, "getItem" | "setItem">;
  private readonly left: Record<string, boolean>;

  constructor(storage: Pick<Storage, "getItem" | "setItem">) {
    this.storage = storage;
    this.left = readLeft(storage);
  }

  isOpen(key: string, atFirst: boolean): boolean {
    return this.left[key] ?? atFirst;
  }

  setOpen(key: string, open: boolean): void {
    this.left[key] = open;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.left));
    } catch {
      // Full or blocked storage: the section stays as it is for this visit.
    }
  }
}

function readLeft(storage: Pick<Storage, "getItem">): Record<string, boolean> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "{}");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"));
  } catch {
    return {};
  }
}
