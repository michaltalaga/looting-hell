import type { Point } from "../../../domain/battle/point";
import type { Vector3 } from "../../space/vector3";
import type { BearerOf } from "../../components/bearers";
import { Bearers } from "../../components/bearers";
import type { Spillage } from "../fighterFigure";

/**
 * What somebody or something in a battle may bring into what goes on between them, by name, each with what is said of it.
 * It says only what its bearer is like at this moment, never what comes of it: that is up to the system that looks for it.
 * All of it is only for show, and the rules know none of it.
 */
export interface BattleComponents {
  /** It gives light: from where, in which colour, and how far that reaches, in metres. */
  readonly shines: { readonly at: Vector3; readonly colour: string; readonly reach: number };
  /** Flames rise here, from a fire so many metres wide. */
  readonly burns: { readonly at: Vector3; readonly width: number };
  /** Light that falls on them shows. Where their middle is. */
  readonly catchesLight: { readonly at: Vector3 };
  /** A lamp or a fire lights them, from a system: where they are, which way it is from there, its colour, and how strong it is, from 0 to 1. */
  readonly lit: { readonly at: Vector3; readonly toward: Vector3; readonly colour: string; readonly strength: number };
  /** What lies here comes off on the feet of whoever steps in it: what, where, and how far round that. */
  readonly stains: { readonly of: Spillage; readonly at: Point; readonly wide: number };
  /** They go over the ground on feet. */
  readonly treads: { readonly at: Point };
  /** They have stepped in something, from a system: what is on their feet, and how many more steps leave a print. */
  readonly bloodyFeet: { readonly of: Spillage; readonly prints: number };
}

export type InBattle = BearerOf<BattleComponents>;

/** Who and what has components in a battle at this moment. */
export class BattleBearers extends Bearers<BattleComponents, InBattle> {}

/** A system of a battle: once a frame it looks for whoever has the components it is about, and gives them, or takes from them, what comes of that. It draws nothing. */
export interface BattleSystem {
  /** This many seconds after the last time. */
  follow(bearers: BattleBearers, seconds: number): void;
}
