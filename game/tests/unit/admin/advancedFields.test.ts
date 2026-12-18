// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { MemoryOpenSections } from "../../../admin/editor/openSections.ts";
import type { Collection, Field } from "../../../admin/editor/schema.ts";
import type { EditTarget } from "../../../admin/editor/view/editTarget.ts";
import { fieldsEditor } from "../../../admin/editor/view/fieldEditors.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { BANDS_CONTENT, MemoryStore, bandsData } from "./support.ts";

/** The bands' content with the instruments' files, which depend on their source, folded away as advanced. */
function withAdvancedFiles() {
  const content = BANDS_CONTENT();
  const advanced = (field: Field): Field => (field.kind === "file" ? { ...field, advanced: true } : field);
  const collections = content.collections.map((collection): Collection => (collection.id === "instruments" ? { ...collection, schema: { ...collection.schema, fields: collection.schema.fields.map(advanced) } } : collection));
  return { ...content, collections };
}

let workspace: Workspace;
let redraws: number;
let sections: MemoryOpenSections;

beforeEach(async () => {
  workspace = new Workspace(withAdvancedFiles(), new MemoryStore(bandsData()));
  await workspace.load();
  redraws = 0;
  sections = new MemoryOpenSections();
});

const editors = (): HTMLElement[] => {
  const target: EditTarget = { workspace, collectionId: "instruments", recordId: "drum", redraw: () => redraws++, sections };
  return fieldsEditor(workspace.collection("instruments")!.schema, target, []);
};
const advancedOf = (shown: readonly HTMLElement[]) => shown.find((editor) => editor.matches("[data-testid=advanced]")) as HTMLDetailsElement | undefined;

describe("advanced fields", () => {
  it("are folded away under Advanced, after the other fields, closed at first", () => {
    workspace.edit("instruments", "drum", ["source"], "recorded");
    const shown = editors();
    const advanced = advancedOf(shown);
    expect(shown.at(-1)).toBe(advanced);
    expect(advanced?.open).toBe(false);
    expect(advanced?.textContent).toContain("Recording");
    expect(shown.slice(0, -1).some((editor) => editor.textContent?.includes("Recording"))).toBe(false);
  });

  it("stay open when the fields are drawn again", () => {
    workspace.edit("instruments", "drum", ["source"], "recorded");
    const advanced = advancedOf(editors());
    advanced!.open = true;
    advanced!.dispatchEvent(new Event("toggle"));
    expect(advancedOf(editors())?.open).toBe(true);
    const again = advancedOf(editors())!;
    again.open = false;
    again.dispatchEvent(new Event("toggle"));
    expect(advancedOf(editors())?.open).toBe(false);
  });

  it("come and go with the plain field they depend on", () => {
    expect(advancedOf(editors())).toBeUndefined();
    const source = editors().find((editor) => editor.textContent?.includes("Source"))?.querySelector("select");
    source!.value = "bought";
    source!.dispatchEvent(new Event("change", { bubbles: true }));
    expect(redraws).toBe(1);
    expect(advancedOf(editors())?.textContent).toContain("Photo");
  });
});

describe("list fields", () => {
  const membersOf = (folded: boolean) => {
    const content = BANDS_CONTENT();
    const collections = content.collections.map((collection): Collection => collection.id === "bands" ? { ...collection, schema: { ...collection.schema, fields: collection.schema.fields.map((field) => (field.key === "members" && field.kind === "list" ? { ...field, folded } : field)) } } : collection);
    return { ...content, collections };
  };
  const listOf = async (folded: boolean) => {
    const bands = new Workspace(membersOf(folded), new MemoryStore(bandsData()));
    await bands.load();
    const target: EditTarget = { workspace: bands, collectionId: "bands", recordId: "loud", redraw: () => undefined, sections };
    return fieldsEditor(bands.collection("bands")!.schema, target, []).find((editor) => editor.matches("details.list") && editor.textContent?.includes("Members")) as HTMLDetailsElement;
  };

  it("fold under their title with how many items they hold, open unless they start folded", async () => {
    const open = await listOf(false);
    expect(open.open).toBe(true);
    expect(open.querySelector("summary")?.textContent).toBe("Members2");
    expect((await listOf(true)).open).toBe(false);
  });

  it("come after the short fields when they start folded, so those stay together", async () => {
    const bands = new Workspace(membersOf(true), new MemoryStore(bandsData()));
    await bands.load();
    const target: EditTarget = { workspace: bands, collectionId: "bands", recordId: "loud", redraw: () => undefined, sections };
    const shown = fieldsEditor(bands.collection("bands")!.schema, target, []);
    expect(shown.at(-1)?.textContent).toContain("Members");
    expect(shown.findIndex((editor) => editor.textContent?.includes("Songs"))).toBeLessThan(shown.length - 1);
  });
});

describe("hidden fields", () => {
  it("are never shown, not even under Advanced, and keep their values", async () => {
    const content = BANDS_CONTENT();
    const hide = (field: Field): Field => (field.key === "motto" || field.key === "songs" ? { ...field, hidden: true, advanced: field.key === "songs" } : field);
    const collections = content.collections.map((collection): Collection => (collection.id === "bands" ? { ...collection, schema: { ...collection.schema, fields: collection.schema.fields.map(hide) } } : collection));
    const bands = new Workspace({ ...content, collections }, new MemoryStore(bandsData()));
    await bands.load();
    const target: EditTarget = { workspace: bands, collectionId: "bands", recordId: "loud", redraw: () => undefined, sections };
    const shown = fieldsEditor(bands.collection("bands")!.schema, target, []);
    expect(shown.some((editor) => /Motto|Songs/.test(editor.textContent ?? ""))).toBe(false);
    expect(advancedOf(shown)).toBeUndefined();
    expect(bands.record("bands", "loud")?.["songs"]).toEqual(["Thunder"]);
  });
});

describe("a reference with a picture", () => {
  /** The bands' signature instrument shown with its photo, and a hint on what it is for. */
  const withPhotos = () => {
    const content = BANDS_CONTENT();
    const signature = (field: Field): Field => (field.key === "signature" && field.kind === "ref" ? { ...field, picture: "photo", hint: "What the band is known for" } : field);
    const collections = content.collections.map((collection): Collection => (collection.id === "bands" ? { ...collection, schema: { ...collection.schema, fields: collection.schema.fields.map(signature) } } : collection));
    return { ...content, collections };
  };

  it("shows the picture of the record it names, and follows a new choice, with its hint", async () => {
    const bands = new Workspace(withPhotos(), new MemoryStore(bandsData()));
    await bands.load();
    bands.edit("instruments", "lute", ["photo"], "photos/lute.png");
    const files = { add: () => Promise.resolve(""), url: (path: string) => `/sources/${path}` };
    const target: EditTarget = { workspace: bands, collectionId: "bands", recordId: "loud", redraw: () => undefined, sections, files };
    const field = fieldsEditor(bands.collection("bands")!.schema, target, []).find((editor) => editor.textContent?.includes("Signature instrument"))!;
    const picture = field.querySelector("img")!;
    expect(picture.hidden).toBe(true);
    expect(field.querySelector(".hint")?.textContent).toBe("What the band is known for");
    const choice = field.querySelector("select")!;
    choice.value = "lute";
    choice.dispatchEvent(new Event("change"));
    expect(picture.hidden).toBe(false);
    expect(picture.getAttribute("src")).toBe("/sources/photos/lute.png");
  });
});
