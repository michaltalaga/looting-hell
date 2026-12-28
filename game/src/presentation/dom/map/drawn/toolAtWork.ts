import type { Spot } from "../../../space/spot";
import type { HeldTool } from "./heldTool";
import type { Work } from "./work";

/** Seconds a tool is on its way to where its work begins, and on its way off again. */
export const COMING = 0.7;
export const LEAVING = 0.6;
/** It comes from, and leaves for, this far off beside the spot it works at, in the picture's points. */
const OFF: Spot = { x: 230, y: -330 };

/** What is heard of a tool: this, every so many seconds that it is on the map. */
export interface ToolSound {
  readonly every: number;
  readonly play: () => void;
}

/** A tool that comes, does its work and is gone again. */
export class ToolAtWork {
  private readonly tool: HeldTool;
  private readonly work: Work;
  private readonly sound: ToolSound;
  private heardAt = Number.NEGATIVE_INFINITY;
  private last: Spot | null = null;

  constructor(tool: HeldTool, work: Work, sound: ToolSound) {
    this.tool = tool;
    this.work = work;
    this.sound = sound;
  }

  /** Has it where it belongs when its work has gone on for so many seconds, less than none before that begins, and so many after it was led there last. */
  lead(seconds: number, passed: number): void {
    const { takes } = this.work;
    if (seconds < -COMING) return;
    const spot = seconds < takes ? this.work.spotAt(Math.max(0, seconds)) : null;
    if (spot) {
      this.last = spot;
      this.goTo(spot, Math.min(1, 1 + seconds / COMING), spot.lifted, passed);
      if (seconds >= 0 && !spot.lifted) this.isHeard(seconds);
    } else if (seconds >= takes && this.last) this.goTo(this.last, Math.max(0, 1 - (seconds - takes) / LEAVING), true, passed);
  }

  /** `there`: how much of its way to this spot it has come. */
  private goTo({ x, y }: Spot, there: number, lifted: boolean, passed: number): void {
    this.tool.follow({ x: x + OFF.x * (1 - there), y: y + OFF.y * (1 - there), lifted: lifted || there < 1 }, passed, there);
  }

  private isHeard(seconds: number): void {
    if (seconds - this.heardAt < this.sound.every) return;
    this.heardAt = seconds;
    this.sound.play();
  }
}
