import { layRoad } from "../camp/road/roadPlan";
import type { RoadPlan } from "../camp/road/roadPlan";
import { FIRST_ROW } from "./lineUp";

/** From the first row back to the gate the ground climbs this much, so that nobody hides whoever stands behind them. */
const CLIMB = 0.1;

/** The road's end before the gate of Hell, with nothing built by it: level where the fallen lie, then climbing to the gate. */
export function gateGround(): RoadPlan {
  const plan = layRoad([]);
  const rise = (z: number) => Math.max(0, Math.min(z, plan.gate.z) - FIRST_ROW) * CLIMB;
  const hill = (at: { readonly x: number; readonly z: number }) => plan.heightAt(at) - plan.heightAt({ x: 0, z: at.z });
  return { ...plan, heightAt: (at) => rise(at.z) + hill(at) };
}
