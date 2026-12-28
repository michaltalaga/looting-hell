import { Matrix as EngineMatrix, Quaternion as EngineQuaternion, Vector3 as EngineVector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import type { Sixteen } from "../../../../src/presentation/space/matrix";
import { Matrix, spotIn, spotsIn, wayIn } from "../../../../src/presentation/space/matrix";
import { Quaternion } from "../../../../src/presentation/space/quaternion";
import type { Spot } from "../../../../src/presentation/space/vector3";
import { Vector3 } from "../../../../src/presentation/space/vector3";

/** What the scenes reckon with has to come out as it does in the engine, or what one works out is drawn elsewhere by the other. */
const DIGITS = 4;
const TRIES = 60;
const random = new SeededRandom(7);
const any = (least: number, most: number) => least + (most - least) * random.next();
const engineSpot = ({ x, y, z }: Spot) => new EngineVector3(x, y, z);
const engineTurn = ({ x, y, z, w }: Quaternion) => new EngineQuaternion(x, y, z, w);

function expectAlike(one: Sixteen, other: Sixteen): void {
  Array.from(other).forEach((number, index) => expect(one[index], `number ${index}`).toBeCloseTo(number, DIGITS));
}
function expectThere(one: Spot, { x, y, z }: Spot): void {
  expect(one.x).toBeCloseTo(x, DIGITS);
  expect(one.y).toBeCloseTo(y, DIGITS);
  expect(one.z).toBeCloseTo(z, DIGITS);
}

/** A few of all there may be: turned any way, and some of them mirrored. */
const tries = Array.from({ length: TRIES }, (_, index) => ({
  size: new Vector3(any(0.2, 3), any(0.2, 3) * (index % 4 === 0 ? -1 : 1), any(0.2, 3)),
  angles: [any(-4, 4), any(-4, 4), any(-4, 4)] as const,
  at: new Vector3(any(-9, 9), any(-9, 9), any(-9, 9)),
  spot: new Vector3(any(-3, 3), any(-3, 3), any(-3, 3)),
  share: random.next(),
}));
const placed = ({ size, angles, at }: (typeof tries)[number]) => Matrix.Compose(size, Quaternion.RotationYawPitchRoll(...angles), at);
const enginePlaced = ({ size, angles, at }: (typeof tries)[number]) => EngineMatrix.Compose(engineSpot(size), EngineQuaternion.RotationYawPitchRoll(...angles), engineSpot(at));

describe("a place in a scene", () => {
  it("is where the engine has it, however large and turned, and so is a spot of it", () => {
    for (const each of tries) {
      expectAlike(placed(each).m, enginePlaced(each).m);
      expectThere(spotIn(each.spot, placed(each)), EngineVector3.TransformCoordinates(engineSpot(each.spot), enginePlaced(each)));
      expectThere(wayIn(each.spot, placed(each)), EngineVector3.TransformNormal(engineSpot(each.spot), enginePlaced(each)));
      expectThere(placed(each).getTranslation(), each.at);
    }
  });

  it("moves with another, and back by what undoes that", () => {
    tries.slice(1).forEach((each, index) => {
      const before = tries[index]!;
      expectAlike(placed(each).multiply(placed(before)).m, enginePlaced(each).multiply(enginePlaced(before)).m);
      expectAlike(placed(each).multiply(Matrix.Invert(placed(each))).m, Matrix.Identity().m);
      expectThere(spotIn(spotIn(each.spot, placed(each)), Matrix.Invert(placed(each))), each.spot);
    });
    const flat = Matrix.Scaling(1, 0, 1);
    expect(Matrix.Invert(flat).m).toEqual(flat.m);
  });

  it("goes to another as the engine has it go", () => {
    tries.slice(1).forEach((each, index) => expectAlike(Matrix.DecomposeLerp(placed(each), placed(tries[index]!), each.share).m, EngineMatrix.DecomposeLerp(enginePlaced(each), enginePlaced(tries[index]!), each.share).m));
    const gone = Matrix.Scaling(0, 0, 0);
    expectAlike(Matrix.DecomposeLerp(gone, Matrix.Identity(), 1).m, Matrix.Identity().m);
  });

  it("is moved, turned and stretched one thing at a time", () => {
    expectAlike(Matrix.Translation(1, 2, 3).m, EngineMatrix.Translation(1, 2, 3).m);
    expectAlike(Matrix.Scaling(1, 2, 3).m, EngineMatrix.Scaling(1, 2, 3).m);
    expectAlike(Matrix.RotationY(0.7).m, EngineMatrix.RotationY(0.7).m);
    expectAlike(Matrix.RotationYawPitchRoll(0.7, 0.2, -1).m, EngineMatrix.RotationYawPitchRoll(0.7, 0.2, -1).m);
    expectAlike(Matrix.RotationAxis(new Vector3(1, 2, 0), 0.7).m, EngineMatrix.RotationAxis(new EngineVector3(1, 2, 0).normalize(), 0.7).m);
    for (const each of tries) {
      const turned = Matrix.Turned(Quaternion.RotationYawPitchRoll(...each.angles));
      expectAlike(turned.m, EngineMatrix.RotationYawPitchRoll(...each.angles).m);
      expectAlike(Matrix.FromAxes(wayIn(Vector3.Right(), turned), wayIn(Vector3.Up(), turned), wayIn(Vector3.Forward(), turned)).m, turned.m);
    }
  });

  it("is written into a list of many and read out of it again, and taken from the engine as it is", () => {
    const list = new Float32Array(16 * tries.length);
    tries.forEach((each, index) => placed(each).copyToArray(list, 16 * index));
    tries.forEach((each, index) => {
      expectAlike(Matrix.FromArray(list, 16 * index).m, placed(each).m);
      expectAlike(Matrix.of(enginePlaced(each)).m, placed(each).m);
    });
  });

  it("has many spots of it at once where it has each of them", () => {
    const spots = tries.map(({ spot }) => spot);
    const there = spotsIn(new Float32Array(spots.flatMap((spot) => spot.asArray())), placed(tries[0]!));
    spots.forEach((spot, index) => expectThere(Vector3.FromArray(there, 3 * index), spotIn(spot, placed(tries[0]!))));
  });

  it("is seen in a picture where the engine draws it", () => {
    const [eye, target] = [new Vector3(3, 4, -8), new Vector3(0, 1, 2)];
    const look = Matrix.LookAtLH(eye, target, Vector3.Up()).multiply(Matrix.PerspectiveFovLH(0.7, 1.6, 0.5, 420));
    expectAlike(look.m, EngineMatrix.LookAtLH(engineSpot(eye), engineSpot(target), EngineVector3.Up()).multiply(EngineMatrix.PerspectiveFovLH(0.7, 1.6, 0.5, 420)).m);
    const { x, y } = spotIn(target, look);
    expect([x, y].map((each) => Math.round(each * 1e6) / 1e6 + 0)).toEqual([0, 0]);
  });
});

describe("how something is turned", () => {
  it("is as the engine has it, between two ways, by its axes and part of the way to another turn", () => {
    tries.slice(1).forEach((each, index) => {
      const [one, other] = [each.spot.normalize(), tries[index]!.spot.normalize()];
      const turns = Quaternion.FromUnitVectors(one, other);
      expectThere(wayIn(one, Matrix.Compose(Vector3.One(), turns, Vector3.Zero())), other);
      const [turn, before] = [Quaternion.RotationYawPitchRoll(...each.angles), Quaternion.RotationYawPitchRoll(...tries[index]!.angles)];
      const mixed = Quaternion.Slerp(turn, before, each.share);
      expectAlike(Matrix.Compose(Vector3.One(), mixed, Vector3.Zero()).m, EngineMatrix.Compose(EngineVector3.One(), EngineQuaternion.Slerp(engineTurn(turn), engineTurn(before), each.share), EngineVector3.Zero()).m);
      const as = Matrix.Compose(Vector3.One(), turn, Vector3.Zero());
      const axes = [Vector3.Right(), Vector3.Up(), Vector3.Forward()].map((axis) => wayIn(axis, as)) as [Vector3, Vector3, Vector3];
      expectAlike(Matrix.Compose(Vector3.One(), Quaternion.RotationQuaternionFromAxis(...axes), Vector3.Zero()).m, as.m);
    });
  });

  it("is turned further as the engine has it", () => {
    tries.slice(1).forEach((each, index) => {
      const [turn, before] = [Quaternion.RotationYawPitchRoll(...each.angles), Quaternion.RotationYawPitchRoll(...tries[index]!.angles)];
      const { x, y, z, w } = engineTurn(turn).multiply(engineTurn(before));
      expectAlike(Matrix.Turned(turn.multiply(before)).m, Matrix.Turned(new Quaternion(x, y, z, w)).m);
    });
  });

  it("turns right round where one way is the opposite of the other", () => {
    for (const way of [Vector3.Right(), Vector3.Up(), Vector3.Forward()]) {
      const turned = wayIn(way, Matrix.Compose(Vector3.One(), Quaternion.FromUnitVectors(way, way.scale(-1)), Vector3.Zero()));
      expectThere(turned, way.scale(-1));
    }
  });
});

describe("a spot in a scene", () => {
  it("is reckoned with as the engine does, and never changes itself", () => {
    const [one, other] = [new Vector3(1, 2, 3), new Vector3(-4, 5, 0.5)];
    const [oneThere, otherThere] = [engineSpot(one), engineSpot(other)];
    expectThere(one.add(other), oneThere.add(otherThere));
    expectThere(one.subtract(other), oneThere.subtract(otherThere));
    expectThere(Vector3.Cross(one, other), EngineVector3.Cross(oneThere, otherThere));
    expectThere(Vector3.Lerp(one, other, 0.3), EngineVector3.Lerp(oneThere, otherThere, 0.3));
    expectThere(Vector3.Center(one, other), EngineVector3.Center(oneThere, otherThere));
    expectThere(Vector3.Minimize(one, other), EngineVector3.Minimize(oneThere, otherThere));
    expectThere(Vector3.Maximize(one, other), EngineVector3.Maximize(oneThere, otherThere));
    expect(Vector3.Distance(one, other)).toBeCloseTo(EngineVector3.Distance(oneThere, otherThere));
    expectThere(one.scale(4).normalize(), oneThere.clone().normalize());
    expectThere(Vector3.Middle([one, other, other]), new Vector3(-7 / 3, 4, 4 / 3));
    expect(Vector3.Middle([]).asArray()).toEqual([0, 0, 0]);
    expect(one.asArray()).toEqual([1, 2, 3]);
    expect(Vector3.Zero().normalize().asArray()).toEqual([0, 0, 0]);
  });
});
