import type { RagdollProfile } from "./ragdollProfile.ts";

/** Knees bend backwards, elbows forwards, in the figure's frame (it faces +Z). */
const BACK = [0, 0, -1] as const;
const FORWARD = [0, 0, 1] as const;
const KNEE_MAX = 2.4;
const ELBOW_MAX = 2.5;

/** The ragdoll of the humanoid skeleton (the MPFB game-engine rig): twelve bodies. */
export const HUMANOID_RAGDOLL: RagdollProfile = {
  parts: [
    { name: "pelvis", from: "pelvis", to: "spine_01", radius: 0.13, mass: 14 },
    { name: "belly", from: "spine_01", to: "spine_03", radius: 0.13, mass: 10, parent: "pelvis", joint: { kind: "ball", swing: 0.35, twist: 0.25 } },
    { name: "chest", from: "spine_03", to: "neck_01", radius: 0.15, mass: 16, parent: "belly", joint: { kind: "ball", swing: 0.35, twist: 0.25 } },
    { name: "head", from: "neck_01", to: "socket_head", radius: 0.11, mass: 5, parent: "chest", joint: { kind: "ball", swing: 0.6, twist: 0.7 } },
    { name: "upper arm left", from: "upperarm_l", to: "lowerarm_l", radius: 0.05, mass: 2.5, parent: "chest", joint: { kind: "ball", swing: 1.3, twist: 0.9 } },
    { name: "forearm left", from: "lowerarm_l", to: "socket_hand_l", radius: 0.045, mass: 2, parent: "upper arm left", joint: { kind: "hinge", bend: FORWARD, max: ELBOW_MAX } },
    { name: "upper arm right", from: "upperarm_r", to: "lowerarm_r", radius: 0.05, mass: 2.5, parent: "chest", joint: { kind: "ball", swing: 1.3, twist: 0.9 } },
    { name: "forearm right", from: "lowerarm_r", to: "socket_hand_r", radius: 0.045, mass: 2, parent: "upper arm right", joint: { kind: "hinge", bend: FORWARD, max: ELBOW_MAX } },
    { name: "thigh left", from: "thigh_l", to: "calf_l", radius: 0.075, mass: 8, parent: "pelvis", joint: { kind: "ball", swing: 1, twist: 0.4 } },
    { name: "shin left", from: "calf_l", to: "foot_l", radius: 0.06, mass: 5, parent: "thigh left", joint: { kind: "hinge", bend: BACK, max: KNEE_MAX } },
    { name: "thigh right", from: "thigh_r", to: "calf_r", radius: 0.075, mass: 8, parent: "pelvis", joint: { kind: "ball", swing: 1, twist: 0.4 } },
    { name: "shin right", from: "calf_r", to: "foot_r", radius: 0.06, mass: 5, parent: "thigh right", joint: { kind: "hinge", bend: BACK, max: KNEE_MAX } },
  ],
};
