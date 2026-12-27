import { el } from "../dom/elements";
import { figureSvg } from "../games/figure";
import type { CampSetting, PictureRoom, SceneFighter } from "./campScene";
import { groupPortraits } from "./groupPortrait";
import type { GroupPortrait } from "./groupPortrait";
import { pictureSlot } from "./picture";
import "./bandTogether.css";

/** How tall a painted figure stands in for a picture that can't be taken, in pixels; its place makes it smaller. */
const STAND_IN_HEIGHT = 400;

/** What is shown of one of the band. */
export type BandMember = Pick<SceneFighter, "recruitId" | "lastingInjuries" | "figure" | "recovering">;

/** A band drawn, which stands as it is told to. */
export interface StandingBand {
  /** As large as its place on the page. */
  readonly element: HTMLElement;
  /** The ways it can stand. */
  readonly portraits: readonly GroupPortrait[];
  /** Has it stand in one of those ways, a metre of its front row so many pixels long. */
  stand(portrait: GroupPortrait, metre: number): void;
}

/** A whole band standing together, head to toe, its leader in front, with nothing round it. It is shown once everybody's picture is there, not one fighter after another. It needs no camp: any screen may show a band so. How large it is is for `SideBySide` to say, which has several of them on a screen alike. */
export function bandTogether({ look, pictures }: CampSetting, band: readonly BandMember[]): StandingBand {
  const asked: Promise<unknown>[] = [];
  const pictureOf = (fighter: BandMember, room: PictureRoom) => {
    const picture = pictures.fighter(look, fighter, fighter.recovering, room);
    asked.push(picture);
    return picture;
  };
  const places = band.map((fighter) => {
    const { figure } = fighter;
    const name = `${figure.name}, ${figure.role}`;
    return el(
      "span",
      { className: "together-place", attrs: { role: "img", "aria-label": name, title: name } },
      pictureSlot("together-figure", (room) => pictureOf(fighter, room), () => figureSvg(figure, STAND_IN_HEIGHT)),
    );
  });
  const element = el("div", { className: "band-together band-awaited" }, ...places);
  void Promise.allSettled(asked).then(() => element.classList.remove("band-awaited"));
  return {
    element,
    portraits: groupPortraits(band.map(({ figure, recovering }, index) => ({ id: String(index), leads: figure.leader, low: recovering }))),
    stand: ({ stands }, metre) => {
      element.style.setProperty("--metre", `${metre}px`);
      stands.forEach(({ id, x, up, scale, row }, index) => {
        const place = places[Number(id)];
        if (!place) return;
        for (const [name, value] of Object.entries({ "--x": x, "--up": up, "--scale": scale, "--row": row, "z-index": stands.length - index })) place.style.setProperty(name, String(value));
      });
    },
  };
}

/** The place of a band that can't be shown, such as of a warband the game no longer has: it has no look to draw anybody in. */
export const nobodyTogether = (): StandingBand => ({ element: el("div", { className: "band-together" }), portraits: groupPortraits([]), stand: () => undefined });
