/** What the main area shows: one record, one comparison or one grid. Kept in the address after `#`, so a reload stays there. */
export type Place = { readonly kind: "record"; readonly collection: string; readonly id: string } | { readonly kind: "comparison"; readonly id: string } | { readonly kind: "grid"; readonly id: string };

export function placeToHash(place: Place): string {
  if (place.kind === "record") return `#record/${place.collection}/${place.id}`;
  return place.kind === "comparison" ? `#compare/${place.id}` : `#grid/${place.id}`;
}

export function placeFromHash(hash: string): Place | null {
  const [kind, first, second] = hash.replace(/^#/, "").split("/").map(decodeURIComponent);
  if (kind === "record" && first && second) return { kind: "record", collection: first, id: second };
  if (kind === "compare" && first) return { kind: "comparison", id: first };
  if (kind === "grid" && first) return { kind: "grid", id: first };
  return null;
}

/** Where the app keeps its place: the browser's address, or a variable in tests. */
export interface PlaceKeeper {
  get(): Place | null;
  set(place: Place): void;
}
