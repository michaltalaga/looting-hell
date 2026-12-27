import type { FactoryGrid } from "../grids.ts";
import { asArray, idOf, isJsonObject } from "../json.ts";
import type { JsonObject } from "../json.ts";
import type { ModelView, ModelViewMaker } from "../modelView.ts";
import { getAt } from "../paths.ts";
import type { Path } from "../paths.ts";
import type { ItemPlace } from "../places.ts";
import type { PanelView, RecordPanel } from "../schema.ts";
import type { Workspace } from "../workspace.ts";
import { ChosenList } from "./chosenList.ts";
import { h } from "./dom.ts";
import type { EditTarget } from "./editTarget.ts";
import type { MadeRecords } from "./madeRecords.ts";
import type { RecordGrids } from "./recordGrids.ts";
import type { PageSection } from "./recordPage.ts";

/** What is drawn beside a record or in sections of its page, such as 3D views: the panels the game gives, and the 3D view of the models its grids made. */
export interface PanelsShown {
  readonly aside: readonly HTMLElement[];
  /** Whether what stands beside the fields is what the page is mostly looked at for. */
  readonly large: boolean;
  readonly sections: readonly PageSection[];
  readonly viewer: { readonly host: HTMLElement; readonly view: ModelView; readonly grids: readonly FactoryGrid[] } | null;
}

/** What the panels need of the page around them. */
export interface PanelsHost {
  readonly workspace: Workspace;
  readonly made: MadeRecords | null;
  readonly grids: RecordGrids;
  readonly viewer: ModelViewMaker | null;
}

/** The panels of the record shown, kept while it is, so they aren't built again on every redraw, and which item of each of its lists they show. */
export class RecordPanels {
  private readonly host: PanelsHost;
  private readonly listeners = new Set<() => void>();
  private kept: { readonly key: string; readonly shown: PanelsShown; readonly stops: readonly (() => void)[] } | null = null;
  /** The item the user turned to last in each list of the record shown, by the list's key. */
  private readonly turnedTo = new Map<string, string>();

  constructor(host: PanelsHost) {
    this.host = host;
  }

  /** What the game draws for a record: what is shown already when it is still the same one. For an item on a page of its own, only the panels that show it. */
  of(target: EditTarget, item?: ItemPlace): PanelsShown {
    const { collectionId, recordId } = target;
    const key = [collectionId, recordId, ...(item ? [item.list, item.id] : [])].join("/");
    if (this.kept?.key === key) return this.kept.shown;
    this.stop();
    this.turnedTo.clear();
    if (item) this.turnedTo.set(item.list, item.id);
    const panels = (this.host.workspace.content.panels ?? []).filter((candidate) => candidate.collection === collectionId && (!item || candidate.edits?.list === item.list));
    const stops: (() => void)[] = [];
    const shown = {
      aside: panels.filter((panel) => !panel.section).map((panel) => this.besides(panel, target, stops)),
      large: panels.some((panel) => panel.large),
      sections: panels.flatMap((panel) => (panel.section ? [this.section(panel, panel.section, recordId, stops)] : [])),
      viewer: this.modelViewer(item ? [] : this.host.grids.onRecordsOf(collectionId).filter((grid) => grid.cellModels), this.viewOf(collectionId, recordId), stops),
    };
    this.kept = { key, shown, stops };
    return shown;
  }

  stop(): void {
    for (const stop of this.kept?.stops ?? []) stop();
    this.kept = null;
  }

  /** Has every panel look anew, as after a file was made again. */
  tell(): void {
    for (const listener of [...this.listeners]) listener();
  }

  /** The item of a record's list that its panels show: the one the user turned to last, while it is there, or else the first. */
  previewedItem(collectionId: string, recordId: string, list: Path): string | null {
    const ids = asArray(getAt(this.host.workspace.record(collectionId, recordId), list)).filter(isJsonObject).map(idOf);
    const turnedTo = this.turnedTo.get(list.join("."));
    return ids.find((id) => id === turnedTo) ?? ids[0] ?? null;
  }

  /** Has the panels show another item of a list. */
  turnTo(list: Path, item: JsonObject): void {
    this.turnedTo.set(list.join("."), idOf(item));
    this.tell();
  }

  /** What a panel may read on the page of a record. */
  viewOf(collection: string, recordId: string): PanelView {
    const { workspace, made, grids } = this.host;
    return {
      collection,
      recordId,
      content: () => workspace.snapshot(),
      madeFileUrl: (collectionId, id) => made?.urlOf(collectionId, id) ?? null,
      previewedItem: (list) => this.previewedItem(collection, recordId, list.split(".")),
      cellModelUrl: (gridId, row, column) => grids.board?.modelUrl(gridId, row, column) ?? null,
      onChange: (listener) => {
        const stopEdits = workspace.onChange(listener);
        this.listeners.add(listener);
        return () => {
          stopEdits();
          this.listeners.delete(listener);
        };
      },
    };
  }

  /** A panel that stands beside the record. */
  private besides(panel: RecordPanel, target: EditTarget, stops: (() => void)[]): HTMLElement {
    const host = h("div", { className: "panel-host" });
    const view = this.viewOf(target.collectionId, target.recordId);
    const chosen = panel.edits ? new ChosenList(target, panel.edits, view) : null;
    stops.push(panel.mount(host, chosen ? { ...view, chosen } : view), () => chosen?.dispose());
    return host;
  }

  /** A panel under a title of its own on the page, drawn while it is shown and put away while it isn't. */
  private section(panel: RecordPanel, title: string, recordId: string, stops: (() => void)[]): PageSection {
    const element = h("div", { className: "panel-host", attrs: { "data-panel-section": title } });
    let stop: (() => void) | null = null;
    const show = (shown: boolean) => {
      if (shown === (stop !== null)) return;
      if (stop) stop();
      stop = shown ? panel.mount(element, this.viewOf(panel.collection, recordId)) : null;
    };
    stops.push(() => show(false));
    return { title, element, show };
  }

  private modelViewer(grids: readonly FactoryGrid[], record: PanelView, stops: (() => void)[]): PanelsShown["viewer"] {
    if (!this.host.viewer || grids.length === 0) return null;
    const host = h("div", { className: "model-view-host" });
    const view = this.host.viewer(host, record);
    stops.push(() => view.dispose());
    return { host, view, grids };
  }
}
