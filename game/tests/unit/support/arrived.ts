import type { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { settle } from "../presentation/camp/campFixtures";

/** Waits until every model asked for has come, so that a scene goes on alike on a machine that opens them slowly. */
export async function arrived(library: ModelLibrary): Promise<void> {
  do await settle(); while (library.loading);
}
