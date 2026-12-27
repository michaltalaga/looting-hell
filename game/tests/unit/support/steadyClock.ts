import { vi } from "vitest";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";

/** Each look at the clock finds it up to so many ms on. */
const LONGEST_LOOK_MS = 3;

/** A clock that runs on by chance, but at every try alike: the same work gets as far between two frames on any machine. `MACHINE=2` and so on play a scene as on another one. */
export function steadyClock(): () => number {
  const dice = new SeededRandom(Number(process.env["MACHINE"] ?? 1));
  let now = 0;
  return () => (now += dice.next() * LONGEST_LOOK_MS);
}

// What is made ready beside a moving picture goes by the machine's clock, so who sets off when would differ from machine to machine, and a fault would show in CI alone.
vi.mock("../../../src/presentation/battle/babylon/bitByBit", async (original) => {
  const { BitByBit, ...rest } = await original<typeof import("../../../src/presentation/battle/babylon/bitByBit")>();
  return {
    ...rest,
    BitByBit: class extends BitByBit {
      /** A test with a clock of its own keeps that. */
      constructor(now: () => number = vi.isMockFunction(Reflect.get(performance, "now")) ? () => performance.now() : steadyClock()) {
        super(now);
      }
    },
  };
});
