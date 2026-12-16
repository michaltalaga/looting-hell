import type { Json } from "../json.ts";
import { madeState } from "../madeFiles.ts";
import type { MadeFile } from "../schema.ts";
import { button, h } from "./dom.ts";

/** A file being made, or the last one made on this page: which record's, and the tool's latest line. */
export interface MakingNow {
  readonly key: string;
  readonly busy: boolean;
  readonly line: string;
}

const STATE_WORDS = {
  none: "not made yet",
  current: "up to date",
  outdated: "made from other settings: generate it again",
} as const;

/** Whether a record's file is made and up to date, the button that makes it, and what the tool says while it works. */
export function madeFileBar(made: MadeFile, what: { readonly from: Json } | { readonly cannot: string }, madeFrom: Json | undefined, making: MakingNow | null, key: string, onMake: () => void): HTMLElement[] {
  const state = "from" in what ? madeState(what.from, madeFrom) : "cannot";
  const words = "from" in what ? STATE_WORDS[madeState(what.from, madeFrom)] : what.cannot;
  const generate = button(`Generate ${made.label}`, onMake, { className: "primary" });
  generate.disabled = state === "cannot" || making?.busy === true;
  const line = making && (making.key === key || making.busy) ? making.line : "";
  return [
    h("span", { className: `made-state ${state}`, attrs: { "data-state": state } }, `${capitalised(made.label)}: ${words}`),
    generate,
    h("span", { className: "made-line", attrs: { role: "status", "data-testid": "made-line" } }, line),
  ];
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
