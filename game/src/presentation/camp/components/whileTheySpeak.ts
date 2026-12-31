import type { Speech } from "../../speech/speech";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { CampBearers } from "./bearers";

/** Those who do something else for as long as they say something: whoever is told to leave their cage says no with all of their body, and whoever sleeps at their desk looks up. */
export class WhileTheySpeak {
  private readonly bearers: Pick<CampBearers, "with">;
  private readonly speech: Pick<Speech, "spoken">;
  private readonly hasReady: (id: string, clips: readonly string[]) => boolean;

  /** `hasReady`: whether somebody has these moves at hand; they are made ready if not. */
  constructor(bearers: Pick<CampBearers, "with">, speech: Pick<Speech, "spoken">, hasReady: WhileTheySpeak["hasReady"]) {
    this.bearers = bearers;
    this.speech = speech;
    this.hasReady = hasReady;
  }

  /** Whether somebody is one of them. */
  mayBe(id: string): boolean {
    return this.does(id) !== null;
  }

  /** Whether somebody is one of them and says something now. */
  isNow(id: string): boolean {
    return this.speech.spoken.some(({ by }) => by === id) && this.mayBe(id);
  }

  /** How somebody holds themselves now who does so while they are silent. */
  posed(id: string, pose: Pose): Pose {
    const does = this.does(id);
    // Asked of all of them at any time, so that they have it at hand once they speak.
    return does && this.hasReady(id, [does.clip]) && this.isNow(id) ? { ...does, raised: pose.raised } : pose;
  }

  private does(id: string): Pose | null {
    const found = this.bearers.with("whenSpeaking").find((one) => one.id === id);
    return found ? POSES[found.says.doing] : null;
  }
}
