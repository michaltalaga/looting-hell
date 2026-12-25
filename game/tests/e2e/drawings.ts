import type { Page } from "@playwright/test";

/** What Chrome's trace calls the drawing of one piece of a layer: a part of the page it keeps as a picture of its own. */
const PIECE_DRAWN = "RasterTask";
/** The trace names each piece drawn, and its layer, under these. */
const TRACED = ["cc", "disabled-by-default-devtools.timeline"];

interface TraceEvent {
  readonly name: string;
  readonly ph: string;
  readonly args: { readonly tileData?: { readonly layerId: number } };
}

/**
 * How many pieces of each layer Chrome draws while this is done, the layer drawn most first. What only moves, grows or
 * fades is drawn once and then shown again and again; what is drawn at every size on its way costs a graphics card so
 * much that words may be left out of it.
 */
export async function drawingsWhile(page: Page, act: () => Promise<void>): Promise<readonly number[]> {
  const devTools = await page.context().newCDPSession(page);
  const events: TraceEvent[] = [];
  devTools.on("Tracing.dataCollected", ({ value }) => events.push(...(value as unknown as TraceEvent[])));
  await devTools.send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { includedCategories: TRACED } });
  await act();
  const complete = new Promise((resolve) => devTools.once("Tracing.tracingComplete", resolve));
  await devTools.send("Tracing.end");
  await complete;
  await devTools.detach();
  const drawn = new Map<number, number>();
  for (const { name, ph, args } of events) {
    if (name !== PIECE_DRAWN || ph === "E" || !args.tileData) continue;
    const { layerId } = args.tileData;
    drawn.set(layerId, (drawn.get(layerId) ?? 0) + 1);
  }
  return [...drawn.values()].sort((a, b) => b - a);
}
