// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CELL_TASK, steerOf, steered } from "../../../admin/editor/grids.ts";
import type { CellVersion, FactoryGrid, GridCells, GridMadeFrom } from "../../../admin/editor/grids.ts";
import type { JobSummary, Jobs } from "../../../admin/editor/jobs.ts";
import { asArray, idOf, isJsonObject, textOf } from "../../../admin/editor/json.ts";
import type { Json } from "../../../admin/editor/json.ts";
import type { MakeResult } from "../../../admin/editor/madeFiles.ts";
import type { ModelView, ShownModel } from "../../../admin/editor/modelView.ts";
import { EditorApp, placeFromHash, placeToHash } from "../../../admin/editor/view/editorApp.ts";
import type { Place, PlaceKeeper } from "../../../admin/editor/view/editorApp.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { BANDS_CONTENT, MemoryStore, bandsData } from "./support.ts";

/** A tour grid: each band plays each instrument, except the harp, which nobody takes on tour and The Quiet don't play at all. */
const TOURS: FactoryGrid = {
  id: "tours",
  label: "Tours",
  rowLabel: "Band",
  columnLabel: "Instrument",
  rows: (content) => (content.get("bands") ?? []).map((band) => ({ id: idOf(band), label: textOf(band["name"], idOf(band)) })),
  columns: (content) => (content.get("instruments") ?? []).map((instrument) => ({ id: idOf(instrument), label: textOf(instrument["name"], idOf(instrument)) })),
  cellFrom: (content, row, column) => {
    if (column === "harp") return row === "quiet" ? null : { cannot: "Nobody takes a harp on tour" };
    const band = content.get("bands")?.find((candidate) => idOf(candidate) === row);
    return { from: { band: band?.["name"] ?? null, instrument: column } };
  },
};

/** Cells kept in memory: each make waits for the test to let it end, then remembers what it was made from, and keeps it as a version. */
class MemoryGridCells implements GridCells {
  readonly made = new Map<string, Json>();
  readonly order: string[] = [];
  /** What each make and try was asked to make from, in order. */
  readonly asked: Json[] = [];
  readonly kept = new Map<string, { id: string; from: Json }[]>();
  failWith: string | null = null;
  failRead = false;
  private readonly pending: (() => void)[] = [];

  madeFrom(gridId: string): Promise<GridMadeFrom> {
    if (this.failRead) return Promise.reject(new Error("the server is away"));
    const rows: Record<string, Record<string, Json>> = {};
    for (const [key, from] of this.made) {
      const [grid, row = "", column = ""] = key.split("/");
      if (grid === gridId) rows[row] = { ...rows[row], [column]: from };
    }
    return Promise.resolve(rows);
  }

  async make(gridId: string, rowId: string, columnId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    const key = `${gridId}/${rowId}/${columnId}`;
    this.order.push(`${rowId}/${columnId}`);
    onLine("tuning");
    onJob?.(key);
    this.asked.push(from);
    await new Promise<void>((resolve) => this.pending.push(resolve));
    if (this.failWith) return { failed: this.failWith };
    this.made.set(key, from);
    this.keep(key, from);
    return { made: true };
  }

  async tryMore(gridId: string, rowId: string, columnId: string, from: Json, count: number, onLine: (line: string) => void): Promise<MakeResult> {
    const key = `${gridId}/${rowId}/${columnId}`;
    this.order.push(`tries ${rowId}/${columnId}`);
    this.asked.push(from);
    onLine("trying");
    await new Promise<void>((resolve) => this.pending.push(resolve));
    for (let tried = 0; tried < count; tried++) this.keep(key, steered(from, { ...steerOf(from), variation: (this.kept.get(key)?.length ?? 0) + 1 }));
    return { made: true };
  }

  private keep(key: string, from: Json): void {
    const kept = this.kept.get(key) ?? [];
    this.kept.set(key, [...kept, { id: String(kept.length + 1), from }]);
  }

