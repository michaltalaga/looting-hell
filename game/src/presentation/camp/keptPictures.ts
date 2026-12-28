import type { PictureStore } from "../../domain/ports/pictureStore";
import type { FighterFigure } from "../battle/fighterFigure";
import type { Canvas, PictureRoom, PictureSize, Turntable } from "../ui/piece";
import type { CampPictures } from "./campScene";
import { fighterPictureName, relicPictureName, weaponPictureName } from "./pictureNames";
import type { Leisure } from "./pictures/leisure";
import { Turns } from "./pictures/turns";
import type { CampLook, Likeness } from "./road/campLook";

/** Takes a picture of a model whenever it is told to; `room` is the place it is made for, where it is made for one. */
export interface PictureTaker {
  fighter(look: CampLook, fighter: Likeness, wounded: boolean, room: PictureSize | null): Promise<string | null>;
  relic(look: CampLook, lootId: string, room: PictureSize | null): Promise<string | null>;
  weapon(look: CampLook, equipmentId: string, room: PictureSize | null): Promise<string | null>;
  /** Draws a fighter there, turned this many degrees from how their picture shows them (`Turntable`). */
  turned(look: CampLook, fighter: Likeness, wounded: boolean, turned: number, onto: Canvas, room: PictureSize | null): Promise<void>;
  /** Puts away what it takes them with, as no more are wanted for now. */
  rest(): void;
}

/** Takes a portrait of a figure, its head and shoulders, whenever it is told to. */
export interface PortraitTaker {
  portrait(figure: FighterFigure): Promise<string | null>;
}

/** Takes the icon of a weapon, by the address of its model, whenever it is told to. */
export interface WeaponIconTaker {
  weaponIcon(model: string): Promise<string | null>;
}

/** Whether one picture serves every place it is shown in, made smaller there, or each is taken for places of one size, as pixel art must be for its pixels to stay whole. */
export type PictureFit = "one for all" | "made to fit";

/** What is to be in a picture: its name among this page's, and everything that it is taken of. */
interface Subject {
  readonly name: string;
  readonly takenOf: unknown;
}

/** Keeps pictures no longer than the page is open. */
const NOWHERE: PictureStore = { read: () => Promise.resolve(null), keep: () => Promise.resolve() };

/**
 * Pictures kept once taken, for later visits too where there is a `store` for them, and taken by something loaded only
 * when the first is asked for that isn't kept. They are taken one at a time, so the page stays quick meanwhile, those
 * somebody looks for before those only had ready ahead, and only while they are still wanted: a player gone on to a
 * battle has the graphics card to it alone. A picture that can't be taken, as in a browser that draws no 3D, is null.
 */
export class KeptPictures implements CampPictures {
  private readonly load: () => Promise<PictureTaker>;
  private readonly fit: PictureFit;
  private readonly store: PictureStore;
  private readonly kept = new Map<string, Promise<string | null>>();
  /** Those of them that have come. */
  private readonly there = new Set<string>();
  /** Who asked for each picture whose turn hasn't come yet. */
  private readonly waiting = new Map<string, PictureRoom[]>();
  /** Those standing there to be turned round. */
  private readonly standing = new Set<Turntable>();
  private readonly turns: Turns;
  private taker: Promise<PictureTaker> | null = null;

  constructor(load: () => Promise<PictureTaker>, fit: PictureFit = "one for all", store: PictureStore = NOWHERE, leisure: Leisure = () => Promise.resolve()) {
    this.load = load;
    this.fit = fit;
    this.store = store;
    this.turns = new Turns(leisure);
  }

  fighter(look: CampLook, fighter: Likeness, wounded: boolean, room: PictureRoom): Promise<string | null> {
    const name = fighterPictureName(look, fighter, wounded);
    return name === null ? Promise.resolve(null) : this.fitted({ name, takenOf: [look.figureOf(fighter), wounded] }, room, (taker, size) => taker.fighter(look, fighter, wounded, size));
  }

