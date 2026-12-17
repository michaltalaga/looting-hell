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
    { kind: "group", key: "pay", label: "Pay", fields: [{ kind: "number", key: "gig", label: "Per gig", min: 0, max: 100 }, { kind: "number", key: "tip", label: "Tip", min: 0, max: 5, step: 0.25 }] },
    { kind: "refs", key: "instruments", label: "Instruments", collection: "instruments" },
    { kind: "choice", key: "role", label: "Role", options: [{ id: "lead", label: "Lead" }, { id: "backing", label: "Backing" }] },
    { kind: "color", key: "hair", label: "Hair" },
    { kind: "color", key: "scarf", label: "Scarf", optional: true },
  ],
  blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, skill: 1, sings: false, pay: { gig: 0 }, instruments: [], role: "backing", hair: "#000000", scarf: null }),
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
          { kind: "ref", key: "opener", label: "Opening sound", collection: "instruments", where: { key: "family", value: "strings" }, none: "Silence", extra: [{ id: "voice", label: "Voice alone" }] },
          { kind: "refs", key: "styles", label: "Styles", collection: "styles", objectKey: "id" },
          { kind: "list", key: "members", label: "Members", itemLabel: "member", item: MEMBER },
          { kind: "list", key: "lineup", label: "Line-up", itemLabel: "slot", item: { titleKey: "name", fields: [{ kind: "text", key: "name", label: "Name" }, { kind: "siblingRef", key: "memberId", label: "Member", list: "members" }], blank: (_existing, name) => ({ name, memberId: "" }) } },
          { kind: "texts", key: "songs", label: "Songs" },
          { kind: "colors", key: "lights", label: "Stage lights" },
        ],
        blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name }),
      },
    },
    {
      id: "instruments",
      label: "Instruments",
      itemLabel: "instrument",
      canAdd: true,
      // A sound sample is recorded from each instrument's name, except a harp's, which comes from elsewhere.
      made: { label: "sound sample", madeFrom: (record) => (record["id"] === "harp" ? { cannot: "Harps are recorded elsewhere" } : { from: { name: record["name"] ?? null } }) },
      // Photos of a bought instrument are drafted from its name, except a harp's.
      drafts: { label: "photos", field: "photo", draftFrom: (record) => (record["id"] === "harp" ? { cannot: "Harps are never photographed" } : { from: { name: record["name"] ?? null } }) },
      schema: {
        titleKey: "name",
        fields: [
          { kind: "text", key: "id", label: "Id", readOnly: true },
          { kind: "text", key: "name", label: "Name" },
          // Where its sound comes from decides which file it takes.
          { kind: "choice", key: "source", label: "Source", options: [{ id: "recorded", label: "Recorded" }, { id: "bought", label: "Bought" }] },
          { kind: "file", key: "recording", label: "Recording", accept: [".wav"], shownWhen: { key: "source", is: ["recorded"] } },
          { kind: "file", key: "photo", label: "Photo", accept: [".png"], picture: true, shownWhen: { key: "source", is: ["bought"] } },
        ],
        blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name }),
      },
    },
    { id: "styles", label: "Styles", itemLabel: "style", canAdd: false, schema: { titleKey: "name", fields: [{ kind: "text", key: "name", label: "Name" }], blank: (_existing, name) => ({ id: name, name }) } },
  ],
  comparisons: [{ id: "members", label: "Members side by side", collection: "bands", list: "members", columns: ["name", "skill", "pay.gig", "sings", "instruments", "role", "nonsense"] }],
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
        opener: null,
        styles: [{ id: "rock" }],
        members: [
          { id: "ann", name: "Ann", skill: 7, sings: true, pay: { gig: 20 }, instruments: ["drum"], role: "lead", hair: "#aa3311", scarf: "#2244aa" },
          { id: "bo", name: "Bo", skill: 3, sings: false, pay: { gig: 10 }, instruments: [], role: "backing", hair: "#222222", scarf: null },
        ],
        lineup: [{ name: "Opener", memberId: "ann" }],
        songs: ["Thunder"],
      },
      { id: "quiet", name: "The Quiet", motto: "", signature: "", styles: [], members: [{ id: "cy", name: "Cy", skill: 5, sings: true, pay: { gig: 15 }, instruments: ["lute"] }], lineup: [], songs: [] },
    ],
    instruments: [
      { id: "drum", name: "Drum", family: "percussion" },
      { id: "lute", name: "Lute", family: "strings" },
      { id: "harp", name: "Harp", family: "strings" },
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
