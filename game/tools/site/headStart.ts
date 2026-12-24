import type { HtmlTagDescriptor, Plugin, Rolldown } from "vite";

/** Pages the player passes on the way to another, and the scripts, by their chunks' names, that the other one needs. */
export interface HeadStart {
  readonly pages: readonly string[];
  readonly scripts: readonly string[];
}

/** Has the browser fetch the next page's scripts while the player is still on the way to it, once it has nothing better to do. */
export function headStart({ pages, scripts }: HeadStart): Plugin {
  return {
    name: "head-start",
    transformIndexHtml: {
      order: "post",
      handler: (_, { path, bundle }) => (bundle && pages.includes(path.replace(/^\//, "")) ? withAllTheyImport(scripts, bundle).map(prefetch) : []),
    },
  };
}

const prefetch = (file: string): HtmlTagDescriptor => ({ tag: "link", attrs: { rel: "prefetch", as: "script", crossorigin: true, href: `/${file}` }, injectTo: "head" });

/** The files of these chunks and of all that they import. */
export function withAllTheyImport(names: readonly string[], bundle: Rolldown.OutputBundle): readonly string[] {
  const files = new Set<string>();
  const add = (file: string) => {
    const chunk = bundle[file];
    if (chunk?.type !== "chunk" || files.has(file)) return;
    files.add(file);
    chunk.imports.forEach(add);
  };
  for (const name of names) {
    const chunk = Object.values(bundle).find((output) => output.type === "chunk" && output.name === name);
    if (!chunk) throw new Error(`The site has no script named ${name}`);
    add(chunk.fileName);
  }
  return [...files];
}
