import type { Matrix } from "../../space/matrix";
import type { Left, Stance } from "../onFoot/performer";
import type { CampFigure } from "../road/campLook";
import type { Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import { standsAt } from "./laidDown";

/** Someone in the camp: how they look, what they do and where. */
export interface CastMember {
  readonly id: string;
  readonly figure: CampFigure;
  readonly pose: Pose;
  readonly x: number;
  readonly z: number;
  readonly turn: number;
  /** How high the ground is there. */
  readonly height: number;
  /** Whether what they do flows into what they do next, and shows what is laid over it, instead of changing at once. It is worked out for them every frame, so only for whoever needs it. */
  readonly flows?: boolean;
  /** How much of the light that falls on them they show, from 0 to 1; all of it when left out. */
  readonly lit?: number;
  /** Where they stand, or would stand, to take up what they hold: it lies on the ground before them there, and how far it is on its way there from their hands, from 0 to 1. */
  readonly putDown?: Standing & { readonly height: number; readonly share: number };
  /** Where they left what they hold: it is there now, not in their hands. */
  readonly left?: Left & { readonly height: number };
  /** The ladder they are on, or whose loft they are on. */
  readonly loft?: Stance["loft"];
  /** Where what they bear stands upright, or lies, and how far it is on its way there from their hands, from 0 to 1. */
  readonly setUp?: Standing & { readonly height: number; readonly share: number };
  /** Where what they bring is to stand, and how far it is on its way there. */
  readonly setIn?: Stance["setIn"];
  /** Where the end of the long shovel they bear is to be, and how nearly it is there. */
  readonly reaches?: Stance["reaches"];
}

/** Somebody who is so now, as the band is shown, on ground so high. */
export function castAs({ putDown, left, setUp, ...held }: Stance, heightAt: (at: Standing) => number): Omit<CastMember, "id" | "figure"> {
  const onGround = <At extends Standing>(at: At) => ({ ...at, height: heightAt(at) });
  return { ...held, height: heightAt(held.hangsOver ? { ...held, ...held.hangsOver } : held), ...(putDown && { putDown: onGround(putDown) }), ...(left && { left: onGround(left) }), ...(setUp && { setUp: { ...onGround(setUp), height: heightAt(setUp) - (setUp.deep ?? 0) } }) };
}

/** Where somebody is who stands, sits or lies where they are said to. */
export const onTheGround = ({ x, z, turn, height, pose }: Pick<CastMember, "x" | "z" | "turn" | "height" | "pose">): Matrix => standsAt({ x, z, turn, height: height + pose.raised });
