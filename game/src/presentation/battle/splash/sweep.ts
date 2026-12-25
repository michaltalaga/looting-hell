import type { Sight } from "../boardSight";

/** The camera's way from one sight to another, by share: slow at both ends and quick between them, its speed changing smoothly; still before 0 and after 1. */
export function sweep(from: Sight, to: Sight, share: number): Sight {
  const way = eased(share);
  // Exactly there, whatever rounding does on the way.
  if (way === 1) return to;
  const mixed = (one: number, other: number) => one + (other - one) * way;
  return {
    aim: { x: mixed(from.aim.x, to.aim.x), z: mixed(from.aim.z, to.aim.z) },
    yaw: mixed(from.yaw, to.yaw),
    pitch: mixed(from.pitch, to.pitch),
    // The nearness goes by equal factors, so the zoom looks even.
    metresHigh: from.metresHigh * (to.metresHigh / from.metresHigh) ** way,
  };
}

function eased(share: number): number {
  const t = Math.min(1, Math.max(0, share));
  return t * t * t * (t * (t * 6 - 15) + 10);
}
