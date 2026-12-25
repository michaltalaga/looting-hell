/** What words are turned into numbers by: the golden section, as a share of all a 32-bit number holds. */
const GOLDEN = 0x9e3779b9;

/** A repeatable number from 0 to 1 for a whole number: the same key always gives the same number. */
export function fraction(key: number): number {
  let value = Math.imul(key ^ 0x9e3779b9, 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return ((value ^ (value >>> 16)) >>> 0) / 4_294_967_296;
}

/**
 * A repeatable number from 0 to 1 for a word, such as an id. Words numbered one after another, as a band's fighters are,
 * come out as far from each other as they can. A word's numbers by different sections have nothing to do with each other.
 */
export function fractionOf(word: string, section: number = GOLDEN): number {
  let key = 0;
  for (const character of word) key = Math.imul(key, 31) + character.charCodeAt(0);
  return (Math.imul(key, section) >>> 0) / 4_294_967_296;
}
