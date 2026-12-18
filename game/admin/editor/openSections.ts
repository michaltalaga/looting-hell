/** Which folding sections of the editor's pages are open: kept between pages, and where the page allows, between visits. */
export interface OpenSections {
  /** Whether a section is open: as it was left, or as it opens at first. */
  isOpen(key: string, atFirst: boolean): boolean;
  setOpen(key: string, open: boolean): void;
}

/** Open sections kept only while the page is open. */
export class MemoryOpenSections implements OpenSections {
  private readonly left = new Map<string, boolean>();

  isOpen(key: string, atFirst: boolean): boolean {
    return this.left.get(key) ?? atFirst;
  }

  setOpen(key: string, open: boolean): void {
    this.left.set(key, open);
  }
}
