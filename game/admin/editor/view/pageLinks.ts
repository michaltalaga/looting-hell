import { h } from "./dom.ts";

/** Another page of the same tool, linked from the bar, such as a gallery beside the editor. */
export interface PageLink {
  readonly label: string;
  readonly href: string;
}

/** The links to the tool's other pages, drawn in a page's bar beside its title: none when there are none. */
export function pageLinks(links: readonly PageLink[]): HTMLElement[] {
  return links.length === 0 ? [] : [h("nav", { className: "bar-links" }, ...links.map((link) => h("a", { attrs: { href: link.href } }, link.label)))];
}
