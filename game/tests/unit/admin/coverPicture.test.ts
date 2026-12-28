// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { MemoryOpenSections } from "../../../admin/editor/openSections.ts";
import type { PictureColours } from "../../../admin/editor/pictureColours.ts";
import type { Collection, EditorContent, Field } from "../../../admin/editor/schema.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { editorPage } from "./editorPage.ts";
import { MemoryDrafts } from "./memoryDrafts.ts";
import { MemorySourceFiles } from "./memorySourceFiles.ts";
import { chooseFile, settle } from "./onPage.ts";
import { BANDS_CONTENT, loadedWorkspace } from "./support.ts";

/** The bands' content with a poster as each band's main picture, its stage lights taken from the poster, and its songs folded away. */
function withPosters(): EditorContent {
  const content = BANDS_CONTENT();
  const poster: Field = { kind: "file", key: "poster", label: "Poster", accept: [".png"], picture: true, cover: true };
  const field = (old: Field): Field => {
    if (old.kind === "colors") return { ...old, fromPicture: { key: "poster", count: 3 } };
    if (old.kind === "texts") return { ...old, folded: true };
    return old;
  };
  const drafts = { label: "posters", field: "poster", draftFrom: () => ({ from: "poster" }) };
  const collections = content.collections.map((collection): Collection => (collection.id === "bands" ? { ...collection, drafts, schema: { ...collection.schema, fields: [...collection.schema.fields.map(field), poster] } } : collection));
  return { ...content, collections };
}

/** Colours read from a picture: the same three for every one, or a failure when told to. */
class FixedColours implements PictureColours {
  readonly read: string[] = [];
  failing = false;

  coloursOf(url: string, count: number): Promise<readonly string[]> {
    this.read.push(url);
    return this.failing ? Promise.reject(new Error("unreadable")) : Promise.resolve(["#111111", "#222222", "#333333", "#444444"].slice(0, count));
  }
}

const page = editorPage();
const { root } = page;
let workspace: Workspace;
let colours: FixedColours;

const cover = () => root.querySelector<HTMLElement>("[data-cover='poster']");
const lights = () => workspace.record("bands", "loud")?.["lights"];
const swatches = () => [...root.querySelectorAll<HTMLElement>(".swatch")].map((swatch) => swatch.dataset["tip"]);

async function open(withFiles = true): Promise<void> {
  ({ workspace } = await loadedWorkspace(withPosters()));
  colours = new FixedColours();
  const drafts = new MemoryDrafts();
  drafts.lists.set("bands/loud", ["b1/1.png"]);
  await page.open(workspace, { kind: "record", collection: "bands", id: "loud" }, { files: withFiles ? new MemorySourceFiles() : null, colours, drafts, sections: new MemoryOpenSections() });
  await settle();
}

const upload = (name: string) => chooseFile(root.querySelector<HTMLInputElement>('[aria-label="Choose the poster file"]')!, name);

describe("a record's main picture", () => {
  it("comes first on its page, before its fields, and folds away all that changes it, but where there is none yet, a file can be put there at once", async () => {
    await open();
    const view = root.querySelector(".view")!;
    const order = [...view.children].map((child) => child.className.split(" ")[0]);
    expect(order.slice(0, 3)).toEqual(["heading", "cover", "record-fields"]);
    const change = () => cover()?.querySelector<HTMLDetailsElement>("details.cover-change");
    const picker = () => root.querySelector('[aria-label="Choose the poster file"]');
    expect(change()?.open).toBe(false);
    expect(change()?.contains(picker())).toBe(false);
    expect(change()?.querySelector(".drafts")).not.toBeNull();
    expect(cover()?.textContent).toContain("No poster yet");
    expect([...root.querySelectorAll(".record-fields .label")].map((label) => label.textContent)).not.toContain("Poster");
    upload("Gig.png");
    await settle();
    expect(change()?.contains(picker())).toBe(true);
  });

  it("put there from the computer, is shown big, and its colours become the colours that follow it", async () => {
    await open();
    upload("Gig.png");
    await settle();
    expect(workspace.record("bands", "loud")?.["poster"]).toBe("bands/loud/gig.png");
    expect(cover()?.querySelector("img")?.getAttribute("src")).toBe("/sources/bands/loud/gig.png");
    expect(colours.read).toEqual(["/sources/bands/loud/gig.png"]);
    expect(lights()).toEqual(["#111111", "#222222", "#333333"]);
    expect(swatches()).toEqual(["#111111", "#222222", "#333333"]);
  });

  it("kept from the drafts, gives its colours too", async () => {
    await open();
    root.querySelector<HTMLButtonElement>('[aria-label="Use draft 1"]')!.click();
    await settle();
    expect(workspace.record("bands", "loud")?.["poster"]).toBe("bands/loud/kept-b1-1.png");
    expect(lights()).toEqual(["#111111", "#222222", "#333333"]);
  });

  it("keeps the old colours where the picture's can't be read, and says so", async () => {
    await open();
    workspace.edit("bands", "loud", ["lights"], ["#abcdef"]);
    colours.failing = true;
    upload("Gig.png");
    await settle();
    expect(workspace.record("bands", "loud")?.["poster"]).toBe("bands/loud/gig.png");
    expect(lights()).toEqual(["#abcdef"]);
    expect(root.querySelector('[data-testid="status"]')?.textContent).toContain("colours");
  });

  it("can't be changed without a place to keep files", async () => {
    await open(false);
    expect(root.querySelector<HTMLInputElement>('[aria-label="Choose the poster file"]')?.disabled).toBe(true);
  });
});

describe("words folded under their title", () => {
  it("show how many there are, and open to be edited", async () => {
    await open();
    const songs = [...root.querySelectorAll("details.list")].find((fold) => fold.querySelector(".list-title")?.textContent === "Songs") as HTMLDetailsElement;
    expect(songs.open).toBe(false);
    expect(songs.querySelector(".list-count")?.textContent).toBe("1");
    expect(songs.querySelector('[aria-label="New entry in Songs"]')).not.toBeNull();
  });
});
