import type { CampaignStudy, Homecoming } from "../../balance/studies/campaigns.ts";
import { percent, tenths, whole } from "../../balance/report/words.ts";
import { h } from "../editor/view/dom.ts";
import { roundMarks, s } from "./svg.ts";

/** The drawing's own size, in its units: it is stretched to its place as it is. */
const SIZE = { width: 640, height: 280 };
const EDGE = { left: 46, right: 96, top: 14, bottom: 30 };
const MARKS = 4;

/** The gold bands come home with, mission by mission: the middle one as a line, from the poorest tenth to the richest as an area; before the prices were changed, the line in grey. */
export function goldChart(study: CampaignStudy, before: CampaignStudy | null): HTMLElement {
  const homes = study.homecomings;
  const marks = roundMarks(Math.max(...homes.map(({ funds }) => funds.rich), ...(before?.homecomings.map(({ funds }) => funds.middle) ?? [])), MARKS);
  const most = marks.at(-1) ?? 1;
  const last = Math.max(1, study.missions - 1);
  const x = (mission: number) => EDGE.left + (mission / last) * (SIZE.width - EDGE.left - EDGE.right);
  const y = (gold: number) => SIZE.height - EDGE.bottom - (gold / most) * (SIZE.height - EDGE.top - EDGE.bottom);
  const line = (of: readonly Homecoming[], gold: (home: Homecoming) => number) => of.map((home) => `${x(home.mission).toFixed(1)},${y(gold(home)).toFixed(1)}`);
  const area = [...line(homes, ({ funds }) => funds.rich), ...line(homes, ({ funds }) => funds.poor).toReversed()].join(" ");
  const every = Math.max(1, Math.ceil(study.missions / 6));
  const missionMarks = homes.map(({ mission }) => mission).filter((mission) => mission % every === 0);
  const cross = s("line", { class: "cross", y1: EDGE.top, y2: SIZE.height - EDGE.bottom, visibility: "hidden" });
  const dot = s("circle", { class: "dot", r: 4.5, visibility: "hidden" });
  const drawing = s(
    "svg",
    { viewBox: `0 0 ${SIZE.width} ${SIZE.height}`, role: "img", "aria-label": "Gold on coming home, mission by mission" },
    ...marks.flatMap((gold) => [s("line", { class: "grid", x1: EDGE.left, x2: SIZE.width - EDGE.right, y1: y(gold), y2: y(gold) }), s("text", { class: "mark", x: EDGE.left - 8, y: y(gold) + 4, "text-anchor": "end" }, whole(gold))]),
    ...missionMarks.map((mission) => s("text", { class: "mark", x: x(mission), y: SIZE.height - 10, "text-anchor": "middle" }, whole(mission))),
    s("polygon", { class: "between", points: area }),
    ...(before ? [s("polyline", { class: "line-before", points: line(before.homecomings, ({ funds }) => funds.middle).join(" ") })] : []),
    s("polyline", { class: "line", points: line(homes, ({ funds }) => funds.middle).join(" ") }),
    cross,
    dot,
    ...endNames(homes.at(-1), before?.homecomings.at(-1), x, y),
  );
  const told = h("p", { className: "told", attrs: { role: "status" } }, "Point at the chart for one mission.");
  const pointAt = (home: Homecoming | undefined) => {
    for (const part of [cross, dot]) part.setAttribute("visibility", home ? "visible" : "hidden");
    if (!home) return;
    for (const name of ["x1", "x2"]) cross.setAttribute(name, String(x(home.mission)));
    dot.setAttribute("cx", String(x(home.mission)));
    dot.setAttribute("cy", String(y(home.funds.middle)));
    told.textContent = `After ${home.mission} missions: ${whole(home.funds.middle)} gold in the middle, ${whole(home.funds.poor)} to ${whole(home.funds.rich)} for most. ${percent(home.going)} still going, with ${tenths(home.fighters)} fighters, ${tenths(home.hurt)} hurt.`;
  };
  drawing.addEventListener("pointermove", (event) => {
    const box = drawing.getBoundingClientRect();
    // The drawing keeps its shape inside its box, so it is as wide as its height allows, in the box's middle.
    const scale = Math.min(box.width / SIZE.width, box.height / SIZE.height);
    const at = (event.clientX - box.left - (box.width - SIZE.width * scale) / 2) / scale;
    pointAt(homes.toSorted((one, other) => Math.abs(x(one.mission) - at) - Math.abs(x(other.mission) - at))[0]);
  });
  drawing.addEventListener("pointerleave", () => pointAt(undefined));
  return h("figure", { className: "gold-chart" }, h("figcaption", {}, "Gold on coming home, by missions gone on"), drawing as unknown as HTMLElement, told);
}

/** How near two names at the lines' ends may come before they would lie on each other. */
const APART = 15;

/** What each line is, at its end, in the text's colour: the names of two that end close together are moved apart. */
function endNames(now: Homecoming | undefined, before: Homecoming | undefined, x: (mission: number) => number, y: (gold: number) => number): readonly SVGElement[] {
  if (!now) return [];
  const name = (at: number, height: number, text: string) => s("text", { class: "end", x: x(at) + 8, y: height + 4 }, text);
  const here = y(now.funds.middle);
  if (!before) return [name(now.mission, here, "middle band")];
  const there = y(before.funds.middle);
  const push = Math.max(0, APART - Math.abs(here - there)) / 2;
  const up = here <= there ? -push : push;
  return [name(now.mission, here + up, "changed"), name(before.mission, there - up, "as it is")];
}
