// PostHog's own code, all of it, with what records the screen and catches errors, so that it fetches none while the game runs.
import "posthog-js/dist/posthog-recorder";
import "posthog-js/dist/exception-autocapture";

export { posthog } from "posthog-js/no-external";
