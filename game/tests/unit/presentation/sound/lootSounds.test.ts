import { describe, expect, it } from "vitest";
import type { CampMoment } from "../../../../src/presentation/camp/campMoments";
import { lootSounds } from "../../../../src/presentation/sound/lootSounds";
import { RecordingPlayer } from "../../support/recordingPlayer";

function heardAt(moment: CampMoment) {
  const player = new RecordingPlayer();
  lootSounds(player)(moment);
  return { heard: player.heard(), prepared: player.prepared };
}

describe("the sounds of what a band brings home", () => {
  it("are ready before anything is let go of", () => {
    const { heard, prepared } = heardAt({ type: "lootBrought" });
    expect(heard).toEqual([]);
    const later = [true, false].flatMap((yes) => [heardAt({ type: "lootThrownDown", isLarge: yes }), heardAt({ type: "lootPaid", isCoin: yes })]).flatMap((one) => one.heard);
    expect([...prepared]).toEqual(expect.arrayContaining(later));
  });

  it("are heavier for a large thing thrown down, and others for coin than for a thing that is paid out", () => {
    const [large, small] = [true, false].map((isLarge) => heardAt({ type: "lootThrownDown", isLarge }).heard);
    expect([large!.length, small!.length]).toEqual([1, 1]);
    expect(large).not.toEqual(small);
    expect(heardAt({ type: "lootPaid", isCoin: true }).heard).toEqual(["coins"]);
    expect(heardAt({ type: "lootPaid", isCoin: false }).heard).not.toEqual(["coins"]);
  });
});
