import { expect, it } from "vitest";
import { bitten } from "../../../../src/presentation/camp/people/bitten";
import { spotIn } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";

const at = (x: number, y: number) => new Vector3(x, y, 0);

it("is held right through its middle, whatever sticks up at its ends", () => {
  const boot = { corners: [at(-0.2, 0), at(-0.2, 0.4), at(-0.03, 0), at(0.03, 0.1), at(0.2, 0)] };
  expect(spotIn(at(0, 0.05), bitten(boot)).y).toBeCloseTo(0);
  expect(spotIn(at(0.2, 0.05), bitten(boot)).x).toBeCloseTo(0.2);
});

it("stays as it is where it has nothing in its middle", () => {
  expect(spotIn(at(0, 0.1), bitten({ corners: [at(-1, 1), at(1, 2)] })).y).toBeCloseTo(0.1);
});
