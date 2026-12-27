import type { FighterFigure } from "../battle/fighterFigure";
import type { CampPictures, PictureRoom, PictureSize } from "./campScene";
import { fighterPictureName, relicPictureName } from "./pictureNames";
import type { CampLook, Likeness } from "./road/campLook";

/** Takes a picture of a model whenever it is told to; `room` is the place it is made for, where it is made for one. */
export interface PictureTaker {
  fighter(look: CampLook, fighter: Likeness, wounded: boolean, room: PictureSize | null): Promise<string | null>;
  relic(look: CampLook, lootId: string, room: PictureSize | null): Promise<string | null>;
  /** Puts away what it takes them with, as no more are wanted for now. */
  rest(): void;
}

/** Takes a portrait of a figure, its head and shoulders, whenever it is told to. */
export interface PortraitTaker {
  portrait(figure: FighterFigure): Promise<string | null>;
}

/** Whether one picture serves every place it is shown in, made smaller there, or each is taken for places of one size, as pixel art must be for its pixels to stay whole. */
export type PictureFit = "one for all" | "made to fit";

/**
 * Pictures kept once taken, and taken by something loaded only when the first is asked for. They are taken one at a
 * time, so the page stays quick meanwhile, and only while somebody still waits for them: a player gone on to a battle
 * has the graphics card to it alone. A picture that can't be taken, as in a browser that draws no 3D, is null.
 */
export class KeptPictures implements CampPictures {
  private readonly load: () => Promise<PictureTaker>;
  private readonly fit: PictureFit;
  private readonly kept = new Map<string, Promise<string | null>>();
  /** Who asked for each picture whose turn hasn't come yet. */
  private readonly waiting = new Map<string, PictureRoom[]>();
  private last: Promise<unknown> = Promise.resolve();
  private taker: Promise<PictureTaker> | null = null;

  constructor(load: () => Promise<PictureTaker>, fit: PictureFit = "one for all") {
    this.load = load;
    this.fit = fit;
  }

  fighter(look: CampLook, fighter: Likeness, wounded: boolean, room: PictureRoom): Promise<string | null> {
    const name = fighterPictureName(look, fighter, wounded);
    return name === null ? Promise.resolve(null) : this.fitted(name, room, (taker, size) => taker.fighter(look, fighter, wounded, size));
  }

  relic(look: CampLook, lootId: string, room: PictureRoom): Promise<string | null> {
    const name = relicPictureName(look, lootId);
    return name === null ? Promise.resolve(null) : this.fitted(name, room, (taker, size) => taker.relic(look, lootId, size));
  }

  private async fitted(key: string, room: PictureRoom, take: (taker: PictureTaker, size: PictureSize | null) => Promise<string | null>): Promise<string | null> {
    if (this.fit === "one for all") return this.once(key, room, (taker) => take(taker, null));
    const size = await room.laidOut();
    return this.once(`${key} ${size.width}x${size.height}`, room, (taker) => take(taker, size));
  }

  private once(key: string, room: PictureRoom, take: (taker: PictureTaker) => Promise<string | null>): Promise<string | null> {
    const found = this.kept.get(key);
    if (found) {
      this.waiting.get(key)?.push(room);
      return found;
    }
    this.waiting.set(key, [room]);
    const picture = this.last.then(() => this.takeIfWanted(key, take));
    this.last = picture;
    this.kept.set(key, picture);
    return picture;
  }

  private async takeIfWanted(key: string, take: (taker: PictureTaker) => Promise<string | null>): Promise<string | null> {
    const isWanted = () => this.waiting.get(key)?.some((room) => room.isWanted()) ?? false;
    try {
      const taker = isWanted() ? await (this.taker ??= this.load()) : null;
      // Loading takes a while too, and the player may be gone by then.
      if (taker && isWanted()) return await take(taker);
      this.kept.delete(key);
    } catch (error) {
      console.warn(`No picture could be taken of ${key}`, error);
    } finally {
      this.waiting.delete(key);
      if (this.waiting.size === 0) void this.taker?.then((taker) => taker.rest(), () => undefined);
    }
    return null;
  }
}