  versions(gridId: string, rowId: string, columnId: string): Promise<readonly CellVersion[]> {
    const key = `${gridId}/${rowId}/${columnId}`;
    const inUse = JSON.stringify(this.made.get(key));
    const kept = [...(this.kept.get(key) ?? [])].reverse();
    return Promise.resolve(kept.map((version) => ({ id: version.id, note: steerOf(version.from).note, inUse: JSON.stringify(version.from) === inUse })));
  }

  versionPreviewUrl(gridId: string, rowId: string, columnId: string, versionId: string): string {
    return `/grids/${gridId}/${rowId}/${columnId}/versions/${versionId}/preview`;
  }

  use(gridId: string, rowId: string, columnId: string, versionId: string): Promise<void> {
    const key = `${gridId}/${rowId}/${columnId}`;
    const version = this.kept.get(key)?.find((candidate) => candidate.id === versionId);
    if (!version) return Promise.reject(new Error("no such version"));
    this.made.set(key, version.from);
    return Promise.resolve();
  }

  /** Lets the oldest make still at work end. */
  release(): void {
    this.pending.shift()?.();
  }

  previewUrl(gridId: string, rowId: string, columnId: string): string {
    return `/grids/${gridId}/${rowId}/${columnId}/preview`;
  }

  modelUrl(gridId: string, rowId: string, columnId: string): string {
    return `/grids/${gridId}/${rowId}/${columnId}/model`;
  }

  stepUrls(gridId: string, rowId: string, columnId: string): Promise<readonly string[]> {
    const steps = `/grids/${gridId}/${rowId}/${columnId}/steps`;
    return Promise.resolve(this.made.has(`${gridId}/${rowId}/${columnId}`) ? [`${steps}/1-tune.png`, `${steps}/2-play.png`] : []);
  }
}

/** The server's jobs, as a test sets them. */
class FakeJobs implements Jobs {
  jobs: JobSummary[] = [];

  list(): Promise<readonly JobSummary[]> {
    return Promise.resolve(this.jobs);
  }
}

let root: HTMLElement;
let workspace: Workspace;
let cells: MemoryGridCells;
let jobs: FakeJobs;
let app: EditorApp;
let unmount: () => void;
let place: Place | null;
const places: PlaceKeeper = { get: () => place, set: (next) => (place = next) };

/** A 3D view that remembers what it was asked to show, and whether it was taken down. */
class FakeModelView implements ModelView {
  readonly shown: (ShownModel | null)[] = [];
  disposed = false;

  show(model: ShownModel | null): void {
    this.shown.push(model);
  }

  dispose(): void {
    this.disposed = true;
  }

  get last(): ShownModel | null | undefined {
    return this.shown.at(-1);
  }
}

let views: FakeModelView[] = [];

async function open(at: Place | null, withGrids = true, grid: FactoryGrid = TOURS): Promise<void> {
  place = at;
  workspace = new Workspace({ ...BANDS_CONTENT(), grids: [grid] }, new MemoryStore(bandsData()));
  await workspace.load();
  const viewer = (host: HTMLElement) => {
    const view = new FakeModelView();
    host.setAttribute("data-testid", "model-view");
    views.push(view);
    return view;
  };
  app = new EditorApp(workspace, places, { grids: withGrids ? cells : null, jobs, viewer });
  await app.readMadeFiles();
  unmount = app.mount(root);
}

beforeEach(() => {
  unmount = () => undefined;
  root = document.createElement("div");
  document.body.append(root);
  cells = new MemoryGridCells();
  jobs = new FakeJobs();
  views = [];
});

afterEach(() => {
  unmount();
  root.remove();
});

