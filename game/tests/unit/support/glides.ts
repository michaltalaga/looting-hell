import { goesOf } from "../../../src/presentation/camp/onFoot/walking";
import type { Goes } from "../../../src/presentation/camp/onFoot/carrying/deed";
import type { Walker } from "../../../src/presentation/camp/onFoot/walking";
import { glideAlong } from "../../../src/presentation/figures/footwork";

const headingOf = (turn: number) => ((180 - turn) * Math.PI) / 180;

/** Whoever goes anywhere glides there, in tests that need no moves of anybody's. */
export const glides: Walker = (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: headingOf(from.turn) }, way, { rounds, heading: headingOf(turn), past })];

/** Goes past some places to the last of them so. */
export const glidesOn: Goes = goesOf(glides, "somebody");
