import type { PlayRecording } from "../domain/ports/playRecorder";
import { posthog } from "../infrastructure/recording/postHog/postHogCode";
import { PostHogRecording } from "../infrastructure/recording/postHog/postHogRecording";

/** Records how the game is played at PostHog. A file of its own, fetched only for a player who agrees to it. */
export const recordedByPostHog = (): PlayRecording => new PostHogRecording(posthog, () => window.innerWidth * window.devicePixelRatio);
