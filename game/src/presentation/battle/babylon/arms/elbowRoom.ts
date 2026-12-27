import { Matrix, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Skeleton, TransformNode } from "@babylonjs/core";
import { shareOf, within } from "../../../../domain/shares";
import type { Rest } from "../lyingDown";
import { Arm } from "./arm";
import type { Bend } from "./arm";
import { BodySurface } from "./bodySurface";
import { beyondReach } from "./largeHands";
import { OtherHand } from "./otherHand";
import type { Holding } from "./otherHand";
import { movedBy, skinOf } from "./skin";
import type { SkinPoint } from "./skin";

/** The right hand first: what takes both hangs from it. */
const SIDES = ["r", "l"] as const;
/** The bones whose flesh and sleeves are an arm's or the head's, and not the body's that an arm may sink into. */
const NOT_BODY = /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky|socket|neck|head)(_|$)/;
/** Where along the upper arm and the forearm it is looked whether they are in the body, from 0 to 1: at the armpit they always touch. */
const UPPER_ARM = [0.7];
const FOREARM = [0, 0.35, 0.7, 1];
/** How far round such a place an arm's thickness is measured, as a share of the bone's length. */
const AROUND = 0.15;
/** The share of the skin and sleeve there that is no further out than an arm is taken to be thick: the rest are folds and rags. */
const MOST = 0.7;
/** How often an arm is moved a little further at most, and how little is too little to go on for, in metres. */
const TRIES = 5;
const LITTLE = 0.002;
/** The share of a point of skin that bones must move for it to be theirs. */
const THEIRS = 0.65;
/** A hand this near to the line of what the other one holds holds it too; one this far off doesn't, in metres. */
const HOLDS_TOO = 0.04;
const HOLDS_NOT = 0.1;
/** An arrow lies on a bow while it goes by this near to the hand that holds that bow, above it, and doesn't this far from it, in metres. */
const LIES_ON = 0.07;
const LIES_BESIDE = 0.12;
/** Arms are folded once each wrist is this far past the other, and no further from it than this; this far off they aren't, in metres. */
const FOLDED_PAST = 0.05;
const FOLDED_NEAR = 0.2;
const FOLDED_NOT = 0.3;
/** The share of its length that a folded arm reaches over at most: it is pressed into the clothes rather than stretched out over them. */
const BENT = 0.85;

/** How thick an arm is at each place it is looked at, from its bone's middle, in metres. */
interface Thickness {
  readonly upper: readonly number[];
  readonly forearm: readonly number[];
  readonly fist: number;
}

/** An arm and what is known of it as it is modelled. */
interface Measured {
  readonly arm: Arm;
  readonly thick: Thickness;
  readonly hand: TransformNode;
  /** The middle of its closed hand, in the hand's own axes. */
  readonly fist: Vector3;
  /** How much further that is than moves have it, in the same axes. */
  readonly beyond: Vector3;
  /** Where what it holds is, which may slide through the hand or fall out of it. */
  readonly holds: TransformNode;
}

/**
 * Measures a body as it is modelled and dressed; the function it gives moves its arms out of its flesh and clothes, as it
 * is held at that moment. Moves are made for one slim body wearing nothing, so a stouter or thickly dressed one would have
 * its hands and forearms, and the shafts of what it holds, in its belly and skirts. It is measured on the model itself, so
 * a new body, garment or move needs nothing said about it. What both hands hold moves with both, and what hangs from one
 * hand's bone while the other hand holds it, with that other one.
 */
export function elbowRoomOf(skeleton: Skeleton, meshes: readonly AbstractMesh[]): (rest: Rest) => void {
  const skin = skinOf(meshes);
  const arms = SIDES.flatMap((side) => armOf(skeleton, skin, side) ?? []);
  if (arms.length === 0) return () => {};
  const surface = new BodySurface(skin.filter((point) => movedBy(point, NOT_BODY) < 1 - THEIRS));
  const otherHand = new OtherHand();
  return (rest) => {
    otherHand.letBack();
    for (const { arm } of arms) arm.letBack();
    // Folded arms stay as far past each other as moves have them, however large their hands are.
    const folded = foldedBy(arms.map(({ arm }) => arm.held), arms.map(({ arm }) => arm.shoulder));
    for (const each of arms) drawIn(each, 1 - folded);
    surface.bend();
    const [before, places] = [arms.map(holdingOf), arms.map(({ holds }) => holds.getAbsolutePosition().clone())];
    if (makeRoom(arms, folded, (place, thick) => outOf(rest, place, thick, surface.push(place, thick)))) otherHand.follow(before, places, arms.map(holdingOf));
  };
}

/** Brings a hand larger than moves have it nearer, all or a share of what it takes for the middle of it to be where they have it: on what it holds. */
function drawIn({ arm, hand, beyond }: Measured, share: number): void {
  if (beyond.lengthSquared() * share === 0) return;
  const { elbow, wrist } = arm.held;
  arm.bendTo(arm.within({ elbow, wrist: wrist.subtract(Vector3.TransformNormal(beyond, hand.getWorldMatrix()).scaleInPlace(share)) }));
}