  async turntable(look: CampLook, fighter: Likeness, wounded: boolean): Promise<Turntable | null> {
    if (look.figureOf(fighter) === null) return null;
    const table: Turntable = {
      draw: async (turned, onto, size) => {
        const taker = await (this.taker ??= this.load());
        await taker.turned(look, fighter, wounded, turned, onto, this.fit === "one for all" ? null : size);
      },
      leave: () => {
        this.standing.delete(table);
        this.restIfDone();
      },
    };
    this.standing.add(table);
    return table;
  }

  relic(look: CampLook, lootId: string, room: PictureRoom): Promise<string | null> {
    const name = relicPictureName(look, lootId);
    return name === null ? Promise.resolve(null) : this.fitted({ name, takenOf: look.lootModel(lootId) }, room, (taker, size) => taker.relic(look, lootId, size));
  }

  weapon(look: CampLook, equipmentId: string, room: PictureRoom): Promise<string | null> {
    const name = weaponPictureName(look, equipmentId);
    return name === null ? Promise.resolve(null) : this.fitted({ name, takenOf: ["weapon", look.weaponModel(equipmentId)] }, room, (taker, size) => taker.weapon(look, equipmentId, size));
  }

  private async fitted(subject: Subject, room: PictureRoom, take: (taker: PictureTaker, size: PictureSize | null) => Promise<string | null>): Promise<string | null> {
    if (this.fit === "one for all") return this.once(subject, room, (taker) => take(taker, null));
    // A sharper screen, such as a second one the window is moved to, has more points in a place of the same size.
    const fitOf = ({ width, height }: PictureSize) => `${width}x${height}@${room.sharpness()}`;
    const size = await room.laidOut((asLaidOut) => this.there.has(`${subject.name} ${fitOf(asLaidOut)}`));
    const fit = fitOf(size);
    return this.once({ name: `${subject.name} ${fit}`, takenOf: [subject.takenOf, fit] }, room, (taker) => take(taker, size));
  }

  private once({ name, takenOf }: Subject, room: PictureRoom, take: (taker: PictureTaker) => Promise<string | null>): Promise<string | null> {
    const found = this.kept.get(name);
    if (found) {
      this.waiting.get(name)?.push(room);
      this.turns.lookAgain();
      return found;
    }
    this.waiting.set(name, [room]);
    const picture = this.fromStoreOrTaken(name, JSON.stringify(takenOf), take);
    this.kept.set(name, picture);
    return picture;
  }

  /** One kept on an earlier visit is there at once, whatever is still to be taken before it. */
  private async fromStoreOrTaken(name: string, storedAs: string, take: (taker: PictureTaker) => Promise<string | null>): Promise<string | null> {
    const stored = await this.store.read(storedAs);
    if (stored !== null) {
      this.there.add(name);
      this.had(name);
      return stored;
    }
    const picture = await this.turns.take(() => this.takeIfWanted(name, take), () => this.canWait(name));
    if (picture !== null) void this.store.keep(storedAs, picture);
    return picture;
  }

  /** Whether a picture is wanted only for places that nobody looks at yet. One not wanted at all is best dropped at once. */
  private canWait(name: string): boolean {
    const rooms = this.wantedBy(name);
    return rooms.length > 0 && rooms.every(({ isAhead }) => isAhead);
  }

  private wantedBy(name: string): readonly PictureRoom[] {
    return (this.waiting.get(name) ?? []).filter((room) => room.isWanted());
  }

  private async takeIfWanted(name: string, take: (taker: PictureTaker) => Promise<string | null>): Promise<string | null> {
    const isWanted = () => this.wantedBy(name).length > 0;
    let picture: string | null = null;
    try {
      const taker = isWanted() ? await (this.taker ??= this.load()) : null;
      // Loading takes a while too, and the player may be gone by then.
      if (taker && isWanted()) {
        picture = await take(taker);
        this.there.add(name);
      } else this.kept.delete(name);
    } catch (error) {
      console.warn(`No picture could be taken of ${name}`, error);
    } finally {
      this.had(name);
    }
    return picture;
  }

  /** Nobody waits for this picture any more. */
  private had(name: string): void {
    this.waiting.delete(name);
    this.restIfDone();
  }

  /** Puts away what takes the pictures once nobody waits for one or is being turned round. */
  private restIfDone(): void {
    if (this.waiting.size === 0 && this.standing.size === 0) void this.taker?.then((taker) => taker.rest(), () => undefined);
  }
}
