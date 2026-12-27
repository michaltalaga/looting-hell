/** What a weapon may shoot: a ball too fast to be seen, or an arrow or a bolt, which are seen on their way. */
export const MISSILES = ["ball", "arrow", "bolt"] as const;
export type Missile = (typeof MISSILES)[number];

/** What the content says of a weapon that shoots nothing, as it strikes by hand. */
export const SHOOTS_NOTHING = "nothing";
