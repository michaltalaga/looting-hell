/** An item of one of a record's lists, such as a warband's fighter type. */
export interface ItemPlace {
  readonly list: string;
  readonly id: string;
}

/** What the main area shows: one record, or a single item of it on a page of its own, one comparison or one grid. Kept in the address after `#`, so a reload stays there. */
export type Place = { readonly kind: "record"; readonly collection: string; readonly id: string; readonly item?: ItemPlace } | { readonly kind: "comparison"; readonly id: string } | { readonly kind: "grid"; readonly id: string };

export function placeToHash(place: Place): string {
  if (place.kind === "record") return `#record/${place.collection}/${place.id}${place.item ? `/${place.item.list}/${place.item.id}` : ""}`;
  return place.kind === "comparison" ? `#compare/${place.id}` : `#grid/${place.id}`;
}

export function placeFromHash(hash: string): Place | null {
  const [kind, first, second, list, item] = hash.replace(/^#/, "").split("/").map(decodeURIComponent);
  if (kind === "record" && first && second) return { kind: "record", collection: first, id: second, ...(list && item ? { item: { list, id: item } } : {}) };
  if (kind === "compare" && first) return { kind: "comparison", id: first };
  if (kind === "grid" && first) return { kind: "grid", id: first };
  return null;
}

/** Where the app keeps its place: the browser's address, or a variable in tests. */
export interface PlaceKeeper {
  get(): Place | null;
  set(place: Place): void;
}
