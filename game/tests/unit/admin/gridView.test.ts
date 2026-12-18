// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CELL_TASK } from "../../../admin/editor/grids.ts";
import type { FactoryGrid, GridCells, GridMadeFrom } from "../../../admin/editor/grids.ts";
import type { JobSummary, Jobs } from "../../../admin/editor/jobs.ts";
import { asArray, idOf, isJsonObject, textOf } from "../../../admin/editor/json.ts";
import type { Json } from "../../../admin/editor/json.ts";
import type { MakeResult } from "../../../admin/editor/madeFiles.ts";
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

/** Cells kept in memory: each make waits for the test to let it end, then remembers what it was made from. */
class MemoryGridCells implements GridCells {
  readonly made = new Map<string, Json>();
  readonly order: string[] = [];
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
    await new Promise<void>((resolve) => this.pending.push(resolve));
    if (this.failWith) return { failed: this.failWith };
    this.made.set(key, from);
    return { made: true };
  }

  /** Lets the oldest make still at work end. */
  release(): void {
    this.pending.shift()?.();
  }

  previewUrl(gridId: string, rowId: string, columnId: string): string {
    return `/grids/${gridId}/${rowId}/${columnId}/preview`;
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

async function open(at: Place | null, withGrids = true, grid: FactoryGrid = TOURS): Promise<void> {
  place = at;
  workspace = new Workspace({ ...BANDS_CONTENT(), grids: [grid] }, new MemoryStore(bandsData()));
  await workspace.load();
  app = new EditorApp(workspace, places, { grids: withGrids ? cells : null, jobs });
  await app.readMadeFiles();
  unmount = app.mount(root);
}

beforeEach(() => {
  unmount = () => undefined;
  root = document.createElement("div");
  document.body.append(root);
  cells = new MemoryGridCells();
  jobs = new FakeJobs();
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
    buttonNamed("Generate The Loud · Drum again").click();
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
    expect(buttonNamed("Generate Drum").textContent).toBe("Again");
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

describe("a record's overview, its items' cells, and a grid of records' page", () => {
  it("sums each grid's cells for the record at the top, and opens a grid's section from there", async () => {
    cells.made.set("outfits/loud/ann", { member: "Ann" });
    await open(loud, true, OUTFITS);
    const entry = root.querySelector<HTMLButtonElement>("[data-overview='Outfits']");
    expect(entry?.querySelector("[data-count='ready']")?.textContent).toContain("1");
    expect(entry?.querySelector("[data-count='missing']")?.textContent).toContain("1");
    expect(section()?.hasAttribute("open")).toBe(false);
    entry?.click();
    expect(section()?.hasAttribute("open")).toBe(true);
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
    expect(root.querySelector("[data-overview='Outfits'] [data-count='ready']")?.textContent).toContain("1");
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
});
