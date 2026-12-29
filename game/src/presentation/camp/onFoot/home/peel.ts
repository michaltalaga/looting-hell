/**
 * The long shovel a baker loads his oven with, with which a relic is lifted into a window that no hand reaches: borne upright
 * like a cross in a procession, the relic on the board that swings level on its end. Its measures, in metres, are those of its
 * model (`pipeline/camp/peel.py`) and of the moves for it (`pipeline/handling/peel.py`).
 */
export const PEEL = {
  /** From its foot to the pin its board swings on. */
  long: 2.8,
  /** How far up it the right hand holds it. */
  heldAt: 0.75,
  /** What lies on its board has its middle so far ahead of the pin. */
  ahead: 0.34,
  /** The board's top is so high over the floor it lies on. */
  thick: 0.03,
  /** Whoever lifts something with it has it so far to the right of their own middle. */
  aside: 0.2,
  /** Whoever plants it in the earth does so there: to the right of their middle, ahead of it, and so deep, beside what whatever stands in the camp sinks into the ground anyway. */
  planted: { aside: 0.32, ahead: 0.2, deep: 0.1 },
} as const;
