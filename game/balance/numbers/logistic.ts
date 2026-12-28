/** The chance that goes with a number from minus to plus infinity: 0 is even. */
export function chanceOf(lean: number): number {
  return 1 / (1 + Math.exp(-lean));
}

/** What is known of one try: whether it came off, and as what. `slopes` tells how much `lean` changes with each of the numbers looked for. */
export interface Try {
  readonly cameOff: boolean;
  readonly lean: number;
  readonly slopes: readonly number[];
}

/** Steps after which numbers have settled long ago. */
const MOST_STEPS = 40;
/** A step that changes no number by more than this is the last. */
const SETTLED = 1e-5;
/** The largest a number may change in one step, so that a few odd tries don't throw it far off. */
const LONGEST_STEP = 1;

/**
 * Looks for the numbers under which what happened is likeliest (Newton's method). `looksLike` says of each try how it leans under
 * these numbers; `firmness` how hard each number is held to where it starts, as if so much had been seen of it before: it keeps
 * whatever was hardly ever tried from running off.
 */
export function likeliest(start: readonly number[], firmness: readonly number[], looksLike: (numbers: readonly number[]) => readonly Try[]): readonly number[] {
  let numbers = [...start];
  for (let step = 0; step < MOST_STEPS; step += 1) {
    const pull = numbers.map((number, at) => (firmness[at] ?? 0) * ((start[at] ?? 0) - number));
    const bend = numbers.map((_, row) => numbers.map((__, column) => (row === column ? (firmness[row] ?? 0) : 0)));
    for (const { cameOff, lean, slopes } of looksLike(numbers)) {
      const chance = chanceOf(lean);
      const weight = chance * (1 - chance);
      slopes.forEach((slope, row) => {
        if (slope === 0) return;
        pull[row] = (pull[row] ?? 0) + slope * ((cameOff ? 1 : 0) - chance);
        const line = bend[row] as number[];
        slopes.forEach((other, column) => {
          line[column] = (line[column] ?? 0) + slope * other * weight;
        });
      });
    }
    const change = solved(bend, pull).map((by) => Math.max(-LONGEST_STEP, Math.min(LONGEST_STEP, by)));
    numbers = numbers.map((number, at) => number + (change[at] ?? 0));
    if (change.every((by) => Math.abs(by) < SETTLED)) break;
  }
  return numbers;
}

/** Solves so many equations for as many numbers (Gauss, the largest first). */
function solved(rows: readonly (readonly number[])[], right: readonly number[]): readonly number[] {
  const lines = rows.map((row, at) => [...row, right[at] ?? 0]);
  const size = lines.length;
  for (let at = 0; at < size; at += 1) {
    const largest = lines.reduce((best, line, row) => (row >= at && Math.abs(line[at] ?? 0) > Math.abs(lines[best]?.[at] ?? 0) ? row : best), at);
    [lines[at], lines[largest]] = [lines[largest] as number[], lines[at] as number[]];
    const line = lines[at] as number[];
    const lead = line[at] || Number.EPSILON;
    for (const other of lines) {
      if (other === line) continue;
      const times = (other[at] ?? 0) / lead;
      if (times !== 0) { for (let column = at; column <= size; column += 1) other[column] = (other[column] ?? 0) - times * (line[column] ?? 0); }
    }
  }
  return lines.map((line, at) => (line[size] ?? 0) / (line[at] || Number.EPSILON));
}
