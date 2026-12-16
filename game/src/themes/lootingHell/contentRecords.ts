/** Every record of a content folder, one JSON file each, in the order of their names. */
export function records<T extends { readonly name: string }>(files: Record<string, T>): readonly T[] {
  return Object.values(files).sort((a, b) => a.name.localeCompare(b.name));
}
