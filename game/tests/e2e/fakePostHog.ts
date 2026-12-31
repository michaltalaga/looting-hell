import type { Page, Request } from "@playwright/test";
import { gunzipSync } from "node:zlib";

/** Something that reached PostHog: an event by its name, and what was said of it. */
export interface Sent {
  readonly event: string;
  readonly properties: Readonly<Record<string, unknown>>;
}

export interface FakePostHog {
  /** All that was asked of PostHog's servers, in any way. */
  readonly asked: readonly string[];
  /** The events that reached it, in order, but for what is recorded of the screen. */
  events(): readonly Sent[];
  /** The screen's recordings that reached it, piece by piece. */
  pieces(): readonly Sent[];
}

/** Any of PostHog's servers. */
const POSTHOG = /^https:\/\/([\w-]+\.)*posthog\.com\//;
/** What a project of PostHog says it wants of a page: the screen's recording, as the game's own does. */
const CONFIG = { autocapture_opt_out: false, supportedCompression: ["gzip-js"], sessionRecording: { endpoint: "/s/", consoleLogRecordingEnabled: true, recorderVersion: "v2" }, autocaptureExceptions: true, heatmaps: true, surveys: false, hasFeatureFlags: false };

/** What anything packed by gzip begins with. */
const GZIP = Buffer.from([0x1f, 0x8b]);

/** Stands in for PostHog's servers, which no test may reach: takes in all that the page sends there. */
export async function fakePostHog(page: Page): Promise<FakePostHog> {
  const asked: string[] = [];
  const sent: Sent[] = [];
  await page.context().route(POSTHOG, async (route) => {
    const request = route.request();
    asked.push(request.url());
    sent.push(...sentIn(request));
    const answersConfig = /\/config(\.js)?(\?|$)/.test(request.url());
    await route.fulfill({ json: answersConfig ? CONFIG : { status: 1 }, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  const isPiece = ({ event }: Sent) => event === "$snapshot";
  return { asked, events: () => sent.filter((each) => !isPiece(each)), pieces: () => sent.filter(isPiece) };
}

function sentIn(request: Request): Sent[] {
  const body = request.method() === "POST" ? request.postDataBuffer() : null;
  if (!body) return [];
  const isPacked = body.subarray(0, GZIP.length).equals(GZIP);
  const said = JSON.parse((isPacked ? gunzipSync(body) : body).toString()) as Sent | Sent[] | { readonly batch: Sent[] };
  const all = Array.isArray(said) ? said : "batch" in said ? said.batch : [said];
  return all.filter(({ event }) => event);
}
