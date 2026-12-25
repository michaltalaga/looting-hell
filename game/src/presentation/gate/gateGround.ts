import { GATE_FOOT, layRoad } from "../camp/road/roadPlan";
import type { RoadPlan } from "../camp/road/roadPlan";

/** Where whoever is nearest the viewer stands or lies, up the road before the gate of Hell, in metres. */
export const FIRST_ROW = 38;
/** The ground is level this far behind the first row, in metres: enough for two rows of the fallen to lie flat on it. */
const LEVEL = 2.4;
/** From there back to the gate it climbs this much, so that nobody hides whoever stands behind them. */
const CLIMB = 0.1;

/** The road's end before the gate of Hell, with nothing built by it: level where the first row is, then climbing to the gate. */
export function gateGround(): RoadPlan {
  const plan = layRoad([]);
  const rise = (z: number) => Math.max(0, Math.min(z, GATE_FOOT) - FIRST_ROW - LEVEL) * CLIMB;
  const hill = (at: { readonly x: number; readonly z: number }) => plan.heightAt(at) - plan.heightAt({ x: 0, z: at.z });
  return { ...plan, heightAt: (at) => rise(at.z) + hill(at) };
}
