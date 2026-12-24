/** The body a dressed figure is put together on, of the wardrobe's two. */
export type FigureBuild = "woman" | "man";

const FIGURES = import.meta.glob<{ readonly id: string; readonly body: { readonly build: string } }>("./content/figures/*.json", { eager: true, import: "default" });

/** Which body each dressed figure stands on, by its id. */
export const FIGURE_BUILDS: ReadonlyMap<string, FigureBuild> = new Map(Object.values(FIGURES).map(({ id, body }) => [id, body.build === "man" ? "man" : "woman"]));
