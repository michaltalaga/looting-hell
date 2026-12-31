import type { RecruitType, WarbandType } from "../../domain/model/warband";
import landsknechts from "./content/warbands/landsknechts.json";
import madMegsMob from "./content/warbands/mad-megs-mob.json";
import { isCreature } from "./creatures";
import { VILLAGER_FIGURES } from "./villagers";

/** What the game needs of a figure: its models are filed under its id, or its body's where that is a creature, and its moves are its body's. The rest of what the content holds of it is for making those models. */
export interface FigureRecord {
  readonly id: string;
  readonly body: { readonly build: string };
}

/** A warband as its file holds it: each fighter type with its figure whole, which the game knows by what its models are filed under. */
export type WarbandFile = Omit<WarbandType, "recruits"> & { readonly recruits: readonly (Omit<RecruitType, "figure"> & { readonly figure?: FigureRecord })[] };

/** The warband type a file holds. */
export function warbandOf(file: WarbandFile): WarbandType {
  return { ...file, recruits: file.recruits.map(({ figure, ...recruit }) => ({ ...recruit, figure: figure ? filedUnder(figure) : null })) };
}

const filedUnder = ({ id, body }: FigureRecord): string => (isCreature(body.build) ? body.build : id);

/** What each villager's models are filed under, by their id. */
export const VILLAGERS_FILED: ReadonlyMap<string, string> = new Map(VILLAGER_FIGURES.map((figure) => [figure.id, filedUnder(figure)]));

const READY = import.meta.glob<FigureRecord>("./content/figures/*.json", { eager: true, import: "default" });
const FIGHTERS = [madMegsMob, landsknechts].flatMap(({ recruits }) => recruits.map(({ figure }) => figure));

/** The bodies whose bones the others stand on, and so those that moves are made for: a skeleton's are a man's. */
const BONES_OF: Readonly<Record<string, Bones>> = { woman: "woman", man: "man", skeleton: "man" };
export type Bones = "woman" | "man";

/** Which of the wardrobe's bodies each dressed figure stands on, by its id: the fighter types', the villagers', and those put together ready for foes. */
export const FIGURE_BUILDS: ReadonlyMap<string, string> = new Map([...FIGHTERS, ...VILLAGER_FIGURES, ...Object.values(READY)].map(({ id, body }) => [id, body.build]));

/** Whose bones a dressed figure stands on, by its id; null for one that isn't dressed, such as a creature. */
export const bonesOf = (figureId: string): Bones | null => BONES_OF[FIGURE_BUILDS.get(figureId) ?? ""] ?? null;
