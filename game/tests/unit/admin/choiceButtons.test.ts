// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { EditorContent, GroupField } from "../../../admin/editor/schema.ts";
import { fieldsEditor } from "../../../admin/editor/view/fieldEditors.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { MemoryStore } from "./support.ts";

/** What a waiter's helper wears and carries, a whole of its own within the waiter's record, whose groups are named as the waiter's are. */
const HELPER: GroupField = {
  kind: "group",
  key: "helper",
  label: "Helper",
  folded: true,
  apart: true,
  fields: [
    { kind: "text", key: "badge", label: "Badge", hidden: true },
    { kind: "group", key: "post", label: "Post", fields: [{ kind: "choice", key: "room", label: "Helper's room", buttons: true, options: [{ id: "hall", label: "Hall", under: "Upstairs" }, { id: "attic", label: "Attic", under: "Upstairs" }, { id: "cellar", label: "Cellar" }] }] },
    { kind: "group", key: "hands", label: "Hands", fields: [{ kind: "choice", key: "gloves", label: "Helper's gloves", buttons: true, options: [{ id: "white", label: "White", offeredWhen: { in: "post", key: "room", is: ["hall"] } }, { id: "none", label: "None" }] }] },
  ],
};

/** Waiters dressed for the evening: a jacket that may be striped, whose stripes have a colour, a tray from the kitchen, and gloves that go with where they work. */
const WAITERS: EditorContent = {
  title: "Restaurant",
  collections: [
    {
      id: "waiters",
      label: "Waiters",
      itemLabel: "waiter",
      canAdd: true,
      schema: {
        titleKey: "name",
        fields: [
          { kind: "choice", key: "jacket", label: "Jacket", buttons: true, options: [{ id: "none", label: "None" }, { id: "short", label: "Short" }] },
          { kind: "choice", key: "cloth", label: "Cloth", buttons: true, options: [{ id: "plain", label: "Plain" }, { id: "striped", label: "Striped" }], shownWhen: { key: "jacket", is: ["short"] } },
          { kind: "color", key: "stripes", label: "Stripes", shownWhen: { key: "cloth", is: ["striped"] } },
          { kind: "ref", key: "tray", label: "Tray", collection: "trays", none: "Empty", buttons: true },
          { kind: "number", key: "pace", label: "Pace", min: 0, max: 10, slider: { low: "Slow", high: "Brisk" } },
          { kind: "group", key: "post", label: "Post", fields: [{ kind: "choice", key: "room", label: "Room", buttons: true, options: [{ id: "hall", label: "Hall" }, { id: "cellar", label: "Cellar" }] }] },
          {
            kind: "group",
            key: "hands",
            label: "Hands",
            fields: [
              { kind: "choice", key: "gloves", label: "Gloves", buttons: true, options: [{ id: "white", label: "White", offeredWhen: { in: "post", key: "room", is: ["hall"] } }, { id: "rubber", label: "Rubber" }, { id: "none", label: "None" }] },
              { kind: "number", key: "washed", label: "Washed", min: 0, max: 9, shownWhen: { key: "gloves", is: ["rubber"] } },
            ],
          },
          HELPER,
        ],
        blank: (_existing, name) => ({ id: name, name }),
      },
    },
    { id: "trays", label: "Trays", itemLabel: "tray", canAdd: true, schema: { titleKey: "name", fields: [], blank: (_existing, name) => ({ id: name, name }) } },
  ],
  comparisons: [],
  check: { problems: () => [] },
};

let workspace: Workspace;
let host: HTMLElement;

/** The page drawn again after a change that asks for it, as the editor does. */
function draw(): void {
  host.replaceChildren(...fieldsEditor(workspace.collection("waiters")!.schema, { workspace, collectionId: "waiters", recordId: "jo", redraw: draw }, []));
}

const row = (label: string) => host.querySelector<HTMLElement>(`[role=group][aria-label="${label}"]`);
const buttons = (label: string) => [...(row(label)?.querySelectorAll("button") ?? [])];
const press = (label: string, choice: string) => buttons(label).find((button) => button.textContent === choice)!.click();
const pressed = (label: string) => buttons(label).filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.textContent);
const jo = (): JsonObject => workspace.record("waiters", "jo")!;