const settle = () => new Promise((resolve) => setTimeout(resolve));
const cell = (at: string) => {
  const found = root.querySelector<HTMLElement>(`[data-cell="${at}"]`);
  if (!found) throw new Error(`No cell ${at}`);
  return found;
};
const stateOf = (at: string) => cell(at).getAttribute("data-state");
const buttonNamed = (name: string, within: ParentNode = root) => {
  const found = [...within.querySelectorAll("button")].find((candidate) => candidate.textContent === name || candidate.getAttribute("aria-label") === name);
  if (!found) throw new Error(`No button ${name}`);
  return found;
};
const tours: Place = { kind: "grid", id: "tours" };

describe("grid pages", () => {
  it("are kept in the address", () => {
    expect(placeFromHash(placeToHash(tours))).toEqual(tours);
  });

  it("show every cell's state, make one with its tool's lines, and know when an edit outdates it", async () => {
    await open(tours);
    expect(stateOf("loud/drum")).toBe("missing");
    expect(stateOf("loud/harp")).toBe("cannot");
    expect(buttonNamed("Generate The Loud Harp").disabled).toBe(true);
    buttonNamed("Generate The Loud Drum").click();
    expect(cell("loud/drum").textContent).toContain("tuning");
    expect(buttonNamed("Generate The Loud Drum").disabled).toBe(true);
    cells.release();
    await settle();
    expect(cells.made.get("tours/loud/drum")).toEqual({ band: "The Loud", instrument: "drum" });
    expect(stateOf("loud/drum")).toBe("ready");
    expect(cell("loud/drum").querySelector("img")?.getAttribute("src")).toContain("/grids/tours/loud/drum/preview");
    workspace.edit("bands", "loud", ["name"], "The Louder");
    expect(stateOf("loud/drum")).toBe("outdated");
    expect(stateOf("quiet/drum")).toBe("missing");
  });

  it("leave a gap where a row has nothing in a column, and nothing to make there", async () => {
    await open(tours);
    expect(root.querySelector('[data-cell="quiet/harp"]')).toBeNull();
    expect(root.querySelectorAll("td.grid-none")).toHaveLength(1);
    expect(stateOf("loud/harp")).toBe("cannot");
  });

  it("make every missing or out of date cell one after another, and never one that can't be made", async () => {
    cells.made.set("tours/quiet/lute", { band: "The Quiet", instrument: "lute" });
    cells.made.set("tours/quiet/drum", { band: "Someone else", instrument: "drum" });
    await open(tours);
    expect(stateOf("quiet/lute")).toBe("ready");
    expect(stateOf("quiet/drum")).toBe("outdated");
    buttonNamed("Generate every missing or out of date cell").click();
    expect(cells.order).toEqual(["loud/drum"]);
    expect(cell("loud/lute").getAttribute("data-state")).toBe("missing");
    expect(buttonNamed("Generate The Loud Lute").disabled).toBe(true);
    for (let made = 0; made < 3; made++) {
      cells.release();
      await settle();
    }
    expect(cells.order).toEqual(["loud/drum", "loud/lute", "quiet/drum"]);
    expect(["loud/drum", "loud/lute", "quiet/drum", "quiet/lute"].map(stateOf)).toEqual(["ready", "ready", "ready", "ready"]);
    expect(buttonNamed("Generate every missing or out of date cell").disabled).toBe(true);
  });

  it("make a row's or a column's cells, and no others", async () => {
    await open(tours);
    buttonNamed("Generate row The Quiet").click();
    cells.release();
    await settle();
    cells.release();
    await settle();
    expect(cells.order).toEqual(["quiet/drum", "quiet/lute"]);
    buttonNamed("Generate column Lute").click();
    cells.release();
    await settle();
    expect(cells.order).toEqual(["quiet/drum", "quiet/lute", "loud/lute"]);
    expect(stateOf("loud/drum")).toBe("missing");
  });

  it("open a cell to show its result and the pictures of its steps, read again when it is made again", async () => {
    await open(tours);
    buttonNamed("Open The Loud Drum").click();
    await settle();
    const details = () => root.querySelector('[data-testid="cell-details"]');
    expect(details()?.querySelectorAll("img")).toHaveLength(0);
    expect(cell("loud/drum").classList.contains("opened")).toBe(true);
    buttonNamed("Generate The Loud · Drum").click();
    cells.release();
    await settle();
    expect([...(details()?.querySelectorAll("figcaption") ?? [])].map((caption) => caption.textContent)).toEqual(["Result", "1-tune", "2-play"]);
    buttonNamed("Close").click();
    expect(details()).toBeNull();
  });

  it("say why a make failed, and leave the cell as it was", async () => {
    await open(tours);
    cells.failWith = "a string snapped";
    buttonNamed("Generate The Loud Drum").click();
    cells.release();
    await settle();
    expect(cell("loud/drum").textContent).toContain("a string snapped");
    expect(stateOf("loud/drum")).toBe("missing");
  });

  it("show a cell made by a job this page didn't start, and take it in when the job ends", async () => {
    const job = (state: JobSummary["state"]): JobSummary => ({ id: "job-1", collection: "tours", recordId: "loud/lute", task: CELL_TASK, state, said: 1, lines: ["stringing"], error: null });
    await open(tours);
    jobs.jobs = [job("running")];
    await app.readJobs();
    expect(cell("loud/lute").textContent).toContain("stringing");
    expect(buttonNamed("Generate The Loud Lute").disabled).toBe(true);
    expect(root.querySelector(".job")?.textContent).toContain("The Loud · Lute");
    cells.made.set("tours/loud/lute", { band: "The Loud", instrument: "lute" });
    jobs.jobs = [job("done")];
    await app.readJobs();
    expect(stateOf("loud/lute")).toBe("ready");
  });

  it("show only the cells in the state chosen, and all of them again", async () => {
    cells.made.set("tours/quiet/lute", { band: "The Quiet", instrument: "lute" });
    await open(tours);
    const filter = (state: string) => root.querySelector<HTMLButtonElement>(`[data-filter="${state}"]`)!;
    const shownCells = () => [...root.querySelectorAll("[data-cell]")].map((shown) => shown.getAttribute("data-cell"));
    expect(filter("all").getAttribute("aria-pressed")).toBe("true");
    expect(filter("ready").textContent).toContain("1");
    filter("ready").click();
    expect(shownCells()).toEqual(["quiet/lute"]);
    expect(filter("ready").getAttribute("aria-pressed")).toBe("true");
    filter("missing").click();
    expect(shownCells()).toEqual(["loud/drum", "loud/lute", "quiet/drum"]);
    filter("missing").click();
    expect(shownCells()).toHaveLength(5);
    filter("cannot").click();
    filter("all").click();
    expect(shownCells()).toHaveLength(5);
  });

  it("say when what the cells were made from can't be read, while the rest of the editor works", async () => {
    cells.failRead = true;
    await open(tours);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain("the server is away");
    expect(stateOf("loud/drum")).toBe("missing");
  });

  it("are listed only where the local server makes their cells", async () => {
    await open(null);
    buttonNamed("Tours").click();
    expect(place).toEqual(tours);
    expect(root.querySelector("[data-grid='tours']")).not.toBeNull();
    unmount();
    await open(tours, false);
    expect([...root.querySelectorAll("button")].some((button) => button.textContent === "Tours")).toBe(false);
    expect(root.querySelector("[data-grid]")).toBeNull();
  });
});

