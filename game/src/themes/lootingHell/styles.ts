import type { ArtStyle } from "../../domain/model/artStyle";
import { records } from "./contentRecords";

/** Looting Hell's art styles, each taken from a warband picture: data, edited in the content editor. */
export const ART_STYLES: readonly ArtStyle[] = records(import.meta.glob<ArtStyle>("./content/styles/*.json", { eager: true, import: "default" }));
