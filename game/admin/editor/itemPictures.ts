import type { JsonObject } from "./json.ts";
import type { PanelView } from "./schema.ts";

/** Takes pictures of the items of records' lists, such as a warband's fighter types: also of one that is in no list yet, to show what a new one would start as. */
export interface ItemPictures {
  /** The address of a picture of an item of this list of the record; null where there is nothing to see. */
  pictureOf(list: string, item: JsonObject, record: PanelView): Promise<string | null>;
}
