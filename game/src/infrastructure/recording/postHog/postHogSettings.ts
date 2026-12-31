import type { PostHogConfig } from "posthog-js/no-external";
import type { PlayFacts } from "../../../domain/ports/playRecorder";

/** The game's own project at PostHog, whose servers for it are in the EU. The key only lets events in, so it is no secret. */
export const PROJECT_KEY = "phc_x7KhVxyZjsUfuHsgCfdwjYtTDSBiiTWnA6fjqRnuGUpv";
const SERVER = "https://eu.i.posthog.com";

/** How the game's moving picture is recorded: enough to tell what goes on, and little to send and to work out. */
const PICTURES_A_SECOND = 2;
const PICTURE_QUALITY = "0.2";
const PICTURE_SCALE = 0.5;
/** What the recording itself is sent as, which has room for nothing else. */
const OF_THE_SCREEN = "$snapshot";

/**
 * How PostHog records a player. It is told of nobody's name, e-mail or account, keeps no cookies, and fetches no code of its own:
 * all it runs came with the game. `factsNow`: what holds of all that is sent, such as which game is played.
 */
export const postHogSettings = (factsNow: () => PlayFacts): Partial<PostHogConfig> => ({
  api_host: SERVER,
  defaults: "2026-08-30",
  persistence: "localStorage",
  person_profiles: "identified_only",
  // Where the player is isn't asked for in any way.
  property_denylist: ["$timezone", "$timezone_offset"],
  before_send: (sent) => sent && (sent.event === OF_THE_SCREEN ? sent : { ...sent, properties: { ...sent.properties, ...factsNow(), $geoip_disable: true } }),
  session_recording: {
    captureCanvas: { recordCanvas: true, canvasFps: PICTURES_A_SECOND, canvasQuality: PICTURE_QUALITY },
    // Nothing in the picture is hidden. Said this way, as otherwise each canvas is read once more, all at once, whenever the whole page is written down, and the game halts.
    canvasCapture: { resolutionScale: PICTURE_SCALE, maskRegionsFn: () => [] },
  },
  capture_exceptions: { capture_unhandled_errors: true, capture_unhandled_rejections: true, capture_console_errors: true },
  disable_external_dependency_loading: true,
  // What PostHog does besides, none of which the game uses.
  advanced_disable_feature_flags: true,
  capture_dead_clicks: false,
  capture_heatmaps: false,
  capture_performance: false,
  disable_conversations: true,
  disable_product_tours: true,
  disable_surveys: true,
  disable_web_experiments: true,
});
