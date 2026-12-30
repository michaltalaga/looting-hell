/** What somebody is spoken of as. */
export type Sex = "woman" | "man";

/** What is said over the dead at their graves: over the first of a day by what they were, over the next one of two, and over any more. */
export type EulogyWords = Readonly<Record<Sex | "neither" | "both" | "all", string>>;

/** What is said over somebody, so many having been buried before them on the same day. */
export function eulogyOver(words: EulogyWords, sex: Sex | null, before: number): string {
  if (before === 0) return words[sex ?? "neither"];
  return before === 1 ? words.both : words.all;
}