/** The same tours, each band's also shown on its own page as its tour kit. */
const KITS: FactoryGrid = { ...TOURS, rowsOnRecords: { collection: "bands", label: "Tour kit" } };
const loud: Place = { kind: "record", collection: "bands", id: "loud" };
const section = () => root.querySelector<HTMLElement>("[data-grid-row]");

describe("a grid's row on its record's page", () => {
  it("shows only that record's cells, with one Generate for those missing or out of date", async () => {
    cells.made.set("tours/loud/lute", { band: "Someone else", instrument: "lute" });
    await open(loud, true, KITS);
    expect(section()?.getAttribute("aria-label")).toBe("Tour kit");
    expect([...root.querySelectorAll("[data-cell]")].map((tile) => tile.getAttribute("data-cell"))).toEqual(["loud/drum", "loud/lute", "loud/harp"]);
    expect(["loud/drum", "loud/lute", "loud/harp"].map(stateOf)).toEqual(["missing", "outdated", "cannot"]);
    expect(section()?.textContent).toContain("Nobody takes a harp on tour");
    buttonNamed("Generate what Tour kit is missing").click();
    for (let made = 0; made < 2; made++) {
      cells.release();
      await settle();
    }
    expect(cells.order).toEqual(["loud/drum", "loud/lute"]);
    expect(["loud/drum", "loud/lute"].map(stateOf)).toEqual(["ready", "ready"]);
    expect(buttonNamed("Generate what Tour kit is missing").disabled).toBe(true);
    expect(buttonNamed("Drum is not right").textContent).toBe("Not right?");
  });

  it("marks the record's cells out of date when it is edited, keeping their pictures", async () => {
    cells.made.set("tours/loud/drum", { band: "The Loud", instrument: "drum" });
    await open(loud, true, KITS);
    expect(stateOf("loud/drum")).toBe("ready");
    workspace.edit("bands", "loud", ["name"], "The Louder");
    expect(stateOf("loud/drum")).toBe("outdated");
    expect(cell("loud/drum").querySelector("img")).not.toBeNull();
  });

  it("opens a cell to show the pictures of its steps, below the tiles", async () => {
    cells.made.set("tours/loud/drum", { band: "The Loud", instrument: "drum" });
    await open(loud, true, KITS);
    buttonNamed("Open Drum").click();
    await settle();
    expect([...(section()?.querySelectorAll("figcaption") ?? [])].map((caption) => caption.textContent)).toEqual(["Result", "1-tune", "2-play"]);
    expect(cell("loud/drum").classList.contains("opened")).toBe(true);
  });

  it("isn't shown on other collections' pages, nor where no local server makes the cells", async () => {
    await open({ kind: "record", collection: "instruments", id: "drum" }, true, KITS);
    expect(section()).toBeNull();
    unmount();
    await open(loud, false, KITS);
    expect(section()).toBeNull();
  });

  it("names a cell's job by its row and opens the row's record from the jobs list", async () => {
    await open(tours, true, KITS);
    jobs.jobs = [{ id: "job-1", collection: "tours", recordId: "quiet/drum", task: CELL_TASK, state: "running", said: 1, lines: ["tuning"], error: null }];
    await app.readJobs();
    const job = root.querySelector<HTMLElement>(".job");
    expect(job?.textContent).toContain("The Quiet · Drum: Tour kit");
    job?.querySelector("button")?.click();
    expect(place).toEqual({ kind: "record", collection: "bands", id: "quiet" });
  });
});

