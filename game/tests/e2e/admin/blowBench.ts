import type { BattleFighter } from "../../../src/domain/battle/battleState";
import type { TacticalSessionEvent } from "../../../src/domain/battle/tacticalEvents";
import type { BoardSeen } from "../../../src/presentation/battle/blows/blowMarks";
import { BlowMarks } from "../../../src/presentation/battle/blows/blowMarks";
import { WORDS_WEIGHT } from "../../../src/presentation/battle/blows/edgedWords";
import { BLOOD } from "../../../src/presentation/battle/fighterFigure";
import type { Spillage } from "../../../src/presentation/battle/fighterFigure";
import { fontReady, pageFont } from "../../../src/presentation/dom/fonts/pageFont";
import "../../../src/presentation/dom/fonts/fonts.css";

/** Runs in the browser: what blows came to, each on a plain ground of its own and stopped at one moment, smooth and in pixel art, for `blows.spec.ts`. */

const GROUND = { width: 330, height: 260, colour: "#5a5358" };
/** Where the chest of whoever is hit is on it, and their head; whoever struck stands so far to the side. */
const HURT = { x: 105, chest: 208, head: 105 };
const STRIKER_BESIDE = 80;
/** How wide the squares of pixel art are here. */
const SQUARES = 2;
const BONE: Spillage = { colour: "#c9bb97", wet: false };

interface Shown {
  readonly wounds: number;
  readonly critical?: boolean;
  readonly fells?: boolean;
  /** Whether the striker is at the right, so that the blow goes to the left. */
  readonly fromRight?: boolean;
  readonly spills?: Spillage;
  readonly after: number;
}

const BLOWS: readonly Shown[] = [
  { wounds: 6, after: 0.3 },
  { wounds: 9, critical: true, after: 0.6 },
  { wounds: 12, fells: true, fromRight: true, after: 1.5 },
  { wounds: 5, spills: BONE, after: 0.6 },
  { wounds: 0, after: 0.6 },
  { wounds: 3, after: 1.85 },
];

/** Lays them all out on the page, once their font is there. */
export async function layOutBlows(): Promise<void> {
  await fontReady(pageFont("--print"), WORDS_WEIGHT);
  const bench = document.createElement("div");
  bench.dataset["testid"] = "blow-bench";
  bench.style.cssText = `position:fixed;z-index:99;left:0;top:0;display:grid;grid-template-columns:repeat(3,${GROUND.width}px)`;
  bench.append(...[undefined, SQUARES].flatMap((squares) => BLOWS.map((blow) => shownOn(blow, squares))));
  document.body.replaceChildren(bench);
}

function shownOn({ wounds, critical = false, fells = false, fromRight = false, spills = BLOOD, after }: Shown, squares: number | undefined): HTMLElement {
  const ground = document.createElement("div");
  ground.style.cssText = `position:relative;width:${GROUND.width}px;height:${GROUND.height}px;background:${GROUND.colour}`;
  const x = fromRight ? GROUND.width - HURT.x : HURT.x;
  const places: Readonly<Record<string, number>> = { hurt: x, striker: x + (fromRight ? STRIKER_BESIDE : -STRIKER_BESIDE) };
  const board: BoardSeen = {
    width: GROUND.width,
    height: GROUND.height,
    fighters: Object.keys(places).map((id) => ({ id }) as BattleFighter),
    clear: () => ({ left: 0, top: 0, right: GROUND.width, bottom: GROUND.height }),
    spillsOf: () => spills,
    stage: { screenSpots: (fighters, _width, _height, part = "head") => fighters.map(({ id }) => ({ fighterId: id, x: places[id] as number, y: HURT[part] })) },
  };
  const marks = new BlowMarks();
  marks.drawIn(squares);
  const events: readonly TacticalSessionEvent[] = [
    { type: "strikeRolled", attackerId: "striker", defenderId: "hurt", weaponName: "Cleaver", attacks: 3, hits: wounds > 0 ? 2 : 0, criticals: critical ? 1 : 0, wounds },
    ...(fells ? [{ type: "fighterDown", fighterId: "hurt", by: "striker" } as const] : []),
  ];
  for (const event of events) marks.hear(event);
  marks.frame(0, board);
  marks.frame(after, board);
  ground.append(marks.element);
  return ground;
}
