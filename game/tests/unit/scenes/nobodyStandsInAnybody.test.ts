// @vitest-environment jsdom
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { figureOf } from "../../../src/application/presenters/figures";
import type { ClientModel, CustomsModel } from "../../../src/application/view/awaitingModel";
import type { Fate, LootLineModel } from "../../../src/application/view/viewModel";
import { campLooks } from "../../../src/composition/campLooks";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import type { Fought } from "../../../src/presentation/afterBattle/afterBattleView";
import { bandAtGate } from "../../../src/presentation/afterBattle/atGate/bandAtGate";
import { CLIENT, CUSTOMS } from "../../../src/presentation/afterBattle/atGate/figuresSeen";
import { clientTag, customsTag } from "../../../src/presentation/afterBattle/awaitingTag";
import { haulOf } from "../../../src/presentation/afterBattle/haulOf";
import { babylonCamps } from "../../../src/presentation/camp/babylon/babylonCamp";
import { pixelArt } from "../../../src/presentation/camp/babylon/campArt";
import { neverJumps } from "../../../src/presentation/camp/framePace";
import { CampBand } from "../../../src/presentation/camp/people/campBand";
import type { GroundPoint } from "../../../src/presentation/camp/road/ground";
import { musterAtGate } from "../../../src/presentation/muster/musterAtGate";
import { elementOf } from "../../../src/presentation/dom/ui/pageSurface";
import { TagOver } from "../../../src/presentation/ui/parts/tagOver";
import { box, pressable } from "../../../src/presentation/ui/pieces";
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
/** How long everybody is watched once the last of the loot is in the chest, in frames: until all are back in their places. */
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
/** Whoever is picked goes straight ahead: no further than this from the line to their place, nor back from where they stood, in metres. */
const ASTRAY = 0.3;

/** What the band brought, each thing by whoever of them has it, by their place in it; and whoever waits for one of them to bring what they asked for, or word of it. */
const paid = (lootId: string, pieces: number): LootLineModel => ({ lootId, isCoin: pieces > 1, pieces, by: null, inBothArms: false, isPay: true, isTakenHome: false, name: lootId, detail: "", funds: 60, amount: "+60" });
const found = (lootId: string, by: number, pieces = 1): LootLineModel => ({ ...paid(lootId, pieces), isCoin: lootId === "mammons-gold", by: String(by), inBothArms: lootId === "painting" || lootId === "mammons-gold", isPay: false });
const client = (villagerId: string, isServed: boolean, brings: number | null): ClientModel => ({ villagerId, name: villagerId, trade: villagerId, waits: "", verdict: "", isServed, takes: brings === null ? null : { propId: "iron-strongbox", broughtBy: String(brings) } });
const OFFICER: CustomsModel = { villagerId: "customs-devil", name: "", trade: "", waits: "", asks: "Anything to declare?", verdict: "" };
const NOTHING_LOST = [found("painting", 0), found("painting", 2), found("mammons-gold", 5, 40), found("silver-chalice", 7, 2), found("brass-candlestick", 8, 2), found("painting", 9)];
const MANY_HANDS = [found("painting", 0), found("mammons-gold", 2, 90), found("painting", 3), found("painting", 4), found("silver-chalice", 5)];

/** Whoever looks on never waits longer than this, in seconds of the field's own time, until their answer at the desk of Hell's customs is stamped or the next thing is thrown down, paid or sold. */
const LONGEST_PAUSE = 16;
/** What whoever sits there is right at. */
const DESK = "the customs' desk";
/** More bands are made up from these numbers alone: a few more are worth a try after a change to how they bring what they found (`BANDS=1,2,3`, half a minute each). In the first of these the leader once walked right through the brute at the pile. */
const BANDS = (process.env["BANDS"] ?? "17").split(",").map(Number);

type AfterBattle = readonly [warbandId: string, plan: string, name: string, loot: readonly LootLineModel[], waiting: ClientModel | null, customs: CustomsModel | null];

/** A band of three to eight, some of them fallen, who have a thing in both arms or something in their pack, or both, and mostly a client; Hell's customs sit there where the number is odd. */
function byChance(number: number): AfterBattle {
  const random = new SeededRandom(number);
  const below = (most: number) => Math.floor(random.next() * most);
  const plan = Array.from({ length: 3 + below(6) }, (_, index) => (index > 0 && below(4) === 0 ? "DRWS".charAt(below(4)) : ".")).join("");
  const up = plan.split("").flatMap((letter, index) => (letter === "." ? [index] : []));
  const bringer = below(4) === 0 ? null : up[below(up.length)] ?? null;
  const large = up.filter((index) => index !== bringer && below(2) === 0).map((index) => found(below(5) === 0 ? "mammons-gold" : "painting", index));
  const small = up.filter(() => below(2) === 0).map((index) => found("silver-chalice", index, 1 + below(3)));
  return [below(3) === 0 ? SECOND : FIRST, plan, `what chance gave band ${number}`, [paid("mammons-gold", 60), ...large, ...small], bringer === null ? null : client("fence", true, bringer), number % 2 === 1 ? OFFICER : null];
}

/** All of them together go at least so far in each scene, in metres: for each who fought, and as a team is picked. */
const GO_FAR = { fought: 1.5, picked: 20 } as const;