beforeEach(async () => {
  workspace = new Workspace(WAITERS, new MemoryStore({ waiters: [{ id: "jo", name: "Jo", jacket: "none", cloth: "striped", stripes: "#aa0000", tray: null, pace: 4, post: { room: "hall" }, hands: { gloves: "white", washed: 1 }, helper: { badge: "7", post: { room: "cellar" }, hands: { gloves: "white" } } }], trays: [{ id: "tin", name: "Tin" }, { id: "silver", name: "Silver" }] }));
  await workspace.load();
  host = document.createElement("div");
  document.body.replaceChildren(host);
  draw();
});

describe("choices shown as buttons", () => {
  it("marks the one in use, and puts another in use at a click", () => {
    expect(pressed("Jacket")).toEqual(["None"]);
    press("Jacket", "Short");
    expect(pressed("Jacket")).toEqual(["Short"]);
    expect(jo()["jacket"]).toBe("short");
  });

  it("brings the fields that depend on the choice, but none that depends on one still out of sight", () => {
    // The cloth is striped already, but there is no jacket to stripe.
    expect(row("Cloth")).toBeNull();
    expect(host.querySelector("input[type=color]")).toBeNull();
    press("Jacket", "Short");
    expect(pressed("Cloth")).toEqual(["Striped"]);
    expect(host.querySelector("input[type=color]")).not.toBeNull();
    press("Cloth", "Plain");
    expect(host.querySelector("input[type=color]")).toBeNull();
  });

  it("offers only what goes with a choice elsewhere on the page, the first of it in use where another was chosen, and keeps what was", () => {
    const labels = () => buttons("Gloves").map((button) => button.textContent);
    expect(labels()).toEqual(["White", "Rubber", "None"]);
    press("Room", "Cellar");
    expect(labels()).toEqual(["Rubber", "None"]);
    expect(pressed("Gloves")).toEqual(["Rubber"]);
    // What depends on the gloves goes by those in use, not by those kept.
    expect(host.textContent).toContain("Washed");
    expect((jo()["hands"] as JsonObject)["gloves"]).toBe("white");
    press("Room", "Hall");
    expect(pressed("Gloves")).toEqual(["White"]);
    expect(host.textContent).not.toContain("Washed");
  });

  it("puts those of one kind together after its name, and those of no kind on their own", () => {
    const kinds = [...row("Helper's room")!.querySelectorAll(".choices-kind")];
    expect(kinds.map((kind) => [kind.firstChild!.textContent, [...kind.querySelectorAll("button")].map((button) => button.textContent)])).toEqual([["Upstairs", ["Hall", "Attic"]]]);
    expect(buttons("Helper's room").map((button) => button.textContent)).toEqual(["Hall", "Attic", "Cellar"]);
    expect(row("Room")!.querySelector(".choices-kind")).toBeNull();
  });

  it("offers another collection's records by name, and none of them, which is kept as null", () => {
    expect(buttons("Tray").map((button) => button.textContent)).toEqual(["Empty", "Silver", "Tin"]);
    expect(pressed("Tray")).toEqual(["Empty"]);
    press("Tray", "Silver");
    expect(jo()["tray"]).toBe("silver");
    press("Tray", "Empty");
    expect(jo()["tray"]).toBeNull();
  });
});

describe("a group folded under its title that stands apart from the rest of the record", () => {
  const helper = () => host.querySelector<HTMLDetailsElement>("[data-group=helper]")!;

  it("is closed until opened, and leaves out what is hidden in it", () => {
    expect(helper().open).toBe(false);
    expect(helper().textContent).toContain("Helper's gloves");
    expect(helper().textContent).not.toContain("Badge");
  });

  it("goes by its own choices, never by those of the record around it, nor the record by them", () => {
    const offered = (label: string) => buttons(label).map((button) => button.textContent);
    // The waiter is in the hall, its helper in the cellar.
    expect(offered("Gloves")).toContain("White");
    expect(offered("Helper's gloves")).toEqual(["None"]);
    press("Helper's room", "Hall");
    expect(offered("Helper's gloves")).toEqual(["White", "None"]);
    press("Room", "Cellar");
    expect(offered("Helper's gloves")).toEqual(["White", "None"]);
    expect(offered("Gloves")).not.toContain("White");
  });
});

describe("a number slid between two ends", () => {
  it("keeps where it is slid to", () => {
    const slider = host.querySelector<HTMLInputElement>("input[type=range]")!;
    expect(slider.value).toBe("4");
    slider.value = "9";
    slider.dispatchEvent(new Event("input"));
    expect(jo()["pace"]).toBe(9);
  });
});
