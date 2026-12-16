/** A fixed seed from ?seed=123 makes every roll repeatable (the end-to-end tests use it); otherwise a fresh one. */
export function seedFrom(search: string, fresh: () => number): number {
  const fixed = Number(new URLSearchParams(search).get("seed"));
  return Number.isInteger(fixed) && fixed > 0 ? fixed : fresh();
}
