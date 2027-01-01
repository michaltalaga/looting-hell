import type { Hearers } from "../hearers";
import type { Way } from "../tacticalEvents";
import type { Alarm, TacticalState } from "../tacticalState";

/** What is heard: a blow, which tells them that something is wrong there, or a call for help. */
export type Noise = "blow" | "call";

/** What those who keep watch do while nobody they know of is there. It decides only where they go and when: whom they notice on the way is the rules'. */
export interface GuardDuty {
  /** Who of them sets out at this moment, and their ways. Asked again and again, as time passes. */
  settingOut(state: TacticalState): readonly Way[];
  /** Which of the groups who have just heard something go to see what it is; the others stay, and only look that way. */
  answering(state: TacticalState, hearers: readonly Hearers[], noise: Noise): readonly Hearers[];
  /** What has been heard and looked into: those who went to see have been there, and know of nobody still. */
  givingUp(state: TacticalState): readonly Alarm[];
}
