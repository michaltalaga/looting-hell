import type { Mesh } from "@babylonjs/core";
import { CreateGround, Scene } from "@babylonjs/core";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { campLooks } from "../../../../src/composition/campLooks";
import { BabylonFigures } from "../../../../src/presentation/battle/babylon/babylonFigures";
import { ModelLibrary } from "../../../../src/presentation/battle/babylon/modelLibrary";
import { RecordingDesk } from "../../../../src/presentation/battle/babylon/moves/recordingDesk";
import { BEARINGS, borneAs } from "../../../../src/presentation/camp/onFoot/bearing";
import { movesOf } from "../../../../src/presentation/camp/onFoot/carrying/moves";
import { FROM_ITS_MIDDLE } from "../../../../src/presentation/camp/onFoot/stretcher";
import { WALKS } from "../../../../src/presentation/camp/onFoot/rooms";
import { roomsOf } from "../../../../src/presentation/camp/people/bandRooms";
import { CampBand } from "../../../../src/presentation/camp/people/campBand";
import type { CastMember } from "../../../../src/presentation/camp/people/cast";
import type { CampFigure } from "../../../../src/presentation/camp/road/campLook";
import { SPADEFUL } from "../../../../src/presentation/camp/road/graveWork";
import type { Pose } from "../../../../src/presentation/camp/road/poses";
import { movesIn, POSES } from "../../../../src/presentation/camp/road/poses";
import type { ClipRows } from "../../../../src/presentation/figures/body";
import type { MovesAsked } from "../../../../src/presentation/figures/moves/recordedMove";
import { Matrix, spotIn, wayIn } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";
import { readModel } from "../../support/publicFiles";
import { sceneOfModels } from "../../support/sceneOfModels";
import { settle } from "./campFixtures";

const LOOK = campLooks().lookFor("mad-megs-mob");
const RIOTER = LOOK.figureOf({ recruitId: "rioter" })!;
const STRETCHER = LOOK.models.stretcher;
/** The soft shadow under somebody standing, in metres. */
const SPOT = 1;
/** As the fallen lie before they get up. */
const LYING: Pose = { clip: "get-up", holds: true, raised: 0, at: 0 };
const AT = { x: 3, z: 5, height: 2 };

let scene: Scene;
let library: ModelLibrary;
let spot: Mesh;
let figures: BabylonFigures;
let band: CampBand;

beforeEach(() => {
  ({ scene, library } = sceneOfModels(onTestFinished));
  spot = CreateGround("spot", { width: SPOT, height: SPOT }, scene);
  figures = new BabylonFigures(scene, library, { footSpot: spot });
  band = new CampBand(figures);
});

/** The shadows under a fighter in this pose. */
async function shadowsUnder(pose: Pose): Promise<Matrix[]> {
  band.show([{ id: "a", figure: RIOTER, pose, turn: 0, ...AT }]);
  while (band.loading) {
    await settle();
    band.update(0);
  }
  band.update(0);
  return spot.thinInstanceCount > 0 ? spot.thinInstanceGetWorldMatrices().map(Matrix.of) : [];
}

/** How far a shadow reaches either way over the ground, in metres. */
const reaches = (shadow: Matrix) => [new Vector3(SPOT, 0, 0), new Vector3(0, 0, SPOT)].map((way) => wayIn(way, shadow).length());

/** The rows of their bodies' animation that these fighters show, once they are ready and this many seconds have passed. */
async function rowsOf(poses: Readonly<Record<string, Pose>>, seconds = 0, flows = false): Promise<{ readonly rows: readonly number[]; readonly clips: ReadonlyMap<string, ClipRows> }> {
  band.show(Object.entries(poses).map(([id, pose]) => ({ id, figure: RIOTER, pose, turn: 0, flows, ...AT })));
  while (band.loading) {
    await settle();
    band.update(0);
  }
  band.update(seconds);
  return { rows: band.poses.map(({ row }) => row), clips: band.poses[0]!.body.clips };
}