const fistOf = ({ hand, fist }: Measured): Vector3 => Vector3.TransformCoordinates(fist, hand.getWorldMatrix());
const holdingOf = (arm: Measured): Holding => ({ fist: fistOf(arm), holds: arm.holds });

/** One of a body's arms, measured as it is modelled; null for a body that has none. */
function armOf(skeleton: Skeleton, skin: readonly SkinPoint[], side: string): Measured | null {
  const boneOf = (name: string) => {
    const bone = skeleton.bones.find((each) => each.name === `${name}_${side}`);
    const node = bone?.getTransformNode();
    return bone && node ? { node, toBone: bone.getAbsoluteInverseBindMatrix(), at: Matrix.Invert(bone.getAbsoluteInverseBindMatrix()).getTranslation() } : null;
  };
  const [upper, lower, hand, socket] = [boneOf("upperarm"), boneOf("lowerarm"), boneOf("hand"), boneOf("socket_hand")];
  if (!upper || !lower || !hand || !socket) return null;
  const movedMostlyBy = (bones: RegExp) => skin.filter((point) => movedBy(point, bones) >= THEIRS).map(({ at }) => at);
  const fist = Vector3.TransformCoordinates(socket.at, hand.toBone);
  const [sleeve, palm] = [movedMostlyBy(new RegExp(`^(upperarm|lowerarm|hand)_${side}$`)), movedMostlyBy(new RegExp(`^hand_${side}$`))];
  return {
    arm: new Arm(upper.node, lower.node, hand.node),
    hand: hand.node,
    fist,
    beyond: beyondReach(hand.node, fist),
    holds: socket.node,
    thick: {
      upper: UPPER_ARM.map((share) => thickAt(sleeve, upper.at, lower.at, share)),
      forearm: FOREARM.map((share) => thickAt(sleeve, lower.at, hand.at, share)),
      fist: mostOf(palm.map((point) => offLine(point, hand.at, socket.at).off)),
    },
  };
}

/** How far and which way a place of an arm this thick has to go to be out of what it is in. */
type Push = (place: Vector3, thick: number) => Vector3;

/** The same push, but up as far as it takes for the arm to be on what the body lies on, not in it. */
function outOf({ high, share }: Rest, place: Vector3, thick: number, push: Vector3): Vector3 {
  const inIt = high + thick - (place.y + push.y);
  return new Vector3(push.x, push.y + Math.max(0, inIt) * share, push.z);
}

/** Moves arms, folded this far, out of the body, a little further as long as any part of them is in it, and says whether any had to go. Folded arms go as one, or one would go through the other. */
function makeRoom(arms: readonly Measured[], folded: number, push: Push): boolean {
  const before = arms.map(({ arm }) => arm.held);
  const fists = arms.map(({ hand, fist }) => Vector3.TransformNormal(fist, hand.getWorldMatrix()));
  const { way: drawnAlong, share: drawn } = drawnBow(arms);
  const together = Math.max(holdTogether(arms), drawn);
  let bends = before;
  let moved = false;
  for (let tries = 0; tries < TRIES; tries += 1) {
    const last = bends;
    const pushes = arms.map(({ arm, thick }, index) => pushOn(arm.shoulder, last[index] as Bend, fists[index] as Vector3, thick, push, folded));
    const shared = blend(pushes.map(({ wrist }) => wrist));
    // A bow is drawn as far as it was.
    const kept = (out: Vector3) => out.subtract(drawnAlong.scale(Vector3.Dot(out, drawnAlong) * drawn));
    const next = arms.map(({ arm }, index) => {
      const [bend, push] = [last[index] as Bend, pushes[index] as Bend];
      return arm.within({ elbow: bend.elbow.add(push.elbow), wrist: bend.wrist.add(kept(Vector3.Lerp(push.wrist, shared, Math.max(together, folded)))) }, 1 - folded * (1 - BENT));
    });
    if (next.every((bend, index) => apart(bend, last[index] as Bend) < LITTLE)) break;
    bends = next;
    moved = true;
  }
  if (!moved) return false;
  const [right, left] = arms;
  if (right && left) {
    // The hand that goes along with the other goes as far as that one got.
    const got = (bends[0] as Bend).wrist.subtract((before[0] as Bend).wrist);
    const [own, bend] = [(before[1] as Bend).wrist, bends[1] as Bend];
    bends = [bends[0] as Bend, left.arm.within({ elbow: bend.elbow, wrist: Vector3.Lerp(bend.wrist, own.add(got), together) })];
  }
  for (const [index, { arm }] of arms.entries()) arm.bendTo(bends[index] as Bend);
  return true;
}

