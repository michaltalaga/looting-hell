import type { PartDefinition } from "../../domain/model/look";
import { records } from "./contentRecords";

/** Looting Hell's parts, for how each sits at its socket: data, edited in the content editor. */
export const PARTS: readonly PartDefinition[] = records(import.meta.glob<PartDefinition>("./content/parts/*.json", { eager: true, import: "default" }));
