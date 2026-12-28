import type { FlyingDrop } from "../../../battle/babylon/blood/spatter";
import { fraction } from "../../../battle/fraction";
import type { Spot } from "../../../space/vector3";

/** Earth thrown up where something heavy lands: so many clods for each metre of it, never more than so many, this wide, in metres. */
const CLODS = { each: 7, most: 26, width: { least: 0.025, most: 0.075 } } as const;
/** How fast clods fly, outward and up, in metres a second. */
const THROWN = { out: { least: 0.3, most: 1.5 }, up: { least: 0.7, most: 2.6 } } as const;
const GRAVITY = 9.81;
/** Damp earth. */
const EARTH = { colour: "#3b2a20", wet: false } as const;
/** Numbers drawn for each clod. */
const DRAWS = 5;

const between = ({ least, most }: { readonly least: number; readonly most: number }, share: number) => least + (most - least) * share;

/** Earth that flies up where pieces of a building strike the ground, and is gone once it comes down again. */
export class Clods {
  /** Nothing of it stays lying about. */
  readonly lying = [];
  private clods: readonly (FlyingDrop & { readonly ground: number })[] = [];
  private thrown = 0;

  get flying(): readonly FlyingDrop[] {
    return this.clods;
  }

  /** Something this wide, in metres, struck the ground here. */
  strike(at: Spot, wide: number): void {
    const count = Math.min(CLODS.most, Math.ceil(wide * CLODS.each));
    this.clods = [
      ...this.clods,
      ...Array.from({ length: count }, (_, index) => {
        const drawn = (which: number) => fraction((this.thrown + index) * DRAWS + which);
        const [way, out] = [drawn(0) * Math.PI * 2, between(THROWN.out, drawn(1))];
        const from = (drawn(2) * wide) / 2;
        return {
          x: at.x + Math.sin(way) * from,
          y: at.y,
          z: at.z + Math.cos(way) * from,
          ground: at.y,
          speed: { x: Math.sin(way) * out, y: between(THROWN.up, drawn(3)), z: Math.cos(way) * out },
          width: between(CLODS.width, drawn(4) ** 2),
          of: EARTH,
        };
      }),
    ];
    this.thrown += count;
  }

  update(seconds: number): void {
    this.clods = this.clods.flatMap((clod) => {
      const { x, y, z, speed, ground } = clod;
      const falling = speed.y - GRAVITY * seconds;
      const height = y + ((speed.y + falling) / 2) * seconds;
      return height < ground ? [] : [{ ...clod, x: x + speed.x * seconds, y: height, z: z + speed.z * seconds, speed: { ...speed, y: falling } }];
    });
  }
}
