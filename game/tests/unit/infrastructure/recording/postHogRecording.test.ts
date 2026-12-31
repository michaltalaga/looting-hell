import { describe, expect, it, vi } from "vitest";
import type { PostHogClient } from "../../../../src/infrastructure/recording/postHog/postHogRecording";
import { PostHogRecording } from "../../../../src/infrastructure/recording/postHog/postHogRecording";
import { PROJECT_KEY } from "../../../../src/infrastructure/recording/postHog/postHogSettings";

type Settings = NonNullable<Parameters<PostHogClient["init"]>[1]>;
type BeforeSend = Extract<Settings["before_send"], (...given: never[]) => unknown>;

/** PostHog's code, which only remembers whether the player is out. */
function setUp(isOut = false, dotsAcross = 1366) {
  const client = {
    init: vi.fn<PostHogClient["init"]>(),
    capture: vi.fn<PostHogClient["capture"]>(),
    has_opted_out_capturing: () => isOut,
    opt_in_capturing: vi.fn<PostHogClient["opt_in_capturing"]>(() => void (isOut = false)),
    opt_out_capturing: vi.fn<PostHogClient["opt_out_capturing"]>(() => void (isOut = true)),
  };
  const recording = new PostHogRecording(client, () => dotsAcross);
  const settings = () => client.init.mock.calls[0]![1]!;
  const sent = (event: string) => (settings().before_send as BeforeSend)({ uuid: "1", event, properties: { own: 1 } })?.properties;
  return { client, recording, settings, sent };
}

describe("a recording at PostHog", () => {
  it("does nothing until it is started, and begins once for all pages of its project", () => {
    const { client, recording } = setUp();
    recording.about({ gameId: "one" });
    recording.stop();
    expect(client.init).not.toHaveBeenCalled();
    expect(client.opt_out_capturing).not.toHaveBeenCalled();
    recording.start();
    recording.start();
    expect(client.init.mock.calls.map(([key]) => key)).toEqual([PROJECT_KEY]);
    expect(client.opt_in_capturing).not.toHaveBeenCalled();
  });

  it("goes on for a player who had it stopped, here or on another page", () => {
    const { client, recording } = setUp(true);
    recording.start();
    expect(client.opt_in_capturing).toHaveBeenCalledTimes(1);
    recording.stop();
    expect(client.opt_out_capturing).toHaveBeenCalledTimes(1);
    recording.start();
    expect(client.opt_in_capturing).toHaveBeenCalledTimes(2);
  });

  it("says of all that is sent what holds now, but for the pictures of the screen", () => {
    const { recording, sent } = setUp();
    recording.about({ gameId: "one", release: "v1" });
    recording.start();
    expect(sent("$autocapture")).toMatchObject({ own: 1, gameId: "one", release: "v1" });
    recording.about({ gameId: "two" });
    expect(sent("mission chosen")).toMatchObject({ gameId: "two", release: "v1" });
    expect(sent("$snapshot")).toEqual({ own: 1 });
  });

  it("asks for no place on the map, keeps no cookie and fetches no other code", () => {
    const { recording, settings, sent } = setUp();
    recording.start();
    expect(sent("$pageview")).toMatchObject({ $geoip_disable: true });
    expect(settings()).toMatchObject({ persistence: "localStorage", person_profiles: "identified_only", property_denylist: ["$timezone", "$timezone_offset"], disable_external_dependency_loading: true });
  });

  it("sends no larger a picture of the game from a huge screen than from a usual one", () => {
    const widthOn = (dotsAcross: number) => {
      const { recording, settings } = setUp(false, dotsAcross);
      recording.start();
      return dotsAcross * (settings().session_recording as { readonly canvasCapture: { readonly resolutionScale: number } }).canvasCapture.resolutionScale;
    };
    expect(widthOn(1366)).toBe(683);
    expect(widthOn(3840)).toBeCloseTo(widthOn(2560));
    expect(widthOn(3840)).toBeLessThan(1000);
  });

  it("passes on each step as it is told", () => {
    const { client, recording } = setUp();
    recording.start();
    recording.note({ name: "way opened", facts: { level: "the-storm" } });
    recording.note({ name: "campaign begun" });
    expect(client.capture.mock.calls).toEqual([["way opened", { level: "the-storm" }], ["campaign begun", {}]]);
  });
});