/** Each band's members' outfits: a column per member, cells only where the band has that member. */
const OUTFITS: FactoryGrid = {
  id: "outfits",
  label: "Outfits",
  rowLabel: "Band",
  columnLabel: "Member",
  rowsOnRecords: { collection: "bands", label: "Outfits" },
  cellsOnItems: { list: "members", label: "Outfit" },
  rows: (content) => TOURS.rows(content),
  columns: (content) => (content.get("bands") ?? []).flatMap((band) => asArray(band["members"]).filter(isJsonObject).map((member) => ({ id: idOf(member), label: textOf(member["name"]) }))),
  cellFrom: (content, row, column) => {
    const band = content.get("bands")?.find((candidate) => idOf(candidate) === row);
    const member = asArray(band?.["members"]).filter(isJsonObject).find((candidate) => idOf(candidate) === column);
    return member ? { from: { member: member["name"] ?? null } } : null;
  },
};
const outfits: Place = { kind: "grid", id: "outfits" };
const itemCell = (at: string) => root.querySelector<HTMLElement>(`[data-item-cell="${at}"]`);

describe("a record's rows, its items' cells, and a grid of records' page", () => {
  it("come before the record's fields, each folded under how its cells stand", async () => {
    cells.made.set("outfits/loud/ann", { member: "Ann" });
    await open(loud, true, OUTFITS);
    const parts = [...(root.querySelector(".view")?.children ?? [])];
    expect(parts.indexOf(section()!)).toBeLessThan(parts.indexOf(root.querySelector(".view > .record-fields")!));
    expect(section()?.querySelector("summary [data-count='ready']")?.textContent).toContain("1");
    expect(section()?.querySelector("summary [data-count='missing']")?.textContent).toContain("1");
    expect(section()?.hasAttribute("open")).toBe(false);
  });

  it("show each item's own cell in it, made from there", async () => {
    await open(loud, true, OUTFITS);
    expect(itemCell("loud/ann")?.getAttribute("data-state")).toBe("missing");
    expect(itemCell("loud/bo")?.getAttribute("data-state")).toBe("missing");
    buttonNamed("Generate Outfit of Ann").click();
    cells.release();
    await settle();
    expect(cells.order).toEqual(["loud/ann"]);
    expect(itemCell("loud/ann")?.getAttribute("data-state")).toBe("ready");
    expect(section()?.querySelector("summary [data-count='ready']")?.textContent).toContain("1");
    buttonNamed("Open Outfit of Ann").click();
    await settle();
    expect(section()?.hasAttribute("open")).toBe(true);
    expect(section()?.querySelector('[data-testid="cell-details"]')).not.toBeNull();
  });

  it("keep a row's section open or shut as it was left, on every record", async () => {
    await open(loud, true, OUTFITS);
    const folded = section() as HTMLDetailsElement;
    folded.open = true;
    folded.dispatchEvent(new Event("toggle"));
    app.go({ kind: "record", collection: "bands", id: "quiet" });
    expect(section()?.hasAttribute("open")).toBe(true);
  });

  it("lay a grid of records out as a strip per record, each with only its own cells, its title opening the record", async () => {
    await open(outfits, true, OUTFITS);
    const strips = [...root.querySelectorAll<HTMLElement>(".grid-row")];
    expect(strips.map((strip) => strip.getAttribute("aria-label"))).toEqual(["The Loud", "The Quiet"]);
    expect([...(strips[0]?.querySelectorAll("[data-cell]") ?? [])].map((tile) => tile.getAttribute("data-cell"))).toEqual(["loud/ann", "loud/bo"]);
    expect([...(strips[1]?.querySelectorAll("[data-cell]") ?? [])].map((tile) => tile.getAttribute("data-cell"))).toEqual(["quiet/cy"]);
    buttonNamed("Generate what The Quiet is missing").click();
    cells.release();
    await settle();
    expect(cells.order).toEqual(["quiet/cy"]);
    buttonNamed("The Loud").click();
    expect(place).toEqual(loud);
  });

  it("show only the strips of records with cells in the state chosen", async () => {
    cells.made.set("outfits/quiet/cy", { member: "Cy" });
    await open(outfits, true, OUTFITS);
    root.querySelector<HTMLButtonElement>('[data-filter="missing"]')?.click();
    expect([...root.querySelectorAll<HTMLElement>(".grid-row")].map((strip) => strip.getAttribute("aria-label"))).toEqual(["The Loud"]);
    root.querySelector<HTMLButtonElement>('[data-filter="ready"]')?.click();
    expect([...root.querySelectorAll("[data-cell]")].map((tile) => tile.getAttribute("data-cell"))).toEqual(["quiet/cy"]);
  });
});

