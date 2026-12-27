import { createHash } from "node:crypto";
import type { Plugin } from "vite";
import { withAllTheyImport } from "./headStart.ts";

/** A script, by its chunk's name, whose version these pages are to know without loading it, and the name they find it under. */
export interface ScriptEdition {
  readonly pages: readonly string[];
  readonly script: string;
  readonly name: string;
}

/** Letters of an edition. */
const LENGTH = 16;

/** Has pages say in their head which version of a script the site has: it changes with the script's code and that of all it imports, and with nothing else. What a page keeps of that script's work can so be told from what an older version made. Only a built site says so, as code changes under the development server. */
export function scriptEdition({ pages, script, name }: ScriptEdition): Plugin {
  return {
    name: "script-edition",
    transformIndexHtml: {
      order: "post",
      handler(_, { path, bundle }) {
        if (!bundle || !pages.includes(path.replace(/^\//, ""))) return [];
        // The files' names change with their content.
        const content = createHash("sha256").update(withAllTheyImport([script], bundle).toSorted().join("\n")).digest("hex").slice(0, LENGTH);
        return [{ tag: "meta", attrs: { name, content }, injectTo: "head" }];
      },
    },
  };
}
