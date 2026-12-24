import type { Json } from "../json.ts";
import { madeState } from "../madeFiles.ts";
import type { MadeFile } from "../schema.ts";
import { button, h } from "./dom.ts";

/** A record's file being made, or made last on this page: whether the tool still works, and its latest line. */
export interface MakingNow {
  readonly busy: boolean;
  readonly line: string;
}

const STATE_WORDS = {
  none: "not made yet",
  current: "up to date",
  outdated: "out of date",
} as const;

/** Whether a record's file is made and up to date, the button that makes it, and what the tool says while it works. */
export function madeFileBar(made: MadeFile, what: { readonly from: Json } | { readonly cannot: string }, madeFrom: Json | undefined, making: MakingNow | null, onMake: () => void): HTMLElement[] {
  const state = "from" in what ? madeState(what.from, madeFrom) : "cannot";
  const words = "from" in what ? STATE_WORDS[madeState(what.from, madeFrom)] : what.cannot;
  const isCurrent = state === "current";
  // Asked for only while it is needed; making an up to date file again is there, but quiet.
  const generate = button(isCurrent ? "Generate again" : "Generate", onMake, { className: isCurrent ? "quiet" : "primary", attrs: { "aria-label": `Generate ${made.label}` } });
  generate.disabled = making?.busy === true;
  const line = making?.line ?? "";
  return [
    h("span", { className: `made-state ${state}`, attrs: { "data-state": state } }, `${capitalised(made.label)}: ${words}`),
    ...(state === "cannot" ? [] : [generate]),
    h("span", { className: "made-line", attrs: { role: "status", "data-testid": "made-line" } }, line),
  ];
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
