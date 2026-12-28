import type { PartDefinition } from "../../domain/model/look";
import equipment from "./content/equipment.json";
import { records } from "./contentRecords";

/** Looting Hell's parts, for how each sits at its socket: data, edited in the content editor. */
export const PARTS: readonly PartDefinition[] = records(import.meta.glob<PartDefinition>("./content/parts/*.json", { eager: true, import: "default" }));

/** Which part each weapon is held as, by the weapon's id: the content's "Looks like". */
export const HELD_AS: ReadonlyMap<string, string> = new Map((equipment as readonly { readonly id: string; readonly held?: string }[]).flatMap(({ id, held }) => (held ? [[id, held]] : [])));
