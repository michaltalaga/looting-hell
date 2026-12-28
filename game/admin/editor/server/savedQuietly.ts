import type { Plugin } from "vite";

/** Has a file the editor saves reload none of the pages open, which would throw away what is typed there, while a page opened later has it as it is by then. */
export function savedQuietly(isSaved: (file: string) => boolean): Plugin {
  return { name: "saved-quietly", hotUpdate: ({ file }) => (isSaved(file) ? [] : undefined) };
}
