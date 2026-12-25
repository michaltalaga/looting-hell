// Says what each dressed figure of the content is put together from, as JSON on standard output, for the pipeline
// (`pipeline/dressed/`): the wardrobe's own reading of a figure, so the scripts know no slots and no pieces.
// With --list, writes instead which models each look of the game draws them from, once those are made.
// Usage: node tools/figures/outfits.ts [--list]

import { join } from "node:path";
import { FigureFiles } from "../../admin/lootingHell/wardrobe/figureFiles.ts";

const files = new FigureFiles(join(import.meta.dirname, "..", ".."));
const figures = await files.figures();
if (process.argv.includes("--list")) await files.writeList(figures);
else console.log(JSON.stringify(figures, null, 2));
