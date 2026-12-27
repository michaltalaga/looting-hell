// How long tests wait for what is drawn in 3D: on the CPU, as neither CI's machines nor a cloud session's have a graphics card.

/** Whatever has to be drawn first: a scene with its models loaded, an answer from a page busy drawing, or a screenshot, which waits for two frames alike. */
export const DRAWN = { timeout: 90_000 };
/** How long a test that plays in such a scene may take, in milliseconds. */
export const TEST_IN_3D_MS = 300_000;