/** How far an elbow or a wrist went from one bend to another, whichever went further. */
function apart(one: Bend, other: Bend): number {
  return Math.max(Vector3.Distance(one.elbow, other.elbow), Vector3.Distance(one.wrist, other.wrist));
}

/** How far an arm's elbow and wrist must move for its parts to come out of the body. */
function pushOn(shoulder: Vector3, { elbow, wrist }: Bend, fist: Vector3, thick: Thickness, push: Push, folded: number): Bend {
  const upper = UPPER_ARM.map((share, place) => push(Vector3.Lerp(shoulder, elbow, share), thick.upper[place] ?? 0).scaleInPlace(1 / share));
  const forearm = FOREARM.map((share, place) => {
    // Its two ends share the way it has to go, the nearer one going further.
    const out = push(Vector3.Lerp(elbow, wrist, share), thick.forearm[place] ?? 0).scaleInPlace(1 / (share ** 2 + (1 - share) ** 2));
    return { elbow: out.scale(1 - share), wrist: out.scale(share < 0.5 ? share * (1 - folded) : share) };
  });
  const hand = push(wrist.add(fist), thick.fist);
  return { elbow: blend([...upper, ...forearm.map(({ elbow: out }) => out)]), wrist: blend([...forearm.map(({ wrist: out }) => out), hand]) };
}

/** One push out of several, most like the strongest: as they change bit by bit, so does it. */
function blend(pushes: readonly Vector3[]): Vector3 {
  const all = pushes.reduce((sum, push) => sum + push.length(), 0);
  return all === 0 ? new Vector3() : pushes.reduce((sum, push) => sum.addInPlace(push.scale(push.length() / all)), new Vector3());
}

/** How far both hands hold the same thing, from 0 to 1: whether what the right one holds goes through the left one too. */
function holdTogether([right, left]: readonly Measured[]): number {
  if (!right || !left) return 0;
  const held = right.holds.getWorldMatrix();
  const along = Vector3.TransformNormal(Vector3.Up(), held).normalize();
  const off = Math.max(...[right, left].map((arm) => {
    const to = fistOf(arm).subtractInPlace(held.getTranslation());
    return to.subtract(along.scale(Vector3.Dot(to, along))).length();
  }));
  return shareOf(off, HOLDS_NOT, HOLDS_TOO);
}

/** Which way an arrow points that one hand holds and that lies on the bow in the other one, and how far it does, from 0 to 1. Each of the two hangs from the bone of the hand that doesn't hold it. */
function drawnBow([right, left]: readonly Measured[]): { readonly way: Vector3; readonly share: number } {
  if (!right || !left) return { way: Vector3.Zero(), share: 0 };
  const [shoots, holds] = [right, left].map(fistOf) as [Vector3, Vector3];
  const [bow, arrow] = [right.holds.getAbsolutePosition(), left.holds];
  const way = Vector3.TransformNormal(Vector3.Up(), arrow.getWorldMatrix()).normalize();
  const to = holds.subtract(arrow.getAbsolutePosition());
  const beside = to.subtract(way.scale(Vector3.Dot(to, way))).length();
  const isThere = shareOf(Vector3.Distance(arrow.getAbsolutePosition(), shoots), HOLDS_NOT, HOLDS_TOO) * shareOf(Vector3.Distance(bow, holds), HOLDS_NOT, HOLDS_TOO);
  return { way, share: isThere * shareOf(beside, LIES_BESIDE, LIES_ON) };
}

/** How far the arms are folded, from 0 to 1: each wrist past the other one, and near it. */
function foldedBy([right, left]: readonly Bend[], [rightShoulder, leftShoulder]: readonly Vector3[]): number {
  if (!right || !left || !rightShoulder || !leftShoulder) return 0;
  const between = left.wrist.subtract(right.wrist);
  const past = -Vector3.Dot(between, leftShoulder.subtract(rightShoulder).normalize());
  return shareOf(past, 0, FOLDED_PAST) * shareOf(between.length(), FOLDED_NOT, FOLDED_NEAR);
}

/** How far from a bone the skin is this far along it. */
function thickAt(skin: readonly Vector3[], from: Vector3, to: Vector3, share: number): number {
  return mostOf(skin.map((point) => offLine(point, from, to)).filter(({ along }) => Math.abs(along - share) < AROUND).map(({ off }) => off));
}

/** How far along a line from one place to another a point is, 1 being its end, and how far off it. */
function offLine(point: Vector3, from: Vector3, to: Vector3): { readonly along: number; readonly off: number } {
  const line = to.subtract(from);
  const along = Vector3.Dot(point.subtract(from), line) / line.lengthSquared();
  return { along, off: Vector3.Distance(point, Vector3.Lerp(from, to, within(along))) };
}

/** What most of these distances are within; 0 for none. */
function mostOf(distances: readonly number[]): number {
  return distances.toSorted((one, other) => one - other)[Math.floor(distances.length * MOST)] ?? 0;
}