describe("nobody goes through anybody else or through things, slides over the ground, or marches in step with anybody, as they are drawn", () => {
  // A letter for each of the band: "." for one on their feet, or else what becomes of one who fell, or of a devil in their place.
  it.each<AfterBattle>([
    [FIRST, ".D.RW.S...", "a strongbox for the fence, and much besides", [paid("mammons-gold", 60), paid("toe-of-st-servatius", 1), ...NOTHING_LOST], client("fence", true, 7), OFFICER],
    [SECOND, ".D.R..", "what they found alone", MANY_HANDS, null, OFFICER],
    [SECOND, "..W.", "word for the priest, who pays", [paid("mammons-gold", 60)], client("priest", true, null), null],
    [FIRST, "D...", "nothing for the sutler, who doesn't pay", [found("silver-chalice", 2)], client("sutler", false, null), null],
    [FIRST, "..B..", "a devil among them, whom they take for one of theirs", [paid("mammons-gold", 60)], null, null],
    ...BANDS.map(byChance),
  ])("after a battle: %s, %s, with %s", async (warbandId, plan, _, loot, waiting, customs) => {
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
    const named = (index: string | null) => fought[Number(index)]?.id ?? null;
    const brought = {
      loot: loot.map((line) => ({ ...line, by: line.by && named(line.by) })),
      client: waiting && { ...waiting, takes: waiting.takes && { ...waiting.takes, broughtBy: named(waiting.takes.broughtBy) } },
      customs,
      total: { label: "", funds: 0, currency: "gold", ifNothing: "" },
    };
    const haul = haulOf(brought, box({}), { client: brought.client && clientTag(brought.client), customs: brought.customs && customsTag(brought.customs) });
    const view = bandAtGate({ seenIn: pageView, drawOn: babylonCamps({ makeEngine: () => stage.engine, models: { read: readModel }, drawn: pixelArt(3).camp }), still: () => false, pace: neverJumps })({ look, pictures: PICTURES }, fought, haul, { room: nowhere(), sheet: nowhere() });
    const page = elementOf(view.piece);
    document.body.replaceChildren(page);
    while (page.dataset["state"] !== "ready") await stage.draw(1, FRAME);
    view.hurry(TIMES);
    const [band] = shown.mock.contexts as readonly CampBand[];
    const things = thingsIn(stage.scene.meshes);
    const inHand = new DrawnBand(sceneOfModels(onTestFinished).library);
    await inHand.load(shown.mock.lastCall![0].flatMap(({ figure }) => figure.held));
    const standing = [["the chest", "chest"], [DESK, "customs-desk"]].flatMap(([name, thing]) => (things.has(thing!) ? [{ name: name!, body: solidOf(surfaceOf(things.get(thing!)!)) }] : []));
    const fates = new Map(fought.map(({ id }, index) => [id, FATES[plan[index]!]]));

    const [overlaps, slides, marching] = [new Overlaps(), new Slides(), new Marching(LOOKS_A_SECOND)];
    let frames = 0;
    const watch = async (doing: string, done: () => boolean) => {
      while (!done()) {
        await stage.draw(1, FRAME);
        frames += 1;
        const everybody = inHand.now(band!).map((one, index) => ({ one, ...shown.mock.lastCall![0][index]! }));
        const people = everybody.map(({ one, id, putDown }) => present(id, one, !putDown));
        // What lies on the ground lies clear of whoever laid it there, too: only a hand on its way to it or from it may be in it.
        const laid = everybody.flatMap(({ one, id, putDown }) => (putDown ? [{ name: `what ${id} laid down`, body: one.held, isOnItsWay: putDown.share < 1 }] : []));
        const isItsOwn = (one: string, other: string) => laid.some(({ name, isOnItsWay }) => isOnItsWay && name === other && name === `what ${one} laid down`);
        // Whoever brings something puts it in the client's hands.
        const isHandedOver = (one: string, other: string) => [one, other].includes(CLIENT) && [one, other].includes(brought.client?.takes?.broughtBy ?? CLIENT);
        overlaps.look(`${doing}, frame ${frames}`, [...people, ...laid], standing, (one, other) => isItsOwn(one, other) || isHandedOver(one, other) || (one === CUSTOMS && other === DESK));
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

    for (const { id } of fought.filter(({ fell }) => fell)) {
      await until(`somebody goes to ${id}`, view.awaitFate(id));
      await until(`${id} is found`, view.showFate(id, fates.get(id)!).over);
    }
    if (customs) {
      let isStamped = false;
      const seconds = frames;
      await until(
        "nothing is declared",
        view.declare(() => {
          isStamped = true;
        }),
      );
      expect(isStamped).toBe(true);
      expect(((frames - seconds) * TIMES) / LOOKS_A_SECOND).toBeLessThan(LONGEST_PAUSE);
    }
    const happened = [frames];
    const happens = () => {
      happened.push(frames);
    };
    await until("the loot comes in", view.bringLoot({ answered: happens, thrownDown: happens, landed: happens }));
    const pauses = [...happened, frames].slice(1).map((frame, index) => ((frame - happened[index]!) * TIMES) / LOOKS_A_SECOND);
    const last = frames + GOING_BACK;
    await watch("everybody goes back", () => frames >= last);
    view.dispose();
    expect(overlaps.all).toEqual([]);
    expect(slides.all).toEqual([]);
    expect(slides.metres).toBeGreaterThan(GO_FAR.fought * plan.length);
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
    expect(marching.walkedTogether).not.toEqual([]);
  });
});

/** How far a place is from the line between two others, or from the nearer of them where it lies beyond it, in metres. */
function offLine(at: GroundPoint, from: GroundPoint, to: GroundPoint): number {
  const [x, z] = [to.x - from.x, to.z - from.z];
  const along = Math.min(1, Math.max(0, ((at.x - from.x) * x + (at.z - from.z) * z) / (x * x + z * z || 1)));
  return Math.hypot(at.x - from.x - along * x, at.z - from.z - along * z);
}
