import type { LiquidKind } from "../../../../domain/model/battlefield";

/** How a liquid looks in smooth 3D. Colours are as they are seen in white light. */
export interface LiquidLook {
  /** Where it is deep, and where light still gets through it. */
  readonly deep: string;
  readonly shallow: string;
  /** What gathers along its shores and over shallows, and the threads of thicker stuff that drift on it. */
  readonly froth: string;
  readonly scum: string;
  /** How much froth and scum it has, from 0 to 1. */
  readonly frothy: number;
  readonly scummy: number;
  /** How murky it is: at a depth of 1 / this, in metres, the ground is about two thirds hidden. */
  readonly murk: number;
  /** How fast it runs in the middle of a stream, in metres a second, and how high its waves are. */
  readonly speed: number;
  readonly choppy: number;
  /** How rough its surface is, from 0, a mirror, to 1. */
  readonly rough: number;
  /** How much it mirrors of the fire in hell's sky, from 0 to 1. */
  readonly mirrorsGlow: number;
}

export const LIQUID_LOOKS: Readonly<Record<LiquidKind, LiquidLook>> = {
  water: { deep: "#10191b", shallow: "#3f4640", froth: "#a4aaa2", scum: "#26322b", frothy: 0.55, scummy: 0.4, murk: 9, speed: 0.55, choppy: 0.75, rough: 0.16, mirrorsGlow: 1 },
  // Full of silt, with scum on it. A clearer mirror of the red sky would make it look like blood.
  "dirty-water": { deep: "#333f34", shallow: "#807f68", froth: "#c9bfa0", scum: "#454731", frothy: 0.5, scummy: 0.5, murk: 13, speed: 0.5, choppy: 0.85, rough: 0.14, mirrorsGlow: 0.15 },
  // Thick: it hides the ground sooner, runs slower and clots.
  blood: { deep: "#3e0a08", shallow: "#701a12", froth: "#b0604c", scum: "#240806", frothy: 0.55, scummy: 0.6, murk: 15, speed: 0.4, choppy: 0.7, rough: 0.2, mirrorsGlow: 1 },
  pitch: { deep: "#070507", shallow: "#0d0a0c", froth: "#2a2224", scum: "#030203", frothy: 0.15, scummy: 0.5, murk: 90, speed: 0.12, choppy: 0.4, rough: 0.14, mirrorsGlow: 1 },
};
