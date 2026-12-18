// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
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
const openAdvanced = new Set<string>();

beforeEach(async () => {
  workspace = new Workspace(withAdvancedFiles(), new MemoryStore(bandsData()));
  await workspace.load();
  redraws = 0;
  openAdvanced.clear();
});

const editors = (): HTMLElement[] => {
  const target: EditTarget = { workspace, collectionId: "instruments", recordId: "drum", redraw: () => redraws++, openAdvanced };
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
