import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Blender } from "../../blender/blender.ts";
import { madeState } from "../../editor/madeFiles.ts";
import type { FollowUp } from "../../editor/server/afterSaveApi.ts";
import { battleModel } from "./battleFigures.ts";
import type { BattleFigure } from "./battleFigures.ts";
import type { FigureFiles } from "./figureFiles.ts";
import { outfitJson } from "./outfit.ts";
import { messageOf } from "../../editor/messageOf.ts";

/** A figure's models take seconds. When they take longer than this, in milliseconds, what the tool says tells why, such as that it is being downloaded. */
const USUAL_MS = 20_000;

/**
 * Makes the game's models of the dressed figures that were changed since theirs were made, so that the camp and the
 * battles show each as its content says. `script` is the pipeline's `make_one.py`.
 */
export function figureMaker(files: FigureFiles, blender: Blender, script: string): FollowUp {
  const make = async (figure: BattleFigure, say: (line: string) => void) => {
    const spec = join(files.models, `${figure.id}.figure.json`);
    await writeFile(spec, JSON.stringify(figure));
    try {
      await blender.run(script, [spec, files.models], say);
    } finally {
      await rm(spec, { force: true });
    }
  };
  return async (say) => {
    const figures = await files.figures();
    const changed = new Set<string>();
    const failures: string[] = [];
    for (const figure of await outOfDate(figures, files)) {
      const making = `Making the model of ${figure.owner}…`;
      say(making);
      const started = Date.now();
      try {
        await make(figure, (line) => Date.now() - started > USUAL_MS && say(`${making} ${line}`));
        changed.add(figure.id);
        await files.dropPortraits(figure);
      } catch (error) {
        failures.push(`${figure.owner}: ${messageOf(error)}`);
      }
    }
    for (const id of await files.writeList(figures)) changed.add(id);
    for (const figure of figures.filter(({ id }) => changed.has(id))) await files.dropPictures(figure);
    if (failures.length > 0) throw new Error(failures.join("\n"));
  };
}

/** The figures that are dressed otherwise than their models are, or lack one. */
async function outOfDate(figures: readonly BattleFigure[], files: FigureFiles): Promise<readonly BattleFigure[]> {
  const madeFrom = await files.madeFrom();
  return figures.filter(({ id, outfit, looks }) => madeState(outfitJson(outfit), madeFrom[id]) !== "current" || !looks.every((look) => files.hasModel(battleModel(look, id))));
}
