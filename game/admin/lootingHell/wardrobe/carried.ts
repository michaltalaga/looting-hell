import { asArray, idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot } from "../../editor/schema.ts";

/** The collection of all that fighters carry, and the key a fighter type keeps what it carries under. */
export const EQUIPMENT = "equipment";

/** The ids of what a fighter type carries, in its order. */
export const carriedBy = (fighterType: JsonObject): readonly string[] => asArray(fighterType[EQUIPMENT]).map((id) => textOf(id));

/** All there is to carry. */
export const itemsOf = (content: ContentSnapshot): readonly JsonObject[] => content.get(EQUIPMENT) ?? [];

export const itemOf = (id: string, content: ContentSnapshot): JsonObject | undefined => itemsOf(content).find((item) => idOf(item) === id);

/** Whether something carried is a weapon, and not just gear. */
export const isWeapon = (item: JsonObject | undefined): item is JsonObject => isJsonObject(item?.["weapon"]);
