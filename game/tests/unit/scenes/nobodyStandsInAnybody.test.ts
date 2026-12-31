// @vitest-environment jsdom
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { figureOf } from "../../../src/application/presenters/figures";
import type { Fate } from "../../../src/application/view/viewModel";
import { campLooks } from "../../../src/composition/campLooks";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import type { Fought } from "../../../src/presentation/afterBattle/afterBattleView";
import { bandAtGate } from "../../../src/presentation/afterBattle/atGate/bandAtGate";
import { babylonCamps } from "../../../src/presentation/camp/babylon/babylonCamp";
import { pixelArt } from "../../../src/presentation/camp/babylon/campArt";
import { ON_THE_GROUND } from "../../../src/presentation/camp/onFoot/layingDown";
import { neverJumps } from "../../../src/presentation/camp/framePace";
import { CampBand } from "../../../src/presentation/camp/people/campBand";
import type { GroundPoint } from "../../../src/presentation/camp/road/ground";
import { musterAtGate } from "../../../src/presentation/muster/musterAtGate";
import { elementOf } from "../../../src/presentation/dom/ui/pageSurface";
import { TagOver } from "../../../src/presentation/ui/parts/tagOver";
import { pressable } from "../../../src/presentation/ui/pieces";
import { pageView } from "../../../src/presentation/dom/ui/pageView";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { PICTURES } from "../presentation/camp/campFixtures";
import { NullStage } from "../presentation/camp/nullStage";
import { choice, hurt } from "../presentation/muster/musterModels";
import { Marching } from "../support/marching";
import { Overlaps, present } from "../support/overlaps";
import { nowhere, placeAt } from "../support/placeAt";
import { readModel } from "../support/publicFiles";
import { sceneOfModels } from "../support/sceneOfModels";
import { Slides } from "../support/slides";
import { DrawnBand, solidOf, surfaceOf } from "../support/solids";
import { thingsIn } from "../support/thingsThere";
import { PLAYED_WARBANDS, playedWarband } from "../support/warbands";

/** Whose scenes are played: two warbands' where there are two to play with. */
const [FIRST, SECOND] = [playedWarband(0).id, playedWarband(1).id];
/** A frame, in milliseconds, and how many times as fast the field's own time goes. */
const FRAME = 100;
const TIMES = 2;
const LOOKS_A_SECOND = 1000 / FRAME;
/** How long everybody is watched once the last fate is told, in frames: until all are back in their places. */
const GOING_BACK = 60;
const FATES: Readonly<Record<string, Fate>> = { D: "dead", R: "recovered", W: "wounded", S: "scarred", B: "wounded" };
/** One far larger than people, whom they take for one of their wounded. */
const BY_MISTAKE = "B";

let stage: NullStage;
afterEach(async () => {
  await stage.leave();
});

/** The player picks somebody every so many frames, sooner than whoever was picked before has got to their place; and everybody is watched so many times in a second. */
const PICKS_EVERY = 4;
const LOOKS_EVERY = 2;
const LIT = 0.95;
/** The mission's sheet grows by a line and shrinks again as the bill on it changes, in pixels. */
const A_LINE = 21;
/** Whoever is picked goes straight ahead: no further than this from the line to their place, as when somebody broad stands beside it already, nor back from where they stood, in metres. */
const ASTRAY = 0.5;

/** Whoever looks on never waits longer than this for the next one's fate to be told, in seconds of the field's own time. */
const LONGEST_PAUSE = 16;
/** More bands are made up from these numbers alone: a few more are worth a try after a change to how they go about there (`BANDS=1,2,3`, half a minute each). */
const BANDS = (process.env["BANDS"] ?? "17").split(",").map(Number);

type AfterBattle = readonly [warbandId: string, plan: string];

/** A band of three to eight, some of them fallen. */
function byChance(number: number): AfterBattle {
  const random = new SeededRandom(number);
  const below = (most: number) => Math.floor(random.next() * most);
  const plan = Array.from({ length: 3 + below(6) }, (_, index) => (index > 0 && below(3) === 0 ? "DRWS".charAt(below(4)) : ".")).join("");
  return [below(3) === 0 ? SECOND : FIRST, plan];
}

/** All of them together go at least so far in each scene, in metres: for each who fell, and as a team is picked. */
const GO_FAR = { fell: 1, picked: 20 } as const;
/** Of so many some surely walk beside each other for long enough to march: fewer may well go one after another. */
const SURELY_TOGETHER = 12;

