import { RecordingDesk } from "./presentation/battle/babylon/moves/recordingDesk";
import type { TalkEnd } from "./presentation/figures/moves/threadTalk";
import { answerWith } from "./presentation/figures/moves/threadTalk";

/** A thread beside the page that records how bodies move, so that no picture waits for it. */
const desk = new RecordingDesk(async (address) => {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${address}: ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
});

answerWith(self as unknown as TalkEnd, (asked) => desk.record(asked));
