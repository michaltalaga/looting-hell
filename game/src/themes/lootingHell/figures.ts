const FIGURES = import.meta.glob<{ readonly id: string; readonly body: { readonly build: string } }>("./content/figures/*.json", { eager: true, import: "default" });

/** Which of the wardrobe's bodies each dressed figure stands on, by its id. */
export const FIGURE_BUILDS: ReadonlyMap<string, string> = new Map(Object.values(FIGURES).map(({ id, body }) => [id, body.build]));
