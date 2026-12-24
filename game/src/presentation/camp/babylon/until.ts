/** How long something may take before it is given up, and how often it is looked at, in ms. */
const PATIENCE = { atMost: 30_000, every: 30 } as const;

/** Looks now and again until this is so. */
export async function until(so: () => boolean): Promise<void> {
  for (let waited = 0; !so(); waited += PATIENCE.every) {
    if (waited > PATIENCE.atMost) throw new Error("It took too long to be ready");
    await new Promise((resolve) => setTimeout(resolve, PATIENCE.every));
  }
}
