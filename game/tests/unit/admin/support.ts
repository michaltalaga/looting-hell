import type { ContentStore } from "../../../admin/editor/contentStore.ts";
import { uniqueId } from "../../../admin/editor/ids.ts";
import { idOf } from "../../../admin/editor/json.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { ContentCheck, EditorContent, RecordSchema } from "../../../admin/editor/schema.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";

/** Content kept in memory, recording every save. */
export class MemoryStore implements ContentStore {
  readonly saves: { collectionId: string; record: JsonObject }[] = [];
  failWith: string | null = null;
  private readonly data: Map<string, readonly JsonObject[]>;

  constructor(data: Record<string, readonly JsonObject[]>) {
    this.data = new Map(Object.entries(data));
  }

  load(collectionId: string): Promise<readonly JsonObject[]> {
    return Promise.resolve(this.data.get(collectionId) ?? []);
  }

  save(collectionId: string, record: JsonObject): Promise<void> {
    if (this.failWith) return Promise.reject(new Error(this.failWith));
    this.saves.push({ collectionId, record });
    return Promise.resolve();
  }
}

/** A small content set of no game: bands of musicians who play instruments. */
const MEMBER: RecordSchema = {
  titleKey: "name",
  fields: [
    { kind: "text", key: "id", label: "Id", readOnly: true },
    { kind: "text", key: "name", label: "Name" },
    { kind: "number", key: "skill", label: "Skill", min: 1, max: 10 },
    { kind: "boolean", key: "sings", label: "Sings" },
    { kind: "group", key: "pay", label: "Pay", fields: [{ kind: "number", key: "gig", label: "Per gig", min: 0, max: 100 }] },
    { kind: "refs", key: "instruments", label: "Instruments", collection: "instruments" },
  ],
  blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, skill: 1, sings: false, pay: { gig: 0 }, instruments: [] }),
};

export const BANDS_CONTENT = (check: ContentCheck = { problems: () => [] }): EditorContent => ({
  title: "Bands",
  collections: [
    {
      id: "bands",
      label: "Bands",
      itemLabel: "band",
      canAdd: false,
      schema: {
        titleKey: "name",
        fields: [
          { kind: "text", key: "id", label: "Id", readOnly: true },
          { kind: "text", key: "name", label: "Name" },
          { kind: "text", key: "motto", label: "Motto", long: true },
          { kind: "ref", key: "signature", label: "Signature instrument", collection: "instruments" },
          { kind: "refs", key: "styles", label: "Styles", collection: "styles", objectKey: "id" },
          { kind: "list", key: "members", label: "Members", itemLabel: "member", item: MEMBER },
          { kind: "list", key: "lineup", label: "Line-up", itemLabel: "slot", item: { titleKey: "name", fields: [{ kind: "text", key: "name", label: "Name" }, { kind: "siblingRef", key: "memberId", label: "Member", list: "members" }], blank: (_existing, name) => ({ name, memberId: "" }) } },
          { kind: "texts", key: "songs", label: "Songs" },
        ],
        blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name }),
      },
    },
    { id: "instruments", label: "Instruments", itemLabel: "instrument", canAdd: true, schema: { titleKey: "name", fields: [{ kind: "text", key: "id", label: "Id", readOnly: true }, { kind: "text", key: "name", label: "Name" }], blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name }) } },
    { id: "styles", label: "Styles", itemLabel: "style", canAdd: false, schema: { titleKey: "name", fields: [{ kind: "text", key: "name", label: "Name" }], blank: (_existing, name) => ({ id: name, name }) } },
  ],
  comparisons: [{ id: "members", label: "Members side by side", collection: "bands", list: "members", columns: ["name", "skill", "pay.gig", "sings", "instruments", "nonsense"] }],
  check,
});

export function bandsData(): Record<string, readonly JsonObject[]> {
  return {
    bands: [
      {
        id: "loud",
        name: "The Loud",
        motto: "Louder",
        signature: "drum",
        styles: [{ id: "rock" }],
        members: [
          { id: "ann", name: "Ann", skill: 7, sings: true, pay: { gig: 20 }, instruments: ["drum"] },
          { id: "bo", name: "Bo", skill: 3, sings: false, pay: { gig: 10 }, instruments: [] },
        ],
        lineup: [{ name: "Opener", memberId: "ann" }],
        songs: ["Thunder"],
      },
      { id: "quiet", name: "The Quiet", motto: "", signature: "", styles: [], members: [{ id: "cy", name: "Cy", skill: 5, sings: true, pay: { gig: 15 }, instruments: ["lute"] }], lineup: [], songs: [] },
    ],
    instruments: [
      { id: "drum", name: "Drum" },
      { id: "lute", name: "Lute" },
    ],
    styles: [
      { id: "rock", name: "Rock" },
      { id: "folk", name: "Folk" },
    ],
  };
}

export async function loadedWorkspace(check?: ContentCheck, store = new MemoryStore(bandsData())): Promise<{ workspace: Workspace; store: MemoryStore }> {
  const workspace = new Workspace(BANDS_CONTENT(check), store);
  await workspace.load();
  return { workspace, store };
}