/** The outfits as 3D models, shown big beside their band's page. */
const MODELS: FactoryGrid = { ...OUTFITS, cellModels: true };

describe("the 3D view of a record's made models", () => {
  const caption = () => root.querySelector('[data-testid="model-caption"]')?.textContent ?? "";

  it("shows the first one made beside the record, and another when its picture is clicked", async () => {
    cells.made.set("outfits/loud/bo", { member: "Bo" });
    cells.made.set("outfits/loud/ann", { member: "Ann" });
    await open(loud, true, MODELS);
    const [view] = views;
    expect(root.querySelector('[data-testid="panel"] [data-testid="model-view"]')).not.toBeNull();
    expect(view?.last).toEqual({ url: "/grids/outfits/loud/ann/model?v=0", label: "Ann", cell: { grid: "outfits", row: "loud", column: "ann" } });
    expect(caption()).toContain("Ann");
    buttonNamed("Open Outfit of Bo").click();
    expect(view?.last).toEqual({ url: "/grids/outfits/loud/bo/model?v=0", label: "Bo", cell: { grid: "outfits", row: "loud", column: "bo" } });
    expect(caption()).toContain("Bo");
    expect(buttonNamed("Open Outfit of Bo").getAttribute("aria-pressed")).toBe("true");
    expect(section()?.hasAttribute("open")).toBe(false);
  });

  it("says nothing is made yet, and shows a model once it is, read anew each time it is made again", async () => {
    await open(loud, true, MODELS);
    const [view] = views;
    expect(view?.last).toBeNull();
    expect(caption()).toContain("Nothing made yet");
    buttonNamed("Generate Outfit of Bo").click();
    cells.release();
    await settle();
    expect(view?.last).toEqual({ url: "/grids/outfits/loud/bo/model?v=1", label: "Bo", cell: { grid: "outfits", row: "loud", column: "bo" } });
    workspace.edit("bands", "loud", ["members", 1, "name"], "Bob");
    buttonNamed("Generate Outfit of Bob").click();
    cells.release();
    await settle();
    expect(view?.last).toEqual({ url: "/grids/outfits/loud/bo/model?v=2", label: "Bob", cell: { grid: "outfits", row: "loud", column: "bo" } });
  });

  it("shows nothing for a picked one not made yet, saying so", async () => {
    cells.made.set("outfits/loud/ann", { member: "Ann" });
    await open(loud, true, MODELS);
    buttonNamed("Open Outfit of Bo").click();
    expect(views[0]?.last).toBeNull();
    expect(caption()).toContain("Bo");
    expect(caption()).toContain("Missing");
  });

  it("is kept while its record is shown, and taken down when the page shows another", async () => {
    cells.made.set("outfits/loud/ann", { member: "Ann" });
    await open(loud, true, MODELS);
    workspace.edit("bands", "loud", ["members", 0, "name"], "Anne");
    app.go(loud);
    expect(views).toHaveLength(1);
    app.go({ kind: "record", collection: "bands", id: "quiet" });
    expect(views[0]?.disposed).toBe(true);
    expect(views).toHaveLength(2);
  });

  it("isn't shown for a grid whose cells are pictures", async () => {
    await open(loud, true, OUTFITS);
    expect(views).toHaveLength(0);
    expect(root.querySelector('[data-testid="panel"]')).toBeNull();
  });
});

