import type { Speech } from "../../speech/speech";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { CampBearers } from "./bearers";

/** Those who won't have what they are in opened: for as long as they tell somebody off for trying, they say no with all of their body. */
export class Protests {
  private readonly bearers: Pick<CampBearers, "with">;
  private readonly speech: Pick<Speech, "spoken">;
  private readonly hasReady: (id: string, clips: readonly string[]) => boolean;

  /** `hasReady`: whether somebody has these moves at hand; they are made ready if not. */
  constructor(bearers: Pick<CampBearers, "with">, speech: Pick<Speech, "spoken">, hasReady: Protests["hasReady"]) {
    this.bearers = bearers;
    this.speech = speech;
    this.hasReady = hasReady;
  }

  /** Whether somebody is one of them. */
  mayBeBy(id: string): boolean {
    return this.bearers.with("staysIn").some((insider) => insider.id === id);
  }

  /** Whether somebody protests now. */
  isBy(id: string): boolean {
    return this.speech.spoken.some(({ by }) => by === id) && this.mayBeBy(id);
  }

  /** How one of them holds themselves now who is so as long as nobody tries. */
  posed(id: string, pose: Pose): Pose {
    // Asked of all of them at any time, so that they have it at hand once somebody does.
    return this.hasReady(id, [POSES.refuse.clip]) && this.isBy(id) ? { ...POSES.refuse, raised: pose.raised } : pose;
  }
}
