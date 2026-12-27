import KEPT_FILES from "virtual:kept-files";
import { keptAddresses } from "./infrastructure/site/keptAddresses";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";

/** Where the site serves a file that the game names. Apart from `page.ts`, as the list of all files is long and the title page needs none of them. */
export const servedAt = keptAddresses(KEPT_FILES);

/** The site's models. */
export const siteFiles = siteModelFiles((url) => window.fetch(servedAt(url)));
