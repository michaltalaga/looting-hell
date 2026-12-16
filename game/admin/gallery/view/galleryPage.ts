import { button, h } from "../../editor/view/dom.ts";
import { pageLinks } from "../../editor/view/pageLinks.ts";
import type { PageLink } from "../../editor/view/pageLinks.ts";
import { picturesOfKind } from "../catalogue.ts";
import type { Catalogue, Picture } from "../catalogue.ts";

/** What the page needs besides the catalogue: its title, where each picture's file is read, and the tool's other pages. */
export interface GallerySetup {
  readonly title: string;
  readonly fileUrl: (file: string) => string;
  readonly links: readonly PageLink[];
}

const plural = (count: number) => (count === 1 ? "1 picture" : `${count} pictures`);

/**
 * The gallery: every picture as a tile, which can be narrowed to one kind, and a viewer that shows
 * one picture as large as the window allows, or at its own size to look at its details.
 */
export class GalleryPage {
  private readonly catalogue: Catalogue;
  private readonly setup: GallerySetup;
  private readonly kinds = h("div", { className: "kinds", attrs: { role: "group", "aria-label": "Show" } });
  private readonly grid = h("ul", { className: "pictures", attrs: { "data-testid": "pictures" } });
  private readonly viewer = h("div", { className: "viewer", attrs: { role: "dialog", "aria-modal": "true", "data-testid": "viewer" } });
  private kind: string | null = null;
  /** The picture open in the viewer, by its place among the pictures shown. */
  private open: number | null = null;
  private actualSize = false;

  constructor(catalogue: Catalogue, setup: GallerySetup) {
    this.catalogue = catalogue;
    this.setup = setup;
  }

  mount(root: HTMLElement): () => void {
    const bar = h("header", { className: "bar" }, h("h1", {}, this.setup.title), ...pageLinks(this.setup.links), h("span", { className: "status" }, plural(this.catalogue.pictures.length)));
    root.replaceChildren(bar, h("main", { className: "gallery" }, this.kinds, this.grid), this.viewer);
    const onKey = (event: KeyboardEvent) => this.onKey(event);
    root.ownerDocument.addEventListener("keydown", onKey);
    this.draw();
    return () => root.ownerDocument.removeEventListener("keydown", onKey);
  }

  /** Shows only the pictures of one kind, or all of them. */
  show(kind: string | null): void {
    this.kind = kind;
    this.open = null;
    this.draw();
  }

  /** Opens the viewer on a picture, by its place among those shown; null closes it. */
  view(index: number | null): void {
    const count = this.shown().length;
    this.open = index === null || count === 0 ? null : (index + count) % count;
    this.actualSize = false;
    this.drawViewer();
  }

  private shown(): readonly Picture[] {
    return picturesOfKind(this.catalogue, this.kind);
  }

  private onKey(event: KeyboardEvent): void {
    if (this.open === null) return;
    if (event.key === "Escape") this.view(null);
    else if (event.key === "ArrowRight") this.view(this.open + 1);
    else if (event.key === "ArrowLeft") this.view(this.open - 1);
    else return;
    event.preventDefault();
  }

  private draw(): void {
    this.drawKinds();
    this.drawGrid();
    this.drawViewer();
  }

  private drawKinds(): void {
    const choice = (label: string, kind: string | null) => {
      const count = picturesOfKind(this.catalogue, kind).length;
      return button(`${label} (${count})`, () => this.show(kind), { className: "kind", attrs: { "aria-pressed": String(this.kind === kind), "data-kind": kind ?? "all" } });
    };
    this.kinds.replaceChildren(choice("All", null), ...this.catalogue.kinds.map((kind) => choice(kind.label, kind.id)));
  }

  private drawGrid(): void {
    this.grid.replaceChildren(
      ...this.shown().map((picture, index) => {
        const image = h("img", { attrs: { src: this.setup.fileUrl(picture.file), alt: "", loading: "lazy", decoding: "async" } });
        const open = button("", () => this.view(index), { className: "tile", attrs: { "aria-label": picture.title, "data-file": picture.file } });
        open.append(image, h("span", { className: "tile-caption" }, h("strong", {}, picture.title), h("span", {}, `${picture.artist}, ${picture.made}`)));
        return h("li", {}, open);
      }),
    );
  }

  private drawViewer(): void {
    const pictures = this.shown();
    const picture = this.open === null ? undefined : pictures[this.open];
    this.viewer.hidden = picture === undefined;
    if (!picture || this.open === null) {
      this.viewer.replaceChildren();
      return;
    }
    const index = this.open;
    this.viewer.setAttribute("aria-label", picture.title);
    const image = h("img", { attrs: { src: this.setup.fileUrl(picture.file), alt: picture.title } });
    const frame = h("div", { className: this.actualSize ? "viewer-frame actual-size" : "viewer-frame", attrs: { "data-testid": "viewer-frame" } }, image);
    image.addEventListener("click", () => this.toggleSize());
    const source = h("a", { attrs: { href: picture.source, target: "_blank", rel: "noopener noreferrer" } }, "Source");
    const info = h(
      "div",
      { className: "viewer-info" },
      h("h2", {}, picture.title),
      h("p", { className: "muted" }, `${picture.artist}, ${picture.made}. ${picture.licence}. `, source),
      h("span", { className: "viewer-count muted" }, `${index + 1} of ${pictures.length}`),
      button("Previous", () => this.view(index - 1)),
      button("Next", () => this.view(index + 1)),
      button(this.actualSize ? "Fit to window" : "Actual size", () => this.toggleSize()),
      button("Close", () => this.view(null), { className: "primary" }),
    );
    this.viewer.replaceChildren(frame, info);
  }

  private toggleSize(): void {
    this.actualSize = !this.actualSize;
    this.drawViewer();
  }
}