/** The tour kits, drawn by a tool a note steers. */
const NOTED: FactoryGrid = { ...KITS, notes: true };
const details = () => root.querySelector<HTMLElement>('[data-testid="cell-details"]');
const type = (label: string, text: string) => {
  const input = root.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
  if (!input) throw new Error(`No box ${label}`);
  input.value = text;
  input.dispatchEvent(new Event("input"));
};
const versionsShown = () => [...root.querySelectorAll<HTMLElement>("[data-version]")].map((version) => `${version.getAttribute("data-version")}${version.classList.contains("in-use") ? " in use" : ""}`);

describe("a made cell that isn't right", () => {
  it("opens with Not right?, makes more tries with the note typed, and puts the one picked in use, keeping its note", async () => {
    cells.made.set("tours/loud/drum", { band: "The Loud", instrument: "drum" });
    await open(loud, true, NOTED);
    buttonNamed("Drum is not right").click();
    await settle();
    expect(details()?.textContent).toContain("Not right?");
    type("What isn't right about The Loud · Drum", "more brass");
    buttonNamed("Make 4 more of The Loud · Drum").click();
    expect(cells.asked.at(-1)).toEqual(steered({ band: "The Loud", instrument: "drum" }, { note: "more brass", variation: 0 }));
    expect(cell("loud/drum").textContent).toContain("trying");
    expect(buttonNamed("Make 4 more of The Loud · Drum").disabled).toBe(true);
    cells.release();
    await settle();
    expect(versionsShown()).toEqual(["4", "3", "2", "1"]);
    buttonNamed("Use version 3 of The Loud · Drum").click();
    await settle();
    expect(steerOf(cells.made.get("tours/loud/drum"))).toEqual({ note: "more brass", variation: 3 });
    expect(stateOf("loud/drum")).toBe("ready");
    expect(versionsShown()).toEqual(["4", "3 in use", "2", "1"]);
    expect(cell("loud/drum").querySelector("img")?.getAttribute("src")).toContain("?v=1");
    workspace.edit("bands", "loud", ["name"], "The Louder");
    buttonNamed("Generate Drum").click();
    expect(cells.asked.at(-1)).toEqual(steered({ band: "The Louder", instrument: "drum" }, { note: "more brass", variation: 0 }));
  });

  it("has no note box where notes don't steer the cells: a try only varies them", async () => {
    cells.made.set("tours/loud/drum", { band: "The Loud", instrument: "drum" });
    await open(loud, true, KITS);
    buttonNamed("Drum is not right").click();
    await settle();
    expect(details()?.querySelector("input.note")).toBeNull();
    expect(root.querySelector(".row-not-right")).toBeNull();
    buttonNamed("Make 4 more of The Loud · Drum").click();
    expect(cells.asked.at(-1)).toEqual({ band: "The Loud", instrument: "drum" });
  });

  it("makes every cell of a row again with the row's note, but none that can't be made", async () => {
    cells.made.set("tours/loud/drum", { band: "The Loud", instrument: "drum" });
    await open(loud, true, NOTED);
    expect(root.querySelector<HTMLDetailsElement>(".row-not-right")?.open).toBe(false);
    type("What isn't right about all of Tour kit", "louder");
    buttonNamed("Make all of Tour kit again with the note").click();
    for (let made = 0; made < 2; made++) {
      cells.release();
      await settle();
    }
    expect(cells.order).toEqual(["loud/drum", "loud/lute"]);
    expect(cells.asked.map(steerOf)).toEqual([{ note: "louder", variation: 0 }, { note: "louder", variation: 0 }]);
    expect(["loud/drum", "loud/lute"].map(stateOf)).toEqual(["ready", "ready"]);
    expect(root.querySelector<HTMLDetailsElement>(".row-not-right")?.open).toBe(true);
  });

  it("opens an item's made cell in its row's section from the item", async () => {
    cells.made.set("outfits/loud/ann", { member: "Ann" });
    await open(loud, true, OUTFITS);
    buttonNamed("Outfit of Ann is not right").click();
    await settle();
    expect(section()?.hasAttribute("open")).toBe(true);
    expect(details()?.getAttribute("aria-label")).toBe("The Loud · Ann");
  });

  it("says when a version couldn't be put in use", async () => {
    cells.made.set("tours/loud/drum", { band: "The Loud", instrument: "drum" });
    await open(loud, true, NOTED);
    buttonNamed("Drum is not right").click();
    await settle();
    buttonNamed("Make 4 more of The Loud · Drum").click();
    cells.release();
    await settle();
    cells.kept.set("tours/loud/drum", []);
    buttonNamed("Use version 2 of The Loud · Drum").click();
    await settle();
    expect(cell("loud/drum").textContent).toContain("no such version");
  });
});
