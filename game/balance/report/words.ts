import type { Ranged } from "../numbers/ranges.ts";
import type { Judgement } from "../targets.ts";

export const percent = (share: number): string => `${Math.round(share * 100)}%`;
export const whole = (number: number): string => String(Math.round(number));
export const tenths = (number: number): string => number.toFixed(1);

/** A number with between what it really lies, such as `22% (14–33%)`. */
export function ranged({ value, low, high }: Ranged, say: (number: number) => string): string {
  return `${say(value)} (${say(low)}–${say(high)})`;
}

/** Gold gained with a plus, spent with a minus. */
export const signed = (gold: number): string => `${gold < 0 ? "−" : "+"}${whole(Math.abs(gold))}`;

export const JUDGEMENTS: Readonly<Record<Judgement, string>> = {
  below: "too little",
  within: "as wanted",
  above: "too much",
  unsure: "can't tell yet, play more campaigns",
};
