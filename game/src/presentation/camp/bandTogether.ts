import { el } from "../dom/elements";
import { figureSvg } from "../games/figure";
import type { CampSetting, SceneFighter } from "./campScene";
import { groupPortrait, metreIn } from "./groupPortrait";
import { pictureSlot } from "./picture";
import "./bandTogether.css";

/** How tall a painted figure stands in for a picture that can't be taken, in pixels; its place makes it smaller. */
const STAND_IN_HEIGHT = 400;
/** The most pixels a metre of the front row takes: larger, the pictures of ordinary 3D would blur. */
const LARGEST_METRE = 320;

/** What is shown of one of the band. */
export type BandMember = Pick<SceneFighter, "recruitId" | "figure" | "recovering">;

/** A whole band standing together, head to toe, its leader in front: as large as its place lets it be, with nothing round it. It needs no camp: any screen may show a band so. */
export function bandTogether({ look, pictures }: CampSetting, band: readonly BandMember[]): HTMLElement {
  const places = band.map(({ recruitId, figure, recovering }) => {
    const name = `${figure.name}, ${figure.role}`;
    return el(
      "span",
      { className: "together-place", attrs: { role: "img", "aria-label": name, title: name } },
      pictureSlot("together-figure", (room) => pictures.fighter(look, recruitId, recovering, room), () => figureSvg(figure, STAND_IN_HEIGHT)),
    );
  });
  const element = el("div", { className: "band-together" }, ...places);
  const sitters = band.map(({ figure, recovering }, index) => ({ id: String(index), leads: figure.leader, low: recovering }));
  const arrange = (wide: number, high: number) => {
    if (wide === 0 || high === 0) return;
    const portrait = groupPortrait(sitters, wide / high);
    element.style.setProperty("--metre", `${Math.min(LARGEST_METRE, metreIn(portrait, wide, high))}px`);
    portrait.stands.forEach(({ id, x, up, scale, row }, index) => {
      const place = places[Number(id)];
      if (!place) return;
      for (const [name, value] of Object.entries({ "--x": x, "--up": up, "--scale": scale, "--row": row, "z-index": portrait.stands.length - index })) place.style.setProperty(name, String(value));
    });
  };
  new ResizeObserver(() => arrange(element.clientWidth, element.clientHeight)).observe(element);
  return element;
}
