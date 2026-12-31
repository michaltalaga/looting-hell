import { describe, expect, it } from "vitest";
import { measuringSounds } from "../../../../src/presentation/sound/measuringSounds";
import { RecordingPlayer } from "../../support/recordingPlayer";

describe("the sounds of The Undertaker as he measures the living", () => {
  it("are his stick and his quill, each fetched as he comes, before it is needed", () => {
    const player = new RecordingPlayer();
    const hear = measuringSounds(player);
    hear("comes");
    expect(player.heard()).toEqual([]);
    const fetched = [...player.prepared];
    hear("stick");
    hear("quill");
    const heard = player.heard();
    expect(new Set(heard).size).toBe(2);
    expect(fetched).toEqual(expect.arrayContaining([...heard]));
  });
});
