/** Shares people out among so many rows, as evenly as can be, the first of them in the first row. */
export function inRows<T>(people: readonly T[], rows: number): readonly (readonly T[])[] {
  const upTo = (row: number) => Math.ceil((row * people.length) / rows);
  return Array.from({ length: rows }, (_, row) => people.slice(upTo(row), upTo(row + 1)));
}

/** Places side by side, so far apart, as distances from their middle: the one nearest it first, then ever further out to both sides. */
export function fromMiddleOut(count: number, apart: number): readonly number[] {
  return Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * apart).toSorted((a, b) => Math.abs(a) - Math.abs(b));
}
