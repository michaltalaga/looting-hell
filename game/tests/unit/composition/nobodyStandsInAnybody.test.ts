// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { figureOf } from "../../../src/application/figures";
import type { Fate } from "../../../src/application/view/viewModel";
import { campLooks } from "../../../src/composition/campLooks";
import type { Fought } from "../../../src/presentation/afterBattle/afterBattleView";
import { bandAtGate } from "../../../src/presentation/afterBattle/babylon/bandAtGate";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { pixelArt } from "../../../src/presentation/camp/babylon/campArt";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import { CampModels } from "../../../src/presentation/camp/babylon/campModels";
import { neverJumps } from "../../../src/presentation/camp/framePace";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { PICTURES } from "../presentation/camp/campFixtures";
import { NullStage } from "../presentation/camp/nullStage";
import { Overlaps, present } from "../support/overlaps";
import { DrawnBand, solidOf, surfaceOf } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
/** A frame, in milliseconds, and how many times as fast the field's own time goes. */
const FRAME = 100;
const TIMES = 2;
/** How long everybody is watched once the last of the loot is in the chest, in frames: until all are back in their places. */
const GOING_BACK = 60;
const FATES: Readonly<Record<string, Fate>> = { D: "dead", R: "recovered", W: "wounded", S: "scarred" };
/** Those left on the ground hold nothing in their hands any more: it lies there, and one may step over it. */
const STAYS_DOWN: ReadonlySet<Fate | undefined> = new Set<Fate | undefined>(["dead", "wounded"]);

let stage: NullStage;
afterEach(async () => {
  await stage.leave();
});

describe("nobody goes through anybody else or through the chest, as they are drawn", () => {
  // A letter for each of the band: "." for one on their feet, or else what becomes of one who fell.
  it.each([["mad-megs-mob", ".D.RW.S..."], ["landsknechts", ".D.R..."]])("after a battle: %s, %s", { timeout: 90_000 }, async (warbandId, plan) => {
    stage = new NullStage(1366, 633);
    const [shown, placed] = [vi.spyOn(CampBand.prototype, "show"), vi.spyOn(CampModels.prototype, "place")];
    const look = campLooks().lookFor(warbandId);
    const { recruits } = LOOTING_HELL.warbandTypes.find(({ id }) => id === warbandId)!;
    const fought = plan.split("").map((letter, index): Fought => ({
      id: `${index} ${recruits[index % recruits.length]!.id}`,
      recruitId: recruits[index % recruits.length]!.id,
      lastingInjuries: [],
      scar: null,
      fell: letter !== ".",
      fate: null,
      figure: { ...figureOf(`F ${index}`, { name: "Anybody", hireable: true }), leader: index === 0 },
      tag: document.createElement("button"),
    }));
    const view = bandAtGate({ makeEngine: () => stage.engine, readModel, drawn: pixelArt(3).camp, still: () => false, pace: neverJumps })({ look, pictures: PICTURES }, fought, [{ lootId: "gold", pieces: 60 }]);
    document.body.replaceChildren(view.element);
    while (view.element.dataset["state"] !== "ready") await stage.draw(1, FRAME);
    view.hurry(TIMES);
    const [band] = shown.mock.contexts as readonly CampBand[];
    const [things] = placed.mock.contexts as readonly CampModels[];
    const inHand = new DrawnBand(new ModelLibrary(new Scene(new NullEngine()), readModel));
    await inHand.load(fought.flatMap((one) => look.figureOf(one)!.held));
    const chest = { name: "the chest", body: solidOf(surfaceOf(things!.meshesOf("chest")!)) };
    const fates = new Map(fought.map(({ id }, index) => [id, FATES[plan[index]!]]));

    const overlaps = new Overlaps();
    let frames = 0;
    const watch = async (doing: string, done: () => boolean) => {
      while (!done()) {
        await stage.draw(1, FRAME);
        frames += 1;
        const people = inHand.now(band!).map((one, index) => {
          const { id, putDown } = shown.mock.lastCall![0][index]!;
          return present(id, one, !putDown && !STAYS_DOWN.has(fates.get(id)));
        });
        overlaps.look(`${doing}, frame ${frames}`, people, [chest]);
      }
    };
    const until = async (doing: string, told: Promise<unknown>) => {
      let isDone = false;
      void told.then(() => {
        isDone = true;
      });
      await watch(doing, () => isDone);
    };

    for (const { id } of fought.filter(({ fell }) => fell)) {
      await until(`somebody goes to ${id}`, view.awaitFate(id));
      await until(`${id} is found`, view.showFate(id, fates.get(id)!));
    }
    await until("the loot comes in", view.bringLoot(() => undefined));
    const last = frames + GOING_BACK;
    await watch("everybody goes back", () => frames >= last);
    view.dispose();
    expect(overlaps.all).toEqual([]);
  });
});
