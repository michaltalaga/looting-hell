import type { DraftsOf } from "../schema.ts";
import { button, h } from "./dom.ts";
import type { MakingNow } from "./madeFileBar.ts";

/** How many of a record's newest drafts are shown. */
export const DRAFTS_SHOWN = 12;

/** What the drafts box shows: whether more can be made now, the tool's latest line, and the drafts with where each is read. */
export interface DraftsShown {
  readonly cannot: string | null;
  readonly making: MakingNow | null;
  readonly drafts: readonly { readonly id: string; readonly url: string }[];
}

/** A record's drafts: the button that makes more, what the tool says while it works, and each draft with a button that keeps it. */
export function draftsBox(of: DraftsOf, shown: DraftsShown, onMake: () => void, onKeep: (draft: string) => void): HTMLElement[] {
  const make = button(`Make ${of.label}`, onMake, { className: "primary" });
  make.disabled = shown.cannot !== null || shown.making?.busy === true;
  const line = shown.cannot ?? shown.making?.line ?? (shown.drafts.length === 0 ? `No ${of.label} yet.` : `Pick one to use.`);
  const drafts = shown.drafts.slice(0, DRAFTS_SHOWN).map((draft, index) =>
    h(
      "figure",
      { className: "draft", attrs: { "data-draft": draft.id } },
      h("img", { attrs: { src: draft.url, alt: `Draft ${index + 1}`, loading: "lazy" } }),
      button("Use", () => onKeep(draft.id), { className: "small", attrs: { "aria-label": `Use draft ${index + 1}` } }),
    )
  );
  return [
    h("div", { className: "drafts-head" }, make, h("span", { className: "drafts-line", attrs: { role: "status", "data-testid": "drafts-line" } }, line)),
    ...(drafts.length > 0 ? [h("div", { className: "drafts-grid" }, ...drafts)] : []),
  ];
}
