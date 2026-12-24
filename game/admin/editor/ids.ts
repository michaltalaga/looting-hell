/** A file-safe id from a name: lower case, plain letters and digits, words joined by hyphens. */
export function slug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const FALLBACK_ID = "item";

/** The slug of the name, with a number added if one of the ids taken already has it. */
export function uniqueId(name: string, taken: readonly string[]): string {
  const base = slug(name) || FALLBACK_ID;
  if (!taken.includes(base)) return base;
  let number = 2;
  while (taken.includes(`${base}-${number}`)) number += 1;
  return `${base}-${number}`;
}

/** The name, with a number added if one of the names taken is the same. */
export function uniqueName(name: string, taken: readonly string[]): string {
  let number = 1;
  const numbered = () => (number === 1 ? name : `${name} ${number}`);
  while (taken.includes(numbered())) number += 1;
  return numbered();
}

/** Ids a file may be named after: no path, no dots, nothing outside the slug's letters. */
export function isSafeId(id: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id);
}
