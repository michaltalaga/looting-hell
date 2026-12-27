import type { Page } from "@playwright/test";

/**
 * Has a page that moves stand still for as long as something is done in it: it gets no frame meanwhile, so nobody walks on, however slowly
 * the machine clicks. What a click changes on the screen's panels shows all the same; what is drawn in 3D shows once it goes on.
 */
export async function whileStandingStill(page: Page, act: () => Promise<void>): Promise<void> {
  const goOn = await page.evaluateHandle(() => {
    const [ask, cancel] = [window.requestAnimationFrame, window.cancelAnimationFrame];
    const held = new Map<number, FrameRequestCallback>();
    // Counted down, so that no number is one the page's own frames go by.
    let nextId = -1;
    window.requestAnimationFrame = (callback) => {
      held.set(nextId, callback);
      nextId -= 1;
      return nextId + 1;
    };
    window.cancelAnimationFrame = (id) => {
      if (!held.delete(id)) cancel.call(window, id);
    };
    return () => {
      [window.requestAnimationFrame, window.cancelAnimationFrame] = [ask, cancel];
      for (const callback of held.values()) ask.call(window, callback);
    };
  });
  try {
    await act();
  } finally {
    await goOn.evaluate((go) => go());
  }
}
