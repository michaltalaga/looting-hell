/** The bodies a dressed figure is put together on. */
const BUILDS = ["woman", "man", "skeleton"] as const;
export type FigureBuild = (typeof BUILDS)[number];

const FIGURES = import.meta.glob<{ readonly id: string; readonly body: { readonly build: string } }>("./content/figures/*.json", { eager: true, import: "default" });

/** Which body each dressed figure stands on, by its id. */
export const FIGURE_BUILDS: ReadonlyMap<string, FigureBuild> = new Map(Object.values(FIGURES).map(({ id, body }) => [id, BUILDS.find((build) => build === body.build) ?? "woman"]));
