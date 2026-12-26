import { existsSync } from "node:fs";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { readRecords } from "../../editor/server/contentFiles.ts";
import { readJsonObject } from "../../editor/server/jsonFile.ts";
import { MADE_FROM_FILE } from "../../editor/server/madeFilesApi.ts";
import type { JsonObject } from "../../editor/json.ts";
import { lootingHellFiles } from "../contentFiles.ts";
import { BATTLE_MODELS, battleFigures, battleModel, drawnFrom } from "./battleFigures.ts";
import type { BattleFigure } from "./battleFigures.ts";

/** The content a figure is put together from. */
const COLLECTIONS: readonly string[] = ["parts", "equipment", "warbands", "villagers", "figures"];
/** Where the game reads which models each look draws a figure from. */
const LIST = "src/themes/trialBattle/content/dressedFigures.json";
/** Pictures of the camp's fighters taken ahead (`npm run bake:pictures`), each named for the model it shows and what is wrong with them (`src/presentation/camp/pictureNames.ts`). */
const PICTURES = "src/themes/lootingHell/campPictures/3d";
const WOUNDED = "-wounded";

/** The game's dressed figures on disk: the content they are in, their models, and the list the game finds those by. */
export class FigureFiles {
  private readonly game: string;
  /** Where the models are, a folder for each look. */
  readonly models: string;

  constructor(gameFolder: string) {
    this.game = gameFolder;
    this.models = join(gameFolder, "public", BATTLE_MODELS);
  }

  readonly hasModel = (address: string): boolean => existsSync(join(this.game, "public", address));

  /** Every figure as the content has it now. */
  async figures(): Promise<readonly BattleFigure[]> {
    const read = lootingHellFiles(this.game).filter(({ id }) => COLLECTIONS.includes(id)).map(async (files) => [files.id, await readRecords(files)] as const);
    return battleFigures(new Map(await Promise.all(read)), this.hasModel);
  }

  /** What each figure's models were made from. */
  madeFrom(): Promise<JsonObject> {
    return readJsonObject(join(this.models, "sculpted", MADE_FROM_FILE));
  }

  /** Writes the list as the figures and their models are now, and says which of them it had otherwise, or not at all. */
  async writeList(figures: readonly BattleFigure[]): Promise<readonly string[]> {
    const path = join(this.game, LIST);
    const [before, now] = [await readJsonObject(path), drawnFrom(figures, this.hasModel)];
    if (JSON.stringify(before) !== JSON.stringify(now)) await writeFile(path, `${JSON.stringify(now, null, 2)}\n`);
    return Object.keys(now).filter((id) => JSON.stringify(before[id]) !== JSON.stringify(now[id]));
  }

  /** Takes away the pictures of a figure as it was: the camp then takes them live, until they are made ahead again. */
  async dropPictures({ id, outfit }: BattleFigure): Promise<void> {
    const name = battleModel("smooth", id).replace(/^\/models\/|\.glb$/g, "");
    const pictured = ["", ...outfit.injuries.map((injury) => `-${injury.id}`)].flatMap((hurt) => [hurt, `${hurt}${WOUNDED}`]);
    for (const kind of pictured) await rm(join(this.game, PICTURES, `${name}${kind}.webp`), { force: true });
  }
}
