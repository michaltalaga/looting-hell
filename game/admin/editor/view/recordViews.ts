import type { ItemPictures } from "../itemPictures.ts";
import { asArray, idOf, isJsonObject } from "../json.ts";
import type { JsonObject } from "../json.ts";
import type { OpenSections } from "../openSections.ts";
import type { Path } from "../paths.ts";
import type { ItemPlace } from "../places.ts";
import { isShown } from "../schema.ts";
import type { Collection, Field, ListField } from "../schema.ts";
import type { SourceFiles } from "../sourceFiles.ts";
import type { Workspace } from "../workspace.ts";
import { h } from "./dom.ts";
import type { EditTarget } from "./editTarget.ts";
import { itemPage } from "./itemPage.ts";
import type { MadeRecords } from "./madeRecords.ts";
import type { RecordDrafts } from "./recordDrafts.ts";
import type { RecordGrids } from "./recordGrids.ts";
import { recordPage } from "./recordPage.ts";
import type { RecordPanels } from "./recordPanels.ts";
import type { Tabs } from "./tabs.ts";

/** Said in place of what an address names but the content hasn't, or no longer. */
const GONE = "This record isn't there any more.";

/** What the pages of records are put together from, and what they need of the page around them. */
export interface RecordViewsHost {
  readonly workspace: Workspace;
  readonly files: SourceFiles | null;
  readonly sections: OpenSections;
  readonly pictures: ItemPictures | null;
  readonly made: MadeRecords | null;
  readonly drafts: RecordDrafts | null;
  readonly grids: RecordGrids;
  readonly panels: RecordPanels;
  /** Draws the page shown again, after a change that adds or removes inputs. */
  readonly redraw: () => void;
  /** Called when a file was put in a record's field. */
  readonly fileSet: (collectionId: string, recordId: string, path: Path, file: string) => void;
}

/** Draws the page of a record, or of one item of its lists alone, with the panels beside it. */
export class RecordViews {
  private readonly host: RecordViewsHost;
  /** The tabs of the record shown, where it has them. */
  private tabs: Tabs | null = null;

  constructor(host: RecordViewsHost) {
    this.host = host;
  }

  /** The page shows something else now. */
  leave(): void {
    this.tabs = null;
  }

  /** Turns to the tab that holds an element. */
  bringForward(inside: HTMLElement): void {
    this.tabs?.bringForward(inside);
  }

  record(collectionId: string, recordId: string): HTMLElement {
    const { workspace, made, grids: { board }, grids, panels } = this.host;
    const collection = workspace.collection(collectionId);
    const record = workspace.record(collectionId, recordId);
    if (!collection || !record) return h("p", { className: "muted" }, GONE);
    const target = this.targetOf(collectionId, recordId);
    const madeBar = collection.made && made ? made.barFor(collectionId, recordId) : null;
    const drafts = this.draftsOf(collection, record, recordId);
    const { aside, large, sections, viewer } = panels.of(target);
    const { element, tabs } = recordPage(collection, target, {
      madeBar,
      isMade: made?.isMade(collectionId, recordId) === true,
      drafts,
      rows: !board ? [] : grids.onRecordsOf(collectionId).map((grid) => ({ grid, draw: (look) => board.rowView(grid, recordId, grid.rowsOnRecords?.label ?? grid.label, look) })),
      sections,
      toMake: (counted) => board?.toMakeView(counted, recordId) ?? h("span"),
    });
    this.tabs = tabs;
    const caption = viewer && board ? board.modelView(viewer.grids, recordId, viewer.view) : null;
    const layout = [collection.given ? "sole" : "", viewer || large ? "wide" : "", large ? "large" : ""].filter(Boolean).join(" ");
    return withPanel(element, [...(viewer ? [h("div", { className: "model-view" }, caption, viewer.host)] : []), ...aside], layout);
  }

  /** One item of a record's list alone, with the panels that show it beside it. */
  item(collectionId: string, recordId: string, item: ItemPlace): HTMLElement {
    const { workspace, panels } = this.host;
    const field = workspace.collection(collectionId)?.schema.fields.find((candidate): candidate is ListField => candidate.kind === "list" && candidate.key === item.list);
    const items = asArray(workspace.record(collectionId, recordId)?.[item.list]).filter(isJsonObject);
    const index = items.findIndex((candidate) => idOf(candidate) === item.id);
    const found = items[index];
    if (!field || !found) return h("p", { className: "muted" }, GONE);
    const target = this.targetOf(collectionId, recordId);
    const { aside, large } = panels.of(target, item);
    return withPanel(itemPage(field, target, [item.list, index], found), aside, large ? "wide large" : "");
  }

  /** The record's drafts, where it has some to pick from, with the field that a kept one goes into, while that is shown. */
  private draftsOf(collection: Collection, record: JsonObject, recordId: string): { readonly area: HTMLElement; readonly field: Field } | null {
    const { fields } = collection.schema;
    const field = collection.drafts ? fields.find((candidate) => candidate.key === collection.drafts?.field) : undefined;
    return this.host.drafts && field && isShown(field, { holder: record, fields, record }) ? { area: this.host.drafts.boxFor(collection.id, recordId), field } : null;
  }

  /** The record being edited, on its own page. */
  private targetOf(collectionId: string, recordId: string): EditTarget {
    const { workspace, files, sections, pictures, grids, panels, redraw, fileSet } = this.host;
    return {
      workspace,
      collectionId,
      recordId,
      redraw,
      files,
      sections,
      onFileSet: (path, file) => fileSet(collectionId, recordId, path, file),
      itemPanels: (path, item, pictured) => grids.onItem(collectionId, path, (grid, board, label) => board.itemView(grid, recordId, idOf(item), label, pictured)),
      itemThumbs: (path, item) => grids.onItem(collectionId, path, (grid, board) => board.thumbView(grid, recordId, idOf(item))),
      preview: {
        shown: (path) => panels.previewedItem(collectionId, recordId, path),
        show: (path, item) => {
          grids.onItem(collectionId, path, (grid, board) => grid.cellModels && board.showModel(grid, recordId, idOf(item)));
          panels.turnTo(path, item);
        },
      },
      pictureOf: (path, item) => pictures?.pictureOf(path.join("."), item, panels.viewOf(collectionId, recordId)) ?? Promise.resolve(null),
    };
  }
}

/** A page with its panels beside it, where it has any. */
function withPanel(page: HTMLElement, aside: readonly HTMLElement[], layout: string): HTMLElement {
  return aside.length > 0 ? h("div", { className: `with-panel ${layout}` }, page, h("aside", { className: "panel", attrs: { "data-testid": "panel" } }, ...aside)) : page;
}
