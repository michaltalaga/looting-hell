import { describe, expect, it, vi } from "vitest";
import { ChoiceOption } from "../../../../src/application/options/choiceOption";
import { AgreedRecorder } from "../../../../src/application/playRecord/agreedRecorder";
import { NOT_RECORDED, RECORDED, RECORDING_CHOICES } from "../../../../src/application/view/recordingChoice";
import type { PlayRecording } from "../../../../src/domain/ports/playRecorder";
import { WrittenRecording } from "../../support/writtenRecording";

const settled = () => new Promise((resolve) => setTimeout(resolve));

/** A recorder for a player who has said this so far, and its recording, which comes only once it is `sent`. */
function setUp(said: string | null) {
  const option = new ChoiceOption({ read: () => said, write: () => undefined }, "recording", RECORDING_CHOICES);
  const recording = new WrittenRecording();
  let send: (what: PlayRecording) => void = () => {};
  let lose: (why: Error) => void = () => {};
  const fetchRecording = vi.fn(() => new Promise<PlayRecording>((resolve, reject) => ([send, lose] = [resolve, reject])));
  const recorder = new AgreedRecorder(option, fetchRecording);
  const arrive = async () => {
    send(recording);
    await settled();
  };
  const fail = async () => {
    lose(new Error("blocked"));
    await settled();
  };
  return { option, recorder, recording, fetchRecording, arrive, fail };
}

describe("a player who hasn't agreed to be recorded", () => {
  it.each([null, NOT_RECORDED.id])("isn't: what records isn't even fetched (they said %s)", (said) => {
    const { recorder, fetchRecording } = setUp(said);
    recorder.about({ gameId: "one" });
    recorder.note({ name: "campaign begun" });
    expect(fetchRecording).not.toHaveBeenCalled();
  });

  it("is from the moment they agree, without what they did before", async () => {
    const { option, recorder, recording, arrive } = setUp(null);
    recorder.about({ gameId: "one" });
    recorder.note({ name: "before" });
    option.choose(RECORDED.id);
    recorder.note({ name: "while it is fetched" });
    await arrive();
    recorder.note({ name: "after" });
    expect(recording.told).toEqual(["about", "start", "while it is fetched", "after"]);
    expect(recording.facts).toEqual({ gameId: "one" });
  });
});

describe("a player who has agreed to be recorded", () => {
  it("is no more once they say so, and again if they agree again, with all that holds by then", async () => {
    const { option, recorder, recording, fetchRecording, arrive } = setUp(RECORDED.id);
    await arrive();
    option.choose(NOT_RECORDED.id);
    recorder.note({ name: "in private" });
    recorder.about({ gameId: "two" });
    expect(recording.told.at(-1)).toBe("stop");
    expect(recording.facts).toEqual({});
    option.choose(RECORDED.id);
    recorder.note({ name: "again" });
    expect(recording.told.slice(-3)).toEqual(["about", "start", "again"]);
    expect(recording.facts).toEqual({ gameId: "two" });
    expect(fetchRecording).toHaveBeenCalledTimes(1);
  });

  it("isn't if they change their mind while what records is fetched", async () => {
    const { option, recorder, recording, arrive } = setUp(RECORDED.id);
    recorder.note({ name: "early" });
    option.choose(NOT_RECORDED.id);
    await arrive();
    expect(recording.told).toEqual([]);
    option.choose(RECORDED.id);
    expect(recording.told).toEqual(["about", "start"]);
  });

  it("plays on where what records can't be had", async () => {
    const { option, recorder, recording, fetchRecording, fail, arrive } = setUp(RECORDED.id);
    recorder.note({ name: "early" });
    await fail();
    recorder.note({ name: "later" });
    option.choose(NOT_RECORDED.id);
    option.choose(RECORDED.id);
    expect(fetchRecording).toHaveBeenCalledTimes(2);
    await arrive();
    expect(recording.steps).toEqual([]);
  });
});
