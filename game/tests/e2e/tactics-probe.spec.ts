import { expect, test } from "./fixtures.ts";
import type { Page } from "@playwright/test";
import { chooseMission } from "./campPage.ts";
import { startGame } from "./newGame.ts";

test.describe.configure({ timeout: 900_000 });
test.use({ framesPerSecond: null });

function probe(wait: boolean): void {
  const nativeFrame = window.requestAnimationFrame.bind(window);
  const contexts = new Set<WebGL2RenderingContext>();
  const prototype = HTMLCanvasElement.prototype as { getContext: (kind: string, ...options: unknown[]) => unknown };
  prototype.getContext = new Proxy(prototype.getContext, {
    apply: (contextOf, canvas, asked: [string, ...unknown[]]) => {
      const made = Reflect.apply(contextOf, canvas, asked) as unknown;
      if (asked[0] === "webgl2" && made) contexts.add(made as WebGL2RenderingContext);
      return made;
    },
  });
  type Frame = { at: number; took: number; drawn: number; syncs: [WebGL2RenderingContext, WebGLSync][] };
  const frames: Frame[] = [];
  let open: Frame[] = [];
  let peak = 0;
  (window as never as { probeRead: () => unknown }).probeRead = () => {
    const done = frames.filter((f) => f.drawn > 0);
    const lags = done.map((f) => f.drawn - f.at);
    const answer = { handed: frames.length, drawn: done.length, open: open.length, peak, maxLag: Math.round(Math.max(0, ...lags)), meanLag: Math.round(lags.reduce((a, b) => a + b, 0) / (lags.length || 1)), maxJs: Math.round(Math.max(0, ...frames.map((f) => f.took))) };
    frames.length = 0;
    peak = 0;
    return answer;
  };
  const settle = () => {
    const now = performance.now();
    open = open.filter((f) => {
      f.syncs = f.syncs.filter(([gl, sync]) => !gl.isContextLost() && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED);
      if (f.syncs.length === 0) f.drawn = now;
      return f.syncs.length > 0;
    });
  };
  let waiting = new Map<number, FrameRequestCallback>();
  let nextId = 1;
  let last = -1e9;
  const pump = (now: number) => {
    settle();
    if (now - last >= 100 && (!wait || open.length === 0) && waiting.size > 0) {
      last = now;
      const due = waiting;
      waiting = new Map();
      const start = performance.now();
      for (const callback of due.values()) callback(now);
      const frame: Frame = { at: start, took: performance.now() - start, drawn: 0, syncs: [] };
      for (const gl of contexts)
        if (!gl.isContextLost()) {
          frame.syncs.push([gl, gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!]);
          gl.flush();
        }
      frames.push(frame);
      open.push(frame);
      peak = Math.max(peak, open.length);
    }
    nativeFrame(pump);
  };
  nativeFrame(pump);
  window.requestAnimationFrame = (callback) => {
    waiting.set(nextId, callback);
    return nextId++;
  };
  window.cancelAnimationFrame = (id) => {
    waiting.delete(id);
  };
}

for (const [n, wait] of [[1, false], [1, true], [2, false], [2, true]] as const) {
  test(`probe ${n} ${wait ? "waits for the frame" : "as now"}`, async ({ page }) => {
    await page.addInitScript(probe, wait);
    let at = Date.now();
    const mark = async (step: string, target: Page) => {
      const took = Date.now() - at;
      const read = await target.evaluate(() => (window as never as { probeRead: () => unknown }).probeRead());
      console.log(`PROBE ${wait ? "wait" : "now "} ${step.padEnd(22)} ${String(took).padStart(7)} ms ${JSON.stringify(read)} read ${Date.now() - at - took}`);
      at = Date.now();
    };
    await startGame(page);
    await chooseMission(page);
    await mark("muster", page);
    await page.getByRole("button", { name: "Start the mission" }).click();
    const battle = page.getByTestId("hex-battle");
    await expect(battle).toHaveAttribute("data-state", "ready", { timeout: 200_000 });
    await mark("3d ready", page);
    await page.getByRole("button", { name: "Set the rest down" }).click();
    await mark("set down", page);
    await page.screenshot({ timeout: 200_000 });
    await mark("3d screenshot", page);
    await page.setViewportSize({ width: 960, height: 540 });
    for (const id of ["pixel-2", "pixel-3", "pixel-4"]) {
      await page.getByRole("button", { name: /^Look/ }).click();
      await page.locator(`[data-look="${id}"]`).click();
      await mark(`${id} clicked`, page);
      await expect(battle).toHaveAttribute("data-state", "ready", { timeout: 200_000 });
      await mark(`${id} ready`, page);
      await page.screenshot({ timeout: 200_000 });
      await mark(`${id} screenshot`, page);
      await page.screenshot({ timeout: 200_000 });
      await mark(`${id} screenshot 2`, page);
    }
  });
}
