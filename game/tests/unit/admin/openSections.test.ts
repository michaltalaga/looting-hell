// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { BrowserOpenSections } from "../../../admin/editor/infrastructure/browserOpenSections.ts";
import { MemoryOpenSections } from "../../../admin/editor/openSections.ts";
import { foldable } from "../../../admin/editor/view/foldable.ts";

/** A browser's storage in memory, which can be made to refuse writes. */
class FakeStorage {
  readonly items = new Map<string, string>();
  refuse = false;
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.refuse) throw new Error("full");
    this.items.set(key, value);
  }
}

describe("open sections", () => {
  it("open as they open at first until they are left otherwise", () => {
    const sections = new MemoryOpenSections();
    expect(sections.isOpen("a", true)).toBe(true);
    sections.setOpen("a", false);
    expect(sections.isOpen("a", true)).toBe(false);
  });

  it("are kept in the browser's storage, so a reload finds them as they were left", () => {
    const storage = new FakeStorage();
    new BrowserOpenSections(storage).setOpen("warbands/recruits/list", true);
    expect(new BrowserOpenSections(storage).isOpen("warbands/recruits/list", false)).toBe(true);
  });

  it("ignore storage they can't read, and keep sections for the page when storage refuses them", () => {
    const storage = new FakeStorage();
    storage.items.set("editor-open-sections", "{not json");
    const sections = new BrowserOpenSections(storage);
    expect(sections.isOpen("a", false)).toBe(false);
    storage.refuse = true;
    sections.setOpen("a", true);
    expect(sections.isOpen("a", false)).toBe(true);
    storage.items.set("editor-open-sections", JSON.stringify({ a: "yes", b: true }));
    const read = new BrowserOpenSections(storage);
    expect(read.isOpen("a", false)).toBe(false);
    expect(read.isOpen("b", false)).toBe(true);
    storage.items.set("editor-open-sections", "[]");
    expect(new BrowserOpenSections(storage).isOpen("b", false)).toBe(false);
  });

  it("fold a section under its title and remember when it is opened or shut", () => {
    const sections = new MemoryOpenSections();
    const section = foldable("k", sections, false, "list", ["Title"], document.createElement("p"));
    expect(section.open).toBe(false);
    expect(section.querySelector("summary")?.textContent).toBe("Title");
    section.open = true;
    section.dispatchEvent(new Event("toggle"));
    expect(sections.isOpen("k", false)).toBe(true);
    expect(foldable("k", sections, false, "list", ["Title"]).open).toBe(true);
  });
});
