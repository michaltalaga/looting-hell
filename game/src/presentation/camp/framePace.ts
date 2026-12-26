/** The longest step what moves in the camp may make at once, in seconds: longer ones would show, or carry somebody past where they turn. */
const LONGEST_STEP = 0.1;
/** The most time made up between two frames, in seconds: a test that looks at the way, not only at where it ends, still sees some of it however late the frames are. */
const MADE_UP = 0.5;

/** The steps, in seconds, by which everything in a view moves on before its next frame, drawn so many seconds after the last one. */
export type FramePace = (apart: number) => readonly number[];

/** For a player: a frame that came late is drawn as if it hadn't, so nothing jumps. Where every frame is late, everything goes slower. */
export const neverJumps: FramePace = (apart) => [Math.min(LONGEST_STEP, apart)];

/**
 * For a program that waits for what happens, as a test does: the time that passed is made up in several steps, of which only the last is
 * drawn. A walk then takes as long on a machine that draws two frames a second as on any other, and moving on costs next to nothing beside drawing.
 */
export const keepsTime: FramePace = (apart) => {
  const passed = Math.min(MADE_UP, apart);
  const steps = Math.max(1, Math.ceil(passed / LONGEST_STEP));
  return Array.from({ length: steps }, () => passed / steps);
};
