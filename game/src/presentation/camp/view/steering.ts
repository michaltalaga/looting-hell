import type { Unsubscribe } from "../../../domain/ports/eventBus";
import type { Spot } from "../../space/spot";
import { Vector3 } from "../../space/vector3";
import { HeldKeys, SHOWS_MORE } from "../../ui/heldKeys";
import type { Dragged, SteeredOver } from "../../ui/steering";
import type { View } from "../../ui/view";
import type { CampListener, Steered } from "../campMoments";
import { buildingOf } from "../campScene";
import { eyesOver } from "../road/campView";
import type { CampStage } from "../stage/campStage";
import type { Pickable } from "./pickables";
import { pointOf } from "./pictureParts";

/** Whoever goes up to a fighter, a grave or the place to hire at looks at them so high, in metres. */
const MIDDLE = 1;
/** How fast held keys move the viewer: over the ground, in a second, this share of how far off what they look at is; to the sides, in radians a second; and nearer, in notches of a wheel a second. */
const BY_KEYS = { move: 0.8, turn: 1.2, nearer: 5 } as const;

/** What steering needs of the camp around it. */
export interface SteeringHost {
  /** What the camp is seen in, over which the mouse steers. */
  readonly view: View;
  readonly stage: () => CampStage | null;
  /** What is pointed at, of what can be picked. */
  readonly pointed: () => Pickable | null;
  /** Whether the viewer is as near as can be to what they came up to, as before the missions they read. */
  readonly isUpClose: () => boolean;
  /** Called once the player has moved the viewer by hand. */
  readonly steered: () => void;
  /** Any key was pressed that steers nothing; says whether something came of that. */
  readonly keyed: () => boolean;
  readonly hear: CampListener;
}

/** The player moves the viewer about the camp by hand: drags the ground along, goes up to what they point at with the wheel, or straight up and down with it and Ctrl held, looks round with another button, or does all that by keys. */
export class Steering {
  private readonly host: SteeringHost;
  private readonly keys = new HeldKeys();
  private readonly dragged: Dragged;
  /** What the mouse steers over, and what ends that. */
  private readonly over = new Map<SteeredOver, Unsubscribe>();
  private readonly stopKeys: Unsubscribe;
  /** What the viewer goes up to with the wheel, for as long as the pointer stays where it was: on the way it is seen elsewhere. */
  private goal: { readonly pointer: Spot; readonly spot: Vector3 | null } | null = null;

  constructor(host: SteeringHost) {
    this.host = host;
    const { view } = host;
    this.dragged = {
      drag: (right, down, from) => this.steer("moves", ({ camera }) => camera.drag(right, down, pointOf(view, from), view.size.height)),
      nearer: (notches, to) => {
        const goal = notches > 0 ? this.goalAt(to) : null;
        this.goNearer(notches, goal?.spot ?? null);
        this.goal = goal;
      },
      look: (turn, tilt) => this.steer("looksRound", ({ camera }) => camera.look(turn, tilt)),
    };
    this.steerOver(view);
    this.stopKeys = view.hearKeys(this.keys, { holdable: () => [SHOWS_MORE], pressed: () => host.keyed() });
  }

  /** Has the mouse steer over this from now on too, such as over something laid over the picture. */
  steerOver(over: SteeredOver): void {
    if (!this.over.has(over)) this.over.set(over, over.steer(this.dragged, { rising: { begins: () => true, rise: (notches) => this.steer("rises", ({ camera }) => camera.raise(notches)) } }));
  }

  /** Whether the player asks, by a key held, to see everything that can be picked. */
  get asksForMore(): boolean {
    return this.keys.isHeld(SHOWS_MORE);
  }

  /** What was typed on another screen was not meant for the camp. */
  letGoOfKeys(): void {
    this.keys.letGoOfAll();
  }

  /** The viewer goes up to nothing any more. */
  forgetGoal(): void {
    this.goal = null;
  }

  dispose(): void {
    for (const stop of [...this.over.values(), this.stopKeys]) stop();
  }

  /** Moves the viewer by the keys held for so many seconds. */
  goByKeys(seconds: number): void {
    const move = this.keys.takeMove();
    if (!move) return;
    const { right, forward, turn, zoom } = move;
    if (right !== 0 || forward !== 0) {
      this.steer("moves", ({ camera }) => {
        const { level, high } = eyesOver(camera.bound);
        const metres = BY_KEYS.move * Math.hypot(level, high) * seconds;
        camera.move(right * metres, forward * metres);
      });
    }
    if (turn !== 0) this.steer("looksRound", ({ camera }) => camera.look(-turn * BY_KEYS.turn * seconds, 0));
    if (zoom !== 0) this.goNearer(zoom * BY_KEYS.nearer * seconds, null);
  }

  private goNearer(notches: number, to: Vector3 | null): void {
    if (notches > 0 && this.host.isUpClose()) return;
    this.steer("nears", ({ camera }) => camera.nearer(notches, to));
  }

  private steer(how: Steered, move: (stage: CampStage) => void): void {
    const stage = this.host.stage();
    if (!stage) return;
    this.forgetGoal();
    move(stage);
    this.host.steered();
    this.host.hear({ type: "steered", how });
  }

  /** What is pointed at, for as long as the pointer stays there: what comes under it on the way is something else. */
  private goalAt(pointer: Spot): NonNullable<Steering["goal"]> {
    if (this.goal && this.goal.pointer.x === pointer.x && this.goal.pointer.y === pointer.y) return this.goal;
    return { pointer, spot: this.spotAt(pointer) };
  }

  /** What is seen at a place in the window: whoever stands there, or the nearest of all that does, but not the ground seen through a building. */
  private spotAt(pointer: Spot): Vector3 | null {
    const [stage, pointed] = [this.host.stage(), this.host.pointed()];
    const building = pointed && buildingOf(pointed.target);
    if (pointed && building === null) return pointed.at.add(new Vector3(0, MIDDLE, 0));
    const seen = stage?.outlines.firstSeen(stage.camera.rayThrough(pointOf(this.host.view, pointer))) ?? null;
    if (!pointed || building === null || pointed.isPart) return seen;
    const isOfIt = seen !== null && Math.hypot(seen.x - pointed.at.x, seen.z - pointed.at.z) < pointed.ring / 2;
    if (isOfIt) return seen;
    const top = stage?.sites.topOf(building) ?? pointed.at.y;
    return new Vector3(pointed.at.x, (pointed.at.y + top) / 2, pointed.at.z);
  }
}
