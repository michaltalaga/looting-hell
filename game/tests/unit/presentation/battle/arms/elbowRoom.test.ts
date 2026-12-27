import { Quaternion, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { elbowRoomOf } from "../../../../../src/presentation/battle/babylon/arms/elbowRoom";
import { ON_THEIR_FEET } from "../../../../../src/presentation/battle/babylon/lyingDown";
import { MadeBody } from "../../../support/madeBody";

/** How high a body stands, how thick its arms are, and how far out they hang, in metres. */
const TALL = 1.7;
const ARM = { thick: 0.08, out: 0.24 };
/** Where the joints of an arm are along it, from the shoulder down. */
const HEIGHTS = { upperarm: 1.45, lowerarm: 1.2, hand: 0.95, socket_hand: 0.87 };
/** How wide a slim body is all the way down, and a stout one at its foot. */
const SLIM = 0.24;
const STOUT = 0.8;
/** How near a hand must come to lying on the body: it is measured by points some way apart. */
const NEARLY = 0.03;

let body: MadeBody;

/** A body this wide at its foot, with both its arms hanging, which its moves are made for when it is slim. */
function build(bottom: number): void {
  body.joint("pelvis", new Vector3(0, 1, 0), null);
  body.flesh("pelvis", { from: TALL, to: 0.3, top: SLIM, bottom });
  for (const [side, x] of [["r", ARM.out], ["l", -ARM.out]] as const) {
    const names = Object.keys(HEIGHTS) as (keyof typeof HEIGHTS)[];
    for (const [place, name] of names.entries()) {
      body.joint(`${name}_${side}`, new Vector3(x, HEIGHTS[name], 0), place === 0 ? "pelvis" : `${names[place - 1]}_${side}`);
      if (name === "socket_hand") continue;
      body.flesh(`${name}_${side}`, { from: HEIGHTS[name], to: HEIGHTS[names[place + 1]!], x, top: ARM.thick });
    }
  }
}

const placeOf = (name: string) => body.placeOf(name);
/** Turns an arm at its shoulder, as a move does: forward, and in across the body. */
function turn(side: "r" | "l", forward: number, across = 0): void {
  body.nodes.get(`upperarm_${side}`)!.rotationQuaternion = Quaternion.RotationYawPitchRoll(0, -forward, side === "r" ? -across : across);
  for (const name of ["lowerarm", "hand"]) body.nodes.get(`${name}_${side}`)!.rotationQuaternion = Quaternion.Identity();
  body.place();
}
/** How far from the middle of a stout body its side is at this height. */
const sideAt = (height: number) => (SLIM + ((STOUT - SLIM) * (TALL - height)) / (TALL - 0.3)) / 2;
const outOf = ({ x, z }: Vector3) => Math.hypot(x, z);

beforeEach(() => {
  body = new MadeBody();
});

afterEach(() => body.dispose());

describe("room for a body's arms", () => {
  it("leaves the arms of a slim body where its move has them", () => {
    build(SLIM);
    const before = [...body.nodes.keys()].map(placeOf);
    elbowRoomOf(body.skeleton, body.meshes)(ON_THEIR_FEET);
    expect([...body.nodes.keys()].map(placeOf)).toEqual(before);
  });

  it("moves the arms of a stout one out of its flesh, each as long as it was, the hands turned as they were", () => {
    build(STOUT);
    const long = (from: string, to: string) => Vector3.Distance(placeOf(from), placeOf(to));
    const lengths = () => ["r", "l"].flatMap((side) => [long(`upperarm_${side}`, `lowerarm_${side}`), long(`lowerarm_${side}`, `hand_${side}`)]);
    const [before, shoulder] = [lengths(), placeOf("upperarm_r")];
    turn("r", 0.4);
    const held = Quaternion.FromRotationMatrix(body.nodes.get("hand_r")!.getWorldMatrix().getRotationMatrix());
    expect(outOf(placeOf("hand_l"))).toBeLessThan(sideAt(placeOf("hand_l").y));
    elbowRoomOf(body.skeleton, body.meshes)(ON_THEIR_FEET);
    for (const name of ["hand_l", "socket_hand_l", "hand_r", "socket_hand_r"]) {
      const place = placeOf(name);
      expect(outOf(place)).toBeGreaterThan(sideAt(place.y) + ARM.thick / 2 - NEARLY);
    }
    for (const [index, length] of lengths().entries()) expect(length).toBeCloseTo(before[index]!, 4);
    expect(placeOf("upperarm_r").equalsWithEpsilon(shoulder, 1e-6)).toBe(true);
    const now = Quaternion.FromRotationMatrix(body.nodes.get("hand_r")!.getWorldMatrix().getRotationMatrix());
    expect(Math.abs(Quaternion.Dot(now, held))).toBeCloseTo(1, 4);
  });

  it("moves an arm no further when asked again before its move turned it", () => {
    build(STOUT);
    const makeRoom = elbowRoomOf(body.skeleton, body.meshes);
    makeRoom(ON_THEIR_FEET);
    const once = placeOf("hand_r");
    makeRoom(ON_THEIR_FEET);
    expect(placeOf("hand_r").equalsWithEpsilon(once, 1e-6)).toBe(true);
    turn("r", 1.5);
    const reaching = placeOf("hand_r");
    makeRoom(ON_THEIR_FEET);
    expect(placeOf("hand_r").equalsWithEpsilon(reaching, NEARLY)).toBe(true);
  });

  it("moves both hands alike where they hold one thing", () => {
    build(STOUT);
    turn("r", 0.5, 0.3);
    turn("l", 0.5, 0.3);
    // What the right hand holds runs through the left one.
    const socket = body.nodes.get("socket_hand_r")!;
    const world = Quaternion.FromUnitVectorsToRef(Vector3.Up(), placeOf("socket_hand_l").subtract(placeOf("socket_hand_r")).normalize(), new Quaternion());
    socket.rotationQuaternion = Quaternion.Inverse(body.nodes.get("hand_r")!.absoluteRotationQuaternion).multiply(world);
    socket.computeWorldMatrix(true);
    const between = () => placeOf("socket_hand_l").subtract(placeOf("socket_hand_r"));
    const [apart, where] = [between(), placeOf("hand_r")];
    elbowRoomOf(body.skeleton, body.meshes)(ON_THEIR_FEET);
    expect(Vector3.Distance(placeOf("hand_r"), where)).toBeGreaterThan(NEARLY);
    expect(between().equalsWithEpsilon(apart, 0.01)).toBe(true);
  });

  it("keeps what hangs from one hand's bone in the other hand, where that one holds it", () => {
    build(STOUT);
    const socket = body.nodes.get("socket_hand_r")!;
    const inLeft = () => {
      socket.setAbsolutePosition(placeOf("socket_hand_l"));
      socket.computeWorldMatrix(true);
    };
    inLeft();
    const [where, own] = [placeOf("socket_hand_l"), socket.position.clone()];
    const makeRoom = elbowRoomOf(body.skeleton, body.meshes);
    makeRoom(ON_THEIR_FEET);
    expect(Vector3.Distance(placeOf("socket_hand_l"), where)).toBeGreaterThan(NEARLY);
    expect(placeOf("socket_hand_r").equalsWithEpsilon(placeOf("socket_hand_l"), 1e-3)).toBe(true);
    // A move that places it anew has it where it says; one that leaves it alone finds it where it was.
    makeRoom(ON_THEIR_FEET);
    expect(placeOf("socket_hand_r").equalsWithEpsilon(placeOf("socket_hand_l"), 1e-3)).toBe(true);
    turn("r", 1.5);
    turn("l", 1.5);
    makeRoom(ON_THEIR_FEET);
    expect(socket.position.equalsWithEpsilon(own, 1e-6)).toBe(true);
  });

  it("goes evenly as an arm swings past the body, and lets one alone that is past the body's end", () => {
    build(STOUT);
    const makeRoom = elbowRoomOf(body.skeleton, body.meshes);
    const steps = Array.from({ length: 120 }, (_, step) => step * 0.025);
    const places = steps.map((forward) => {
      turn("r", forward, 0.1);
      const own = placeOf("hand_r");
      makeRoom(ON_THEIR_FEET);
      return { own, made: placeOf("hand_r") };
    });
    for (const [index, { made }] of places.entries()) if (index > 0) expect(Vector3.Distance(made, places[index - 1]!.made)).toBeLessThan(0.03);
    const { own, made } = places.at(-1)!;
    expect(own.y).toBeGreaterThan(TALL);
    expect(made.equalsWithEpsilon(own, NEARLY)).toBe(true);
  });

  it("lays the arms of whoever lies on what they lie on, not in it", () => {
    build(SLIM);
    const makeRoom = elbowRoomOf(body.skeleton, body.meshes);
    const hips = body.nodes.get("pelvis")!;
    hips.rotationQuaternion = Quaternion.RotationYawPitchRoll(0, -Math.PI / 2, 0);
    hips.position.y = SLIM / 2;
    turn("r", -0.3);
    expect(placeOf("hand_r").y).toBeLessThan(0);
    makeRoom({ high: 0, share: 1 });
    expect(placeOf("hand_r").y).toBeGreaterThan(ARM.thick / 2 - NEARLY);
  });

  it("does nothing for a body without arms, or arms without a body", () => {
    body.joint("tail", Vector3.Zero(), null);
    expect(() => elbowRoomOf(body.skeleton, [])(ON_THEIR_FEET)).not.toThrow();
    build(STOUT);
    const before = placeOf("hand_r");
    elbowRoomOf(body.skeleton, [])(ON_THEIR_FEET);
    expect(placeOf("hand_r")).toEqual(before);
  });
});
