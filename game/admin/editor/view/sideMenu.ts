import { branchesTo, hasUnsaved, searched } from "../menu.ts";
import type { MenuBranch, MenuLeaf, MenuNode, MenuRecords } from "../menu.ts";
import { MemoryOpenSections } from "../openSections.ts";
import type { OpenSections } from "../openSections.ts";
import { placeToHash } from "../places.ts";
import type { Place } from "../places.ts";
import { adder } from "./adder.ts";
import { button, h } from "./dom.ts";
import { foldable } from "./foldable.ts";

/** What the menu needs from the page around it. */
export interface MenuHost {
  /** The whole menu as the content stands now. */
  nodes(): readonly MenuNode[];
  /** The place shown now. */
  here(): Place | null;
  go(place: Place): void;
  /** What a record added to these is called, as in "New ability". */
  itemLabel(records: MenuRecords): string;
  /** Adds a record of the name given among these, and shows it. */
  add(records: MenuRecords, name: string): void;
  readonly sections: OpenSections;
}

/**
 * The menu on the left: groups that fold, each branch open or shut as it was left, and a box that finds
 * anything in it by name. It is drawn again only when what it shows changes, so a click on it isn't lost.
 */
export class SideMenu {
  readonly element: HTMLElement;
  private readonly host: MenuHost;
  private readonly search = h("input", { className: "menu-search", attrs: { type: "search", placeholder: "Find…", "aria-label": "Find in the menu" } });
  private readonly tree = h("div", { className: "menu-tree" });
  /** The branch a name for a new record is being typed in. */
  private adding: string | null = null;
  private shown = "";

  constructor(host: MenuHost) {
    this.host = host;
    this.element = h("div", { className: "menu" }, h("div", { className: "menu-find" }, this.search), this.tree);
    this.search.addEventListener("input", () => this.draw());
    this.search.addEventListener("keydown", (event) => {
      if (event.key === "Escape") this.clearSearch();
    });
  }

  draw(): void {
    const nodes = searched(this.host.nodes(), this.search.value);
    const here = this.host.here();
    const words = JSON.stringify([nodes, here, this.search.value, this.adding]);
    if (words === this.shown) return;
    this.shown = words;
    const drawn = nodes.map((node) => this.node(node));
    this.tree.replaceChildren(...(drawn.length > 0 ? drawn : [h("p", { className: "muted menu-none" }, "Nothing by that name.")]));
  }

  /** Opens the branches that lead to the place shown, and brings its line into view, as after a link led there. */
  reveal(): void {
    const here = this.host.here();
    const hash = here && placeToHash(here);
    const branches = branchesTo(this.host.nodes(), (place) => placeToHash(place) === hash);
    for (const branch of branches) this.host.sections.setOpen(foldKey(branch), true);
    this.adding = null;
    this.shown = "";
    this.draw();
    this.tree.querySelector("[aria-current]")?.scrollIntoView?.({ block: "nearest" });
  }

  private clearSearch(): void {
    this.search.value = "";
    this.draw();
  }

  private node(node: MenuNode): HTMLElement {
    return node.kind === "leaf" ? this.leaf(node) : this.branch(node);
  }

  private leaf(leaf: MenuLeaf): HTMLElement {
    const here = this.host.here();
    const current = here !== null && placeToHash(here) === placeToHash(leaf.place);
    const line = button(leaf.label, () => this.host.go(leaf.place), { className: `link${current ? " current" : ""}${leaf.unsaved ? " unsaved-dot" : ""}`, attrs: current ? { "aria-current": "page" } : {} });
    if (leaf.detail) line.append(" ", h("span", { className: "link-detail" }, leaf.detail));
    return line;
  }

  /** While something is searched for, what was found is open, whatever was left shut, and that isn't kept. */
  private branch(branch: MenuBranch): HTMLElement {
    const sections = this.search.value.trim() === "" ? this.host.sections : new MemoryOpenSections();
    const summary = [h("span", { className: `branch-label${hasUnsaved(branch) ? " unsaved-dot" : ""}` }, branch.label), ...(branch.count === null ? [] : [h("span", { className: "branch-count" }, String(branch.count))])];
    const fold = foldable(foldKey(branch), sections, branch.openAtFirst, "branch", summary, ...branch.nodes.map((node) => this.node(node)), this.adder(branch));
    fold.setAttribute("data-branch", branch.label);
    return fold;
  }

  /** A line that adds a record, which turns into a box for its name once pressed. */
  private adder(branch: MenuBranch): HTMLElement | null {
    const { adds } = branch;
    if (!adds) return null;
    const itemLabel = this.host.itemLabel(adds);
    if (this.adding !== branch.key) return button(`New ${itemLabel}`, () => this.startAdding(branch), { className: "link add" });
    const box = adder(itemLabel, (name) => this.host.add(adds, name));
    box.addEventListener("keydown", (event) => {
      if (event.key === "Escape") this.stopAdding();
    });
    return box;
  }

  private startAdding(branch: MenuBranch): void {
    this.adding = branch.key;
    this.draw();
    this.tree.querySelector<HTMLInputElement>(".adder input")?.focus();
  }

  private stopAdding(): void {
    this.adding = null;
    this.draw();
  }
}

/** Where whether a branch is open is kept. */
function foldKey(branch: MenuBranch): string {
  return `branch/${branch.key}`;
}
