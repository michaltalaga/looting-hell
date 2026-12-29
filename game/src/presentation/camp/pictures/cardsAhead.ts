import { el } from "../../dom/elements";
import type { CampSetting, PictureRoom } from "../campScene";
import { cardSlot } from "../cardSlot";
import { RESTED } from "../picture";
import type { Leisure } from "./leisure";
import { PicturesAhead } from "./picturesAhead";
import type { Foreseen } from "./picturesAhead";
import { picturesThrough } from "./picturesThrough";
import type { AskPicture } from "./picturesThrough";

/** Makes a card with pictures of this setting on it. */
export type CardMaker = (setting: CampSetting) => HTMLElement;

/**
 * Has the pictures of the camp's cards ready before the player opens one, so that it opens whole. They are taken to fit
 * their places, which depend on the window, so they are had ready again once that has another size.
 */
export class CardsAhead {
  private readonly camp: HTMLElement;
  private readonly pictures: PicturesAhead;
  private begin: () => void = () => undefined;
  private resting = 0;

  /** `camp`: the screen that the cards open on. It says so (`data-cards`) once all of them are ready. */
  constructor(camp: HTMLElement, leisure: Leisure) {
    this.camp = camp;
    this.pictures = new PicturesAhead(leisure);
  }

  /** Has the pictures of these cards ready, the first ones first, in place of those before. */
  haveReady(setting: CampSetting, cards: readonly CardMaker[]): void {
    this.stop();
    this.begin = () => {
      delete this.camp.dataset["cards"];
      void this.pictures.haveReady(cards.map((card) => () => foresee(card, setting, this.camp))).then((areReady) => {
        if (areReady) this.camp.dataset["cards"] = "ready";
      });
    };
    window.addEventListener("resize", this.resized);
    this.begin();
  }

  stop(): void {
    window.removeEventListener("resize", this.resized);
    window.clearTimeout(this.resting);
    this.pictures.stop();
  }

  private readonly resized = (): void => {
    window.clearTimeout(this.resting);
    this.resting = window.setTimeout(this.begin, RESTED);
  };
}

/** The pictures that a card is going to show, and how large: it is laid out for that where nobody sees it, and is gone again before anything is drawn. */
function foresee(card: CardMaker, { look, pictures }: CampSetting, camp: HTMLElement): readonly Foreseen[] {
  const places: { readonly room: PictureRoom; readonly ask: AskPicture }[] = [];
  const noted = picturesThrough(pictures, (room, ask) => {
    places.push({ room, ask });
    return new Promise(() => undefined);
  });
  const screen = unseenOver(camp, el("div", { className: "camp-hud" }, cardSlot(card({ look, pictures: noted }), () => undefined)));
  const foreseen = places.flatMap(({ room, ask }) => {
    const size = room.sizeNow();
    return size ? [{ size, ask }] : [];
  });
  screen.remove();
  return foreseen;
}

/** Another screen of the same kind right over this one, unseen, with only this on it. */
function unseenOver(camp: HTMLElement, content: HTMLElement): HTMLElement {
  const { left, top, width, height } = camp.getBoundingClientRect();
  const screen = el("section", { className: camp.className, attrs: { "aria-hidden": "true" } }, content);
  Object.assign(screen.style, { position: "fixed", left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, visibility: "hidden", pointerEvents: "none" });
  camp.after(screen);
  return screen;
}
