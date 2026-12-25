/** A repeatable number from 0 to 1 for a whole number: the same key always gives the same number. */
export function fraction(key: number): number {
  let value = Math.imul(key ^ 0x9e3779b9, 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return ((value ^ (value >>> 16)) >>> 0) / 4_294_967_296;
}

/** A repeatable number from 0 to 1 for a word, such as an id. */
export function fractionOf(word: string): number {
  let hash = 0;
  for (const character of word) hash = Math.imul(hash ^ character.charCodeAt(0), 0x01000193);
  return (hash >>> 0) / 4_294_967_296;
}
