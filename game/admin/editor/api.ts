/** Where the editor's page reads and writes content on its local server. */
export const CONTENT_API = "/api/content";

/** Where the page reads and asks for files made from records, such as 3D models. */
export const MADE_API = "/api/made";

/** Where the page follows the local server's background jobs. */
export const JOBS_API = "/api/jobs";

/** Where the page keeps and reads files a record's made file is made from, such as a model to import. */
export const SOURCES_API = "/api/sources";

/** Where the page asks for a record's drafts, such as pictures from a prompt, reads them and keeps one. */
export const DRAFTS_API = "/api/drafts";

/** Where the page asks for what has to follow a save, such as models made anew. */
export const AFTER_SAVE_API = "/api/after-save";
