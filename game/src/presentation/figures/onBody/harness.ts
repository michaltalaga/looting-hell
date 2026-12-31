import type { Box } from "../../space/box";
import { Vector3 } from "../../space/vector3";
import type { StrapWay, Triangle } from "./strap";

/** How something is held to a back: how high its underside is on whoever has it, as a share of how high their shoulders are, how deep it presses into what they wear, in metres, and how its straps go. */
export interface Harness {
  readonly underside: number;
  readonly pressedIn: number;
  strap(lies: LiesOnBack): Strapped;
}

/** Something on the back of a body: how high its shoulders are, the flesh and clothes that straps may lie on, all of its faces, and the box it fills, in the axes in which the body looks along Z. */
interface LiesOnBack {
  readonly shoulders: number;
  readonly flesh: readonly Vector3[];
  readonly faces: readonly Triangle[];
  readonly box: Box;
}

/** What straps are pulled tight round, and the way each goes. */
interface Strapped {
  readonly flesh: readonly Vector3[];
  readonly thing: readonly Triangle[];
  readonly ways: readonly StrapWay[];
}

/** How high crossed straps meet on the front of what they hold, as a share of how tall it is. */
const CROSSING = 0.42;
/** Where the straps of a pack lie on the shoulders, beside the neck, as shares of how high those are. */
const SHOULDER = { beside: 0.075, high: 1.13 } as const;
/** How far outwards they go on their way down, towards the armpits, by the angle, in radians. */
const OUTWARDS = Math.PI / 11;
/** Where they are sewn to a pack: so far into it from the side that lies on the back, in metres, and from how high up on it to how high, as shares of how tall it is. */
const SEWN = { into: 0.05, from: 0.14, to: 0.74 } as const;

/** Whatever is no pack: over the elbows, so that arms swing free under it, on two straps round all of it, which cross on the chest, each over one shoulder and under the other arm. */
const crossed: Harness = {
  underside: 0.9,
  pressedIn: 0.015,
  strap({ flesh, faces, box }) {
    const through = new Vector3(0, box.min.y + (box.max.y - box.min.y) * CROSSING, 0);
    return { flesh, thing: faces, ways: [Math.PI / 4, -Math.PI / 4].map((tilt) => ({ through, tilt })) };
  },
};

/** A pack, which is soft: between the elbows and down to the hips, on a strap over each shoulder, sewn to it. */
const overShoulders: Harness = {
  underside: 0.78,
  pressedIn: 0.045,
  strap({ shoulders, flesh, box }) {
    const [low, high] = [SEWN.from, SEWN.to].map((share) => box.min.y + (box.max.y - box.min.y) * share) as [number, number];
    return {
      flesh: flesh.filter(({ y }) => y >= low),
      thing: upright(box, box.max.z - SEWN.into, low, high),
      ways: [-1, 1].map((side) => ({ through: new Vector3(side * SHOULDER.beside * shoulders, SHOULDER.high * shoulders, 0), tilt: Math.PI / 2 + side * OUTWARDS })),
    };
  },
};

/** What is on a back is held there so. */
export const HARNESSES = { strapped: crossed, worn: overShoulders } as const;

/** An upright board as wide as a box, in it, so far ahead and from this high to that. */
function upright({ min, max }: Box, z: number, low: number, high: number): readonly Triangle[] {
  const [one, two, three, four] = [new Vector3(min.x, low, z), new Vector3(max.x, low, z), new Vector3(max.x, high, z), new Vector3(min.x, high, z)];
  return [[one, two, three], [one, three, four]];
}