describe("nobody goes through anybody else or through things, slides over the ground, or marches in step with anybody, as they are drawn", () => {
  // A letter for each of the band: "." for one on their feet, or else what becomes of one who fell, or of a devil in their place.
  it.each<AfterBattle>([
    [FIRST, ".D.RW.S..."],
    [SECOND, ".D.R.."],
    [FIRST, "D..."],
    // A devil among them, whom they take for one of theirs.
    [FIRST, "..B.."],
    ...BANDS.map(byChance),
  ])("after a battle: %s, %s", async (warbandId, plan) => {
    stage = new NullStage(1366, 633);
    const shown = vi.spyOn(CampBand.prototype, "show");
    const look = campLooks().lookFor(warbandId);
    const { recruits } = PLAYED_WARBANDS.find(({ id }) => id === warbandId)!;
    const fought = plan.split("").map((letter, index): Fought => ({
      id: `${index} ${recruits[index % recruits.length]!.id}`,
      recruitId: letter === BY_MISTAKE ? LOOTING_HELL.mixUp!.foes[0]! : recruits[index % recruits.length]!.id,
      lastingInjuries: [],
      scar: null,
      fell: letter !== ".",
      fate: null,
      figure: { ...figureOf(`F ${index}`, { name: "Anybody", hireable: true }), leader: index === 0 },
      over: new TagOver(`${index}`, () => ({ tag: pressable({ press: () => undefined }) })),
    }));
    const view = bandAtGate({ seenIn: pageView, drawOn: babylonCamps({ makeEngine: () => stage.engine, models: { read: readModel }, drawn: pixelArt(3).camp }), still: () => false, pace: neverJumps })({ look, pictures: PICTURES }, fought, { room: nowhere(), sheet: nowhere() });
    const page = elementOf(view.piece);
    document.body.replaceChildren(page);
    while (page.dataset["state"] !== "ready") await stage.draw(1, FRAME);
    view.hurry(TIMES);
    const [band] = shown.mock.contexts as readonly CampBand[];
    const inHand = new DrawnBand(sceneOfModels(onTestFinished).library);
    await inHand.load(shown.mock.lastCall![0].flatMap(({ figure }) => figure.held));
    const fates = new Map(fought.map(({ id }, index) => [id, FATES[plan[index]!]]));

    const [overlaps, slides, marching] = [new Overlaps(), new Slides(), new Marching(LOOKS_A_SECOND)];
    let frames = 0;
    const watch = async (doing: string, done: () => boolean) => {
      while (!done()) {
        await stage.draw(1, FRAME);
        frames += 1;
        const everybody = inHand.now(band!).map((one, index) => ({ one, ...shown.mock.lastCall![0][index]! }));
        const people = everybody.map(({ one, id, putDown }) => present(id, one, !putDown));
        // What lies on the ground lies clear of whoever laid it there, too: only as they lay it down or take it up may a hand be in it.
        const laid = everybody.flatMap(({ one, id, pose, putDown }) => (putDown ? [{ name: `what ${id} laid down`, body: one.held, isHandled: putDown.share < 1 || pose.over?.some(({ clip }) => clip === ON_THE_GROUND.clip) }] : []));
        const isItsOwn = (one: string, other: string) => laid.some(({ name, isHandled }) => isHandled && name === other && name === `what ${one} laid down`);
        overlaps.look(`${doing}, frame ${frames}`, [...people, ...laid], [], isItsOwn);
        slides.look(`${doing}, frame ${frames}`, band!, shown.mock.lastCall![0]);
        marching.look(band!, shown.mock.lastCall![0]);
      }
    };
    const until = async (doing: string, told: Promise<unknown>) => {
      let isDone = false;
      void told.then(() => {
        isDone = true;
      });
      await watch(doing, () => isDone);
    };

    const told = [frames];
    for (const { id } of fought.filter(({ fell }) => fell)) {
      await until(`somebody goes to ${id}`, view.awaitFate(id));
      await until(`${id} is found`, view.showFate(id, fates.get(id)!).over);
      told.push(frames);
    }
    view.goBack();
    const last = frames + GOING_BACK;
    await watch("everybody goes back to their places", () => frames >= last);
    const pauses = told.slice(1).map((frame, index) => ((frame - told[index]!) * TIMES) / LOOKS_A_SECOND);
    view.dispose();
    expect(overlaps.all).toEqual([]);
    expect(slides.all).toEqual([]);
    expect(slides.metres).toBeGreaterThanOrEqual(GO_FAR.fell * fought.filter(({ fell }) => fell).length);
    expect(marching.all).toEqual([]);
    expect(Math.max(...pauses)).toBeLessThan(LONGEST_PAUSE);
  });

  it.each([[FIRST, 14, 3], [SECOND, 9, 0], [SECOND, 16, 0]])("as a team is picked: %s, %i with %i hurt", async (warbandId, many, hurtOnes) => {
    stage = new NullStage(1366, 633);
    const shown = vi.spyOn(CampBand.prototype, "show");
    const { recruits } = PLAYED_WARBANDS.find(({ id }) => id === warbandId)!;
    const fit = many - hurtOnes;
    const picked = new Set<number>();
    const band = () => Array.from({ length: many }, (_, index) => {
      const recruit = recruits[index % recruits.length]!;
      const about = { recruitId: recruit.id, checked: picked.has(index), figure: { ...figureOf(`F ${index}`, { name: "Anybody", hireable: true }), leader: index === 0 } };
      return index < fit ? choice(`${index} ${recruit.id}`, about) : hurt(`${index} ${recruit.id}`, about);
    });
    const [room, sheet] = [placeAt(() => new DOMRect(24, 84, 1318, 469)), placeAt(() => new DOMRect(18, 12, 316, 270 + (picked.size % 2) * A_LINE))];
    const view = musterAtGate({ seenIn: pageView, drawOn: babylonCamps({ makeEngine: () => stage.engine, models: { read: readModel }, drawn: pixelArt(3).camp }), still: () => false, pace: neverJumps })({ look: campLooks().lookFor(warbandId), pictures: PICTURES }, { room, sheet, press: () => undefined });
    const page = elementOf(view.piece);
    document.body.replaceChildren(page);
    page.getBoundingClientRect = () => new DOMRect(0, 0, 1366, 633);
    view.show(band());
    while (page.dataset["state"] !== "ready") await stage.draw(1, FRAME);
    const [people] = shown.mock.contexts as readonly CampBand[];
    const things = thingsIn(stage.scene.meshes);
    const cast = () => shown.mock.lastCall![0];
    const inHand = new DrawnBand(sceneOfModels(onTestFinished).library);
    await inHand.load(cast().flatMap(({ figure }) => figure.held));
    const benches = [...things].flatMap(([name, meshes]) => (name.startsWith("bench") ? [{ name, body: solidOf(surfaceOf(meshes)) }] : []));

    const [overlaps, slides, marching] = [new Overlaps(), new Slides(), new Marching(LOOKS_A_SECOND)];
    const ways = new Map<string, GroundPoint[]>(cast().map(({ id }) => [id, []]));
    const showBand = () => {
      view.show(band());
      stage.resized();
    };
    const watch = async (doing: string, frames: number) => {
      for (let frame = 1; frame <= frames; frame += 1) {
        await stage.draw(1, FRAME);
        slides.look(`${doing}, frame ${frame}`, people!, cast());
        marching.look(people!, cast());
        for (const { id, x, z } of cast()) ways.get(id)!.push({ x, z });
        if (frame % LOOKS_EVERY > 0) continue;
        const drawn = inHand.now(people!).map((one, index) => present(cast()[index]!.id, one));
        // Whoever is hurt sits on a bench.
        overlaps.look(`${doing}, frame ${frame}`, drawn.slice(0, fit), benches);
        overlaps.look(`${doing}, frame ${frame}`, drawn);
      }
    };
    // Whoever stands in front is in the light.
    const inFront = () => cast().filter(({ lit = 0 }) => lit > LIT).length;
    const watchUntil = async (doing: string, many: number) => {
      while (inFront() !== many || cast().some(({ flows }) => flows)) await watch(doing, PICKS_EVERY);
    };
    for (const who of Array.from({ length: fit }, (_, index) => (index * 7 + 3) % fit)) {
      picked.add(who);
      showBand();
      await watch(`${who} is picked`, PICKS_EVERY);
    }
    await watchUntil("all go", fit);
    const strays = [...ways].filter(([, way]) => way.some((at) => offLine(at, way[0]!, way.at(-1)!) > ASTRAY)).map(([id]) => id);
    for (const who of [...picked]) {
      picked.delete(who);
      showBand();
      await watch(`${who} stays after all`, PICKS_EVERY);
    }
    await watchUntil("all go back", 0);
    // Not all of them, so that whoever goes has to find a way between those who stay.
    for (let who = 0; who < fit; who += 1) if (who % 4 !== 3) picked.add(who);
    showBand();
    await watchUntil("a team steps forward", picked.size);
    let isSeen = false;
    void view.setOut().then(() => {
      isSeen = true;
    });
    while (!isSeen) await watch("they set out", PICKS_EVERY);
    await watch("it goes dark", PICKS_EVERY * 2);
    view.dispose();
    expect(overlaps.all).toEqual([]);
    expect(slides.all).toEqual([]);
    expect(slides.metres).toBeGreaterThan(GO_FAR.picked);
    expect(strays).toEqual([]);
    expect(marching.all).toEqual([]);
    if (many >= SURELY_TOGETHER) expect(marching.walkedTogether).not.toEqual([]);
  });
});

/** How far a place is from the line between two others, or from the nearer of them where it lies beyond it, in metres. */
function offLine(at: GroundPoint, from: GroundPoint, to: GroundPoint): number {
  const [x, z] = [to.x - from.x, to.z - from.z];
  const along = Math.min(1, Math.max(0, ((at.x - from.x) * x + (at.z - from.z) * z) / (x * x + z * z || 1)));
  return Math.hypot(at.x - from.x - along * x, at.z - from.z - along * z);
}