describe("the band's fighters", () => {
  it("are made ready sooner while nothing is seen before they are", async () => {
    const moves = new RecordingDesk(readModel);
    /** In how many frames all of it is ready, each step of the work taking as long. */
    const framesUntilReady = async (isAwaited: boolean) => {
      const asked: Promise<unknown>[] = [];
      const source = {
        recorded: (each: MovesAsked) => {
          const recorded = moves.record(each);
          asked.push(recorded);
          return recorded;
        },
        ahead: () => {},
      };
      const waiting = new CampBand(new BabylonFigures(scene, library, { footSpot: spot, moves: source }));
      for (const clip of ["walk", "tend", "unpack", "exult", "talk", "get-up"]) waiting.makeReady(RIOTER, { clip, holds: true, raised: 0 });
      await Promise.all(asked);
      await settle();
      let now = performance.now();
      const clock = vi.spyOn(performance, "now").mockImplementation(() => (now += 5));
      let frames = 0;
      for (; waiting.loading; frames += 1) {
        waiting.update(0, isAwaited);
        await settle();
      }
      clock.mockRestore();
      return frames;
    };
    expect(await framesUntilReady(true)).toBeLessThan((await framesUntilReady(false)) / 2);
    moves.dispose();
  });

  it("have the moves of somebody at leisure made ready only after all that was asked for later", async () => {
    const [atLeisure, later] = [["walk", "tend"], ["unpack", "exult"]];
    band.hasReady(RIOTER, atLeisure, false);
    band.hasReady(RIOTER, later, false);
    await settle();
    while (!band.hasReady(RIOTER, later, false)) {
      expect(atLeisure.some((clip) => band.hasReady(RIOTER, [clip], false))).toBe(false);
      band.letWait(RIOTER, atLeisure);
      band.update(0);
      await settle();
    }
  });

  it("stand about each in their own time, doing more than breathing", async () => {
    const seen = new Set<string>();
    for (const seconds of [0, 1, 7, 30]) {
      const { rows, clips } = await rowsOf({ "mob-f1": POSES.stand, "mob-f2": POSES.stand, "mob-f3": POSES.stand }, seconds);
      expect(new Set(rows).size, `after ${seconds} s more`).toBe(3);
      for (const row of rows) seen.add([...clips].find(([, { start, end }]) => row >= start && row <= end)![0]);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("are held still at the very end of what they do as at its start", async () => {
    const { rows: [atStart, atEnd], clips } = await rowsOf({ a: { ...LYING, at: 0 }, b: { ...LYING, at: 1 } }, 5);
    const { start, end } = clips.get(LYING.clip)!;
    expect([atStart, atEnd]).toEqual([start, end]);
  });
});

describe("a band held still, to have its picture taken", () => {
  it("is held as any other is at the start of a pose, with no more of its moves made ready", async () => {
    const held = { a: { ...POSES.stand, at: 0 } };
    const { rows: [row], clips } = await rowsOf(held);
    const [moving, body] = [clips.get(POSES.stand.clip)!, band.poses[0]!.body];
    expect(row).toBe(moving.start);
    band = new CampBand(figures, null, true);
    const { rows: [stillRow], clips: stillClips } = await rowsOf(held);
    const still = stillClips.get(POSES.stand.clip)!;
    expect(stillRow).toBe(still.start);
    expect(still.end - still.start).toBeLessThan(moving.end - moving.start);
    expect(band.poses[0]!.body.rows.read(still.start)).toEqual(body.rows.read(moving.start));
  });
});

describe("a band whose moves flow into each other", () => {
  const BAND = ["mob-f1", "mob-f2", "mob-f3"];
  const all = (pose: Pose) => Object.fromEntries(BAND.map((id) => [id, pose]));
  /** How far apart they hold their heads, all standing on one spot, in metres. */
  const apart = () => {
    const heads = BAND.map((id) => band.jointOf(id, "head")!);
    return Math.max(...heads.map((head) => Vector3.Distance(head, heads[0]!)));
  };

  it("begins to stand as every move of standing does, and only those there from the start are at a moment of their own", async () => {
    await rowsOf(all(POSES.stand), 1, true);
    expect(apart()).toBeGreaterThan(0.02);
    await rowsOf(all(LYING), 1, true);
    await rowsOf(all(POSES.stand), 0, true);
    expect(apart()).toBeLessThan(0.001);
    band.update(0.5);
    expect(apart()).toBeLessThan(0.01);
  });

  it("leaves out nobody's steps, however many walk at once", async () => {
    const crowd = Array.from({ length: 60 }, (_, index) => `mob-f${index}`);
    const walks: Pose = { ...POSES.stand, over: [{ clip: "walk", at: 0.25, share: 1 }] };
    const feet = (id: string) => ["ball_l", "ball_r"].map((foot) => band.jointOf(id, foot)!);
    await rowsOf(Object.fromEntries(crowd.map((id) => [id, walks])), 1, true);
    const [first] = crowd.map(feet);
    expect(Math.abs(first![0]!.z - first![1]!.z)).toBeGreaterThan(0.15);
    for (const id of crowd) for (const [index, foot] of feet(id).entries()) expect(Vector3.Distance(foot, first![index]!), id).toBeLessThan(0.05);
  });

  describe("as they walk", () => {
    const HANDS = ["socket_hand_l", "socket_hand_r"] as const;
    const at = (round: number): Pose => ({ ...POSES.stand, over: [{ clip: "walk", at: round, share: 1 }] });
    /** Where each hand of somebody is at some moments of their walk. */
    const handsAt = async (id: string, figure: CampFigure, rounds: readonly number[]) => {
      const seen: Vector3[][] = [];
      for (const round of rounds) {
        band.show([{ id, figure, pose: at(round), turn: 0, flows: true, ...AT }]);
        while (band.loading) {
          await settle();
          band.update(0);
        }
        band.update(1);
        const { body, row } = band.poses[0]!;
        seen.push(HANDS.map((hand) => Matrix.FromArray(body.sockets.get(hand)!, row * 16).getTranslation()));
      }
      return seen;
    };
    const MOMENTS = [0, 0.25, 0.5, 0.75];

    it("swings each arm as far as is their own way, though all have the same walk", async () => {
      const swings = [];
      for (const id of BAND) {
        const seen = await handsAt(id, RIOTER, MOMENTS);
        swings.push(...HANDS.map((_, hand) => Math.max(...seen.map((hands) => hands[hand]!.z)) - Math.min(...seen.map((hands) => hands[hand]!.z))));
      }
      const [least, ...others] = swings.toSorted((one, other) => one - other);
      expect(least).toBeGreaterThan(0.05);
      expect(others.at(-1)! / least!).toBeGreaterThan(1.3);
      expect(new Set(swings.map((swing) => swing.toFixed(2))).size).toBeGreaterThan(BAND.length);
    });

    it("leaves both hands on what they hold between them", async () => {
      const halberdier = campLooks().lookFor("landsknechts").figureOf({ recruitId: "halberdier" })!;
      for (const id of BAND) {
        const apart = (await handsAt(id, halberdier, MOMENTS)).map(([left, right]) => Vector3.Distance(left!, right!));
        expect(Math.max(...apart) - Math.min(...apart), id).toBeLessThan(0.08);
      }
    });
  });
});

describe("somebody carried by two of the band", () => {
  const BEARERS = { front: "f", rear: "r" };
  const place = (z: number) => ({ x: AT.x, z, turn: 180, height: AT.height });
  const bears = (id: "front" | "rear", z: number) => ({ id: BEARERS[id], figure: RIOTER, pose: { clip: movesOf(id).standing, holds: false, raised: 0 }, ...place(z) });
  const LIMP: Pose = { clip: "go-limp", at: 1, holds: false, raised: 0.8 };
  const LITTER = { ...BEARERS, carries: "c", held: 1, at: { x: AT.x, z: AT.z, turn: 180 }, sunk: 0, roped: 0, model: STRETCHER, rope: LOOK.models.rope, height: AT.height };
  const showCarried = async (litter: Partial<typeof LITTER>) => {
    // Whoever is carried comes first here, though they are drawn last.
    band.show([{ id: "c", figure: RIOTER, pose: LIMP, ...place(AT.z), turn: 0 }, bears("front", AT.z + FROM_ITS_MIDDLE.front), bears("rear", AT.z - FROM_ITS_MIDDLE.rear)], [{ ...LITTER, ...litter }]);
    while (band.loading) {
      await settle();
      band.update(0);
    }
    band.update(0);
  };
  const bearersHands = () => Object.values(BEARERS).flatMap((id) => ["socket_hand_r", "socket_hand_l"].map((bone) => band.jointOf(id, bone)!));

  it("lies on the stretcher that hangs in the bearers' hands", async () => {
    await showCarried({});
    const heights = bearersHands().map(({ y }) => y);
    const [head, hips] = [band.jointOf("c", "head")!, band.jointOf("c", "pelvis")!];
    for (const { x, y, z } of [head, hips]) {
      expect(y).toBeGreaterThan(Math.min(...heights) - 0.05);
      expect(y).toBeLessThan(Math.max(...heights) + 0.35);
      expect(Math.abs(x - AT.x)).toBeLessThan(0.3);
      expect(Math.abs(z - AT.z)).toBeLessThan(1);
    }
    // Head first.
    expect(head.z).toBeGreaterThan(hips.z);
  });

  it("goes down with it into a grave", async () => {
    await showCarried({ held: 0 });
    const down = band.jointOf("c", "head")!.y;
    expect(down).toBeLessThan(AT.height + 0.6);
    await showCarried({ held: 0, sunk: 0.95 });
    expect(down - band.jointOf("c", "head")!.y).toBeCloseTo(0.95, 2);
  });

  it("goes down by ropes from the bearers' hands", async () => {
    const ropes = () => figures.meshes.find(({ name }) => name === "held rope")?.thinInstanceCount;
    await showCarried({ held: 0, sunk: 0.5, roped: 1 });
    expect(ropes()).toBe(4);
    await showCarried({ held: 0, sunk: 0.95, roped: 0 });
    expect(ropes()).toBe(0);
  });
});

describe("whoever works at a grave with a spade", () => {
  const DIGGER = LOOK.figureOf({ villagerId: "undertaker" })!;
  /** Where the blade is, off the ground between their feet, so far through a spadeful: ahead of them, to their left and up. */
  const bladeAt = async (clip: "dig" | "shovel", at: number) => {
    band.show([{ id: "d", figure: DIGGER, pose: { ...POSES[clip], at }, turn: 0, ...AT }]);
    while (band.loading) {
      await settle();
      band.update(0);
    }
    band.update(0);
    const { x, y, z } = band.endOfHeld("d")!;
    // They face the viewer.
    return { ahead: AT.z - z, left: x - AT.x, up: y - AT.height };
  };

  it.each(["dig", "shovel"] as const)("takes as long over a spadeful as the earth does (%s)", async (clip) => {
    await bladeAt(clip, 0);
    const { rows } = band.moveOf(DIGGER, clip)!;
    expect((rows.end - rows.start) / rows.rate).toBeCloseTo(SPADEFUL, 1);
  });

  it("digs the earth out of the hole ahead of them and throws it on the heap to their left", async () => {
    // The hole is ahead; its lumps are on the spade from when it has gone in until it is thrown.
    const [inEarth, carried, thrown] = [await bladeAt("dig", 0.26), await bladeAt("dig", 0.45), await bladeAt("dig", 0.64)];
    expect(inEarth.up).toBeLessThan(0.05);
    expect(Math.abs(inEarth.left)).toBeLessThan(0.3);
    expect(carried.up).toBeGreaterThan(0.3);
    expect(thrown.left).toBeGreaterThan(0.5);
    for (const { ahead } of [inEarth, carried, thrown]) expect(ahead).toBeGreaterThan(0.5);
  });

  it("shovels it back from there", async () => {
    const [inEarth, thrown] = [await bladeAt("shovel", 0.26), await bladeAt("shovel", 0.64)];
    expect(inEarth.left).toBeGreaterThan(0.5);
    expect(thrown.left).toBeLessThan(0.1);
    expect(thrown.up).toBeGreaterThan(inEarth.up + 0.3);
  });

  it("has what they say right over their head, where it stays while they bend and straighten up", async () => {
    const heads: number[] = [];
    const crowns: Vector3[] = [];
    for (const at of [0, 0.26, 0.64]) {
      await bladeAt("dig", at);
      heads.push(band.jointOf("d", "head")!.y);
      crowns.push(band.crownOf("d")!);
    }
    expect(Math.max(...heads) - Math.min(...heads)).toBeGreaterThan(0.05);
    for (const crown of crowns) expect(Vector3.Distance(crown, crowns[0]!)).toBeCloseTo(0);
    expect(crowns[0]!.y - heads[0]!).toBeGreaterThan(0.2);
    expect(crowns[0]!.y - heads[0]!).toBeLessThan(0.5);
    expect(band.crownOf("nobody")).toBeNull();
  });

  it("has a spade whose blade can be told from its handle, and one with empty hands has nothing", async () => {
    await bladeAt("shovel", 0.26);
    const hand = band.jointOf("d", "socket_hand_r")!;
    expect(Vector3.Distance(band.endOfHeld("d")!, hand)).toBeGreaterThan(0.75);
    expect(band.endOfHeld("nobody")).toBeNull();
  });
});

describe("whoever marks a grave", () => {
  const DIGGER = LOOK.figureOf({ villagerId: "undertaker" })!;
  const HEAD = { x: AT.x + 1, z: AT.z - 0.5, turn: 180, height: AT.height };
  /** What the thing in the spade's model is called. */
  const SPADE = "plain";
  const BEARS = { ...BEARINGS.stone.gait.stands, at: 0 };

  /** Between which heights and how far from a place all is that is drawn of a model, with whoever has to do with it held so. */
  const drawnOf = async (model: string, member: Partial<CastMember>, from = AT) => {
    const drawn = new BabylonFigures(scene, library);
    const marking = new CampBand(drawn, borneAs(LOOK));
    marking.show([{ id: "d", figure: DIGGER, pose: POSES.stand, turn: 0, ...AT, ...member }]);
    while (marking.loading) {
      await settle();
      marking.update(0);
    }
    marking.update(0);
    const corners = drawn.meshes.filter(({ name, thinInstanceCount }) => name.startsWith(`held ${model}`) && thinInstanceCount > 0).flatMap((mesh) => {
      const place = mesh.thinInstanceGetWorldMatrices()[0]!.multiply(mesh.getWorldMatrix());
      const all = mesh.getVerticesData("position")!;
      return Array.from({ length: all.length / 3 }, (_, corner) => spotIn(Vector3.FromArray(all, corner * 3), place));
    });
    const span = (axis: "x" | "y" | "z") => [Math.min(...corners.map((corner) => corner[axis])), Math.max(...corners.map((corner) => corner[axis]))] as const;
    const [[left, right], [low, high], [near, far]] = [span("x"), span("y"), span("z")];
    return { low: low - from.height, high: high - from.height, off: Math.hypot((left + right) / 2 - from.x, (near + far) / 2 - from.z), left, near, corners: corners.length };
  };

  it("bears a gravestone off the ground, close to their body, with nothing else in their hands", async () => {
    const { stands, walk } = BEARINGS.stone.gait;
    for (const at of [0, 0.25, 0.5, 0.75]) {
      for (const clip of [stands.clip, walk]) {
        const stone = await drawnOf("marker-stone", { pose: { ...stands, clip, at } });
        expect(stone.low, `${clip} at ${at}`).toBeGreaterThan(0.03);
        expect(stone.off, `${clip} at ${at}`).toBeLessThan(0.6);
      }
    }
    expect((await drawnOf(SPADE, { pose: BEARS })).corners).toBe(0);
    expect((await drawnOf("marker-stone", {})).corners).toBe(0);
  });

  it("sets it down upright right where it is to stand", async () => {
    const stone = await drawnOf("marker-stone", { pose: BEARS, setUp: { ...HEAD, share: 1 } }, HEAD);
    expect(stone.off).toBeLessThan(0.15);
    expect(stone.low).toBeLessThan(0);
    expect(stone.high).toBeGreaterThan(0.6);
  });

  it("leaves the spade standing as they let go of it, wherever they go", async () => {
    const LET_GO = { clip: "leave-spade", at: 0.6 };
    const { off: _in, ...letGo } = await drawnOf(SPADE, { pose: { ...POSES.stand, ...LET_GO } });
    const { off: _left, ...left } = await drawnOf(SPADE, { x: AT.x - 6, z: AT.z + 4, turn: 70, pose: { ...POSES.stand, holds: false }, left: { x: AT.x, z: AT.z, turn: 0, height: AT.height, ...LET_GO } });
    expect(letGo.corners).toBeGreaterThan(0);
    for (const [what, much] of Object.entries(letGo)) expect(left[what as keyof typeof left], what).toBeCloseTo(much, 1);
  });

  it("takes the room of what they bear only while they bear it", async () => {
    band = new CampBand(figures, borneAs(LOOK));
    const measured = async (pose: Pose) => {
      let room = band.roomIn(DIGGER, [pose]);
      while (room === "waiting") {
        await settle();
        band.update(0);
        room = band.roomIn(DIGGER, [pose]);
      }
      return Math.max(...room!.map(({ from, to, reach }) => Math.max(...[from, to].map(({ x, z }) => Math.hypot(x, z))) + reach));
    };
    const { bears: _, ...without } = BEARS;
    expect(await measured(BEARS)).toBeGreaterThan((await measured(without)) + 0.05);
  });
});

describe("the shadow under a fighter of the band", () => {
  it("lies on the ground round the feet of one who stands", async () => {
    const [shadow] = await shadowsUnder(POSES.stand);
    const at = shadow!.getTranslation();
    expect(at.y).toBeGreaterThan(AT.height);
    expect(at.y).toBeLessThan(AT.height + 0.1);
    expect(Math.hypot(at.x - AT.x, at.z - AT.z)).toBeLessThan(0.3);
    expect(Math.max(...reaches(shadow!))).toBeLessThan(1.8);
  });

  it("is drawn out along one who lies", async () => {
    const [shadow] = await shadowsUnder(LYING);
    const [across, along] = reaches(shadow!);
    expect(along).toBeGreaterThan(1.8);
    expect(along).toBeGreaterThan(1.3 * across!);
  });

  it("is left out under one in a bed, which has its own", async () => {
    expect(await shadowsUnder(POSES.lie)).toHaveLength(0);
  });
});

describe("the line through a fighter of the band", () => {
  const lineOf = async (pose: Pose, turn = 0) => {
    band.show([{ id: "a", figure: RIOTER, pose, turn, ...AT }]);
    while (band.loading) {
      await settle();
      band.update(0);
    }
    band.update(0);
    return band.lineOf("a")!;
  };

  it("goes from end to end of one who lies, low over the ground, whichever way they are turned", async () => {
    for (const turn of [0, 90]) {
      const [one, other] = await lineOf(LYING, turn);
      const along = other.subtract(one);
      expect(Math.hypot(along.x, along.z), `turned by ${turn}`).toBeGreaterThan(1);
      const middle = Vector3.Center(one, other);
      expect(middle.y - AT.height).toBeLessThan(0.5);
      expect(Math.hypot(middle.x - AT.x, middle.z - AT.z)).toBeLessThan(1);
    }
  });

  it("goes up through one who stands", async () => {
    const [one, other] = await lineOf(POSES.stand);
    expect(Math.abs(other.y - one.y)).toBeGreaterThan(1);
  });

  it("is none through somebody who isn't there", async () => {
    await lineOf(POSES.stand);
    expect(band.lineOf("nobody")).toBeNull();
  });
});

describe("the room one of the band takes", () => {
  it("is anybody's, and not known, until all that is seen of them is there: their moves, those laid over them, and what they hold", async () => {
    const [rooms, walks] = [roomsOf(band, () => RIOTER), WALKS];
    await shadowsUnder({ ...POSES.stand, holds: false });
    expect(band.moveOf(RIOTER, "idle")).not.toBeNull();
    const before = rooms("a", walks);
    expect(rooms.knows("a", walks)).toBe(false);
    while (!band.hasReady(RIOTER, walks.flatMap(movesIn)) || band.loading) {
      await settle();
      band.update(0);
    }
    const measured = rooms("a", walks);
    expect(rooms.knows("a", walks)).toBe(true);
    expect(measured).not.toEqual(before);
    expect(measured).toEqual(roomsOf(band, () => RIOTER)("a", walks));
  });

  it("is anybody's for good where there is nobody to measure", () => {
    const rooms = roomsOf(band, () => null);
    expect(rooms("a", WALKS).length).toBeGreaterThan(0);
    expect(rooms.knows("a", WALKS)).toBe(true);
  });
});
