/** How many times a mission may be fought, the usual first. */
const TIMES: readonly number[] = [100, 1000, 20];

/** The choices of how many times; an address that names a number of its own (`?times=4`) has that alone, as the browser tests do. */
export function howManyTimes(address: URLSearchParams): readonly number[] {
  const asked = Number(address.get("times"));
  return asked > 0 ? [asked] : TIMES;
}
