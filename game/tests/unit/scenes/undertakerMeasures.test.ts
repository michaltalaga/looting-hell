// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import type { HeldThing } from "../../../src/presentation/camp/people/campPose";
import { MEASURES_THE_LIVING, UNDERTAKER } from "../../../src/presentation/muster/measuring/undertaker";
import { NullStage } from "../presentation/camp/nullStage";
import { FRAME, musterScene } from "../support/musterScene";
import { Overlaps, present } from "../support/overlaps";
import { Slides } from "../support/slides";
import { playedWarband } from "../support/warbands";

/** Only those this near to him are looked at, in metres, every so many frames. */
const NEAR = 2;
const LOOKS_EVERY = 2;
/** The ledger over somebody's head: what of it is this near to their middle is over it, and it touches them once it is so near to their crown, in metres, as that rises and falls with each breath. */
const OVERHEAD = { near: 0.15, touches: 0.05 } as const;
/** Frames enough for him to walk up to one of those who go, measure them and write them down. */
const ONE_MEASURED = 145;
/** So many frames after he has begun to measure somebody, he holds his ledger over their head. */
const HOLDS_IT_THERE = 12;

const isLedger = ({ part }: HeldThing) => part.model.includes("ledger");

/** What is on his page: who is written down, and who is struck out again. */
const page = () => [...document.querySelectorAll(".undertaker-page li")].map((line) => (line.classList.contains("crossed-out") ? `not ${line.textContent}` : line.textContent));

/** A band that a team is picked from, watched as it is drawn: who and what is in whom, whose feet slide, and how near his ledger came to each crown it was over. */
async function watched(many: number, hurtOnes: number, drolleries: readonly string[]) {
  const [overlaps, slides, touched] = [new Overlaps(), new Slides(), new Map<string, number>()];
  const stage = new NullStage(1366, 633);
  const scene = await musterScene(stage, { warbandId: playedWarband(0).id, many, hurtOnes, drolleries });
  const { view, picked, showBand, people, cast, inHand, benches } = scene;
  const him = () => cast().find(({ id }) => id === UNDERTAKER);
  let frames = 0;

  /** How far over somebody's crown his ledger is; null while it is elsewhere. */
  const gapOver = (other: (typeof people.poses)[number], his: typeof other): number | null => {
    const ledger = his.held.find(isLedger);
    const { x, z } = other.placement.getTranslation();
    const over = ledger ? inHand.pointsOf(ledger).filter((point) => Math.hypot(point.x - x, point.z - z) < OVERHEAD.near) : [];
    if (over.length === 0) return null;
    return Math.min(...over.map(({ y }) => y)) - people.topOf(other.id)!;
  };

  const look = (doing: string) => {
    const he = him();
    if (!he) return;
    slides.look(`${doing}, frame ${frames}`, people, cast());
    const near = people.poses.filter((_, index) => Math.hypot(cast()[index]!.x - he.x, cast()[index]!.z - he.z) < NEAR);
    const his = near.find(({ id }) => id === UNDERTAKER)!;
    let isOverHead = false;
    for (const other of near) {
      const gap = other === his ? null : gapOver(other, his);
      if (gap !== null) touched.set(other.id, Math.min(gap, touched.get(other.id) ?? Infinity));
      isOverHead ||= gap !== null;
    }
    if (frames % LOOKS_EVERY > 0) return;
    // It lies on the head it is over, so of what he holds the stick alone is to touch nobody then.
    const looked = near.map((one) => (one === his && isOverHead ? { ...one, held: one.held.filter((thing) => !isLedger(thing)) } : one));
    const drawn = inHand.now({ poses: looked }).map((one, index) => present(near[index]!.id, one));
    overlaps.look(`${doing}, frame ${frames}`, drawn, benches, (one, other) => one !== UNDERTAKER && other !== UNDERTAKER);
  };

  const pass = async (doing: string, count: number) => {
    for (let frame = 0; frame < count; frame += 1) {
      await stage.draw(1, FRAME);
      frames += 1;
      look(doing);
    }
  };

  return {
    ...scene,
    him,
    pass,
    pick: (...who: readonly number[]) => {
      picked.clear();
      for (const one of who) picked.add(one);
      showBand();
    },
    /** Has them set out, and says how many frames that took. */
    setOut: async () => {
      const since = frames;
      let isGone = false;
      void view.setOut().then(() => {
        isGone = true;
      });
      while (!isGone) await pass("they set out", 1);
      return frames - since;
    },
    /** Puts the scene away, and expects nobody to have been in anybody or to have slid, nor his ledger in a head. Says how many it touched. */
    isOver: async () => {
      view.dispose();
      await stage.leave();
      vi.restoreAllMocks();
      expect(overlaps.all).toEqual([]);
      expect(slides.all).toEqual([]);
      expect(Math.min(...touched.values())).toBeGreaterThan(-OVERHEAD.touches);
      return [...touched.values()].filter((gap) => gap < OVERHEAD.touches).length;
    },
  };
}

describe("The Undertaker among those a team is picked from", () => {
  it.each([["as he measures somebody", 3, 0], ["once he has them all", 9, 2]])("measures whoever goes, writes them down, crosses them out, is in nobody, and holds nobody up who sets out %s: %i, %i of them hurt", async (when, many, hurtOnes) => {
    const setsOutMeanwhile = when === "as he measures somebody";

    const played = async (drolleries: readonly string[]) => {
      const scene = await watched(many, hurtOnes, drolleries);
      const { him, pass, pick } = scene;
      await pass("nobody goes", 10);
      pick(2);
      await pass("the first is picked", 10);
      pick(2, 0);
      await pass("two go", 2 * ONE_MEASURED);
      const [written, heard] = [page(), [...scene.heard]];
      pick(0);
      await pass("one stays after all", 50);
      const crossedOut = page();
      pick(0, 1);
      await pass("another goes instead", setsOutMeanwhile ? 1 : ONE_MEASURED);
      if (setsOutMeanwhile) {
        while (him() && !him()!.pose.over?.some(({ clip }) => clip === "measure")) await pass("another goes instead", 1);
        await pass("he measures them", him() ? HOLDS_IT_THERE : ONE_MEASURED / 2);
      }
      const took = await scene.setOut();
      return { took, written, crossedOut, heard, touched: await scene.isOver() };
    };

    const without = await played([]);
    const { took, written, crossedOut, heard, touched } = await played([MEASURES_THE_LIVING]);
    expect(written.toSorted()).toEqual(["Name 0", "Name 2"]);
    expect(crossedOut.toSorted()).toEqual(["Name 0", "not Name 2"]);
    expect(heard.filter((moment, index) => moment !== heard[index - 1])).toEqual(["comes", "stick", "quill", "stick", "quill"]);
    // Whoever he had only begun with goes off unmeasured.
    expect(touched).toBe(setsOutMeanwhile ? 2 : 3);
    expect(took).toBeLessThanOrEqual(without.took + 1);
  });

  it("finds room behind every fighter type to lay his ledger on their head", async () => {
    const many = playedWarband(0).recruits.length;
    const scene = await watched(many, 0, [MEASURES_THE_LIVING]);
    scene.pick(...Array.from({ length: many }, (_, index) => index));
    for (let waited = 0; page().length < many && waited < many; waited += 1) await scene.pass("all go", ONE_MEASURED);
    expect(page()).toHaveLength(many);
    expect(await scene.isOver()).toBe(many);
  });
});
