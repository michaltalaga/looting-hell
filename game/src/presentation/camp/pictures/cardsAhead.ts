import type { PictureRoom, PieceOf } from "../../ui/piece";
import { box, section } from "../../ui/pieces";
import type { Place } from "../../ui/place";
import type { CampSetting } from "../campScene";
import { cardSlot } from "../cardSlot";
import type { Leisure } from "./leisure";
import type { Foreseen } from "./picturesAhead";
import { PicturesAhead } from "./picturesAhead";
import type { AskPicture } from "./picturesThrough";
import { picturesThrough } from "./picturesThrough";

/** Makes a card with pictures of this setting on it. */
export type CardMaker = (setting: CampSetting) => PieceOf<"part">;

/** How long the screen must keep a new size before the pictures are had ready for it, in milliseconds: a window is dragged through many. */
const RESTED = 250;

/**
 * Has the pictures of the camp's cards ready before the player opens one, so that it opens whole. They are taken to fit
 * their places, which depend on how large the screen is, so they are had ready again once that has another size.
 */
export class CardsAhead {
  private readonly screen: Place;
  private readonly pictures: PicturesAhead;
  private readonly changed: () => void;
  private begin: () => void = () => undefined;
  private leaveSizes: () => void = () => undefined;
  private resting: ReturnType<typeof setTimeout> | undefined;
  private areAllReady = false;

  /** `screen`: where the cards open. `changed`: called once all of them are ready, or aren't any more. */
  constructor(screen: Place, leisure: Leisure, changed: () => void) {
    this.screen = screen;
    this.pictures = new PicturesAhead(leisure);
    this.changed = changed;
  }

  get areReady(): boolean {
    return this.areAllReady;
  }

  /** Has the pictures of these cards ready, the first ones first, in place of those before. */
  haveReady(setting: CampSetting, cards: readonly CardMaker[]): void {
    this.stop();
    /** How large the screen was as the first of them was laid out. */
    let size: string | null = null;
    this.begin = () => {
      size = null;
      this.say(false);
      const views = cards.map((card) => () => {
        size ??= sizeOf(this.screen);
        return foresee(card, setting, this.screen);
      });
      void this.pictures.haveReady(views).then((areReady) => areReady && this.say(true));
    };
    this.leaveSizes = this.screen.listen(() => {
      clearTimeout(this.resting);
      if (size !== null && sizeOf(this.screen) !== size) this.resting = setTimeout(this.begin, RESTED);
    });
    this.begin();
  }

  stop(): void {
    this.leaveSizes();
    clearTimeout(this.resting);
    this.pictures.stop();
  }

  private say(areReady: boolean): void {
    if (areReady === this.areAllReady) return;
    this.areAllReady = areReady;
    this.changed();
  }
}

/** How wide and high the screen is, in words. */
function sizeOf({ box: seen }: Place): string {
  return seen ? `${seen.right - seen.left}x${seen.bottom - seen.top}` : "";
}

/** The pictures that a card is going to show, and how large: it is laid out for that where nobody sees it, and is gone again before anything is drawn. */
function foresee(card: CardMaker, { look, pictures }: CampSetting, screen: Place): readonly Foreseen[] {
  const places: { readonly room: PictureRoom; readonly ask: AskPicture }[] = [];
  const noted = picturesThrough(pictures, (room, ask) => {
    places.push({ room, ask });
    return new Promise(() => undefined);
  });
  const leave = screen.layUnseen(section({ name: "screen camp" }, box({ name: "camp-hud" }, cardSlot(card({ look, pictures: noted }), () => undefined))));
  const foreseen = places.flatMap(({ room, ask }) => {
    const size = room.sizeNow();
    return size ? [{ size, sharpness: () => room.sharpness(), ask }] : [];
  });
  leave();
  return foreseen;
}
