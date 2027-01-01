// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encounterOf, previewMuster } from "../../../../src/application/queries";
import { NOTHING_LIT } from "../../../../src/application/view/battle/boardHighlights";
import { hexBattlefieldOf, hexesOver } from "../../../../src/composition/battlefieldProviders";
import type { ComposedTactics, TacticsHost } from "../../../../src/composition/composeTactics";
import { composeTactics } from "../../../../src/composition/composeTactics";
import { CLOSE_HIGH } from "../../../../src/presentation/battle/ending/endingFlight";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import type { Level } from "../../../../src/domain/battle/storeys";
import { isOnFloor, levelOf } from "../../../../src/domain/battle/storeys";
import type { BattleReport } from "../../../../src/domain/contracts/battleReport";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { stillAir } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { babylonCanvases, engineOf } from "../../../../src/presentation/battle/babylon/babylonCanvas";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import { slabGround } from "../../../../src/presentation/battle/babylon/slabGround";
import { SmoothBoard } from "../../../../src/presentation/battle/babylon/smoothBoard";
import { Spatter } from "../../../../src/presentation/battle/blood/spatter";
import type { BoardLook } from "../../../../src/presentation/battle/boardLook";
import type { Sight } from "../../../../src/presentation/battle/boardSight";
import { SightKeeper } from "../../../../src/presentation/battle/boardSight";
import { figureOf } from "../../../../src/presentation/battle/fighterFigure";
import type { ModelUrl } from "../../../../src/presentation/battle/modelCatalogue";
import { modelPath } from "../../../../src/presentation/battle/modelCatalogue";
import { BattleStage } from "../../../../src/presentation/battle/stage/battleStage";
import { TacticsScreen } from "../../../../src/presentation/battle/tactics/tacticsScreen";
import { PageBlows } from "../../../../src/presentation/dom/battle/blows/pageBlows";
import { hearStrayEscape } from "../../../../src/presentation/dom/strayEscape";
import { tipOf } from "../../../../src/presentation/dom/tooltip/tip";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";
import { pageView } from "../../../../src/presentation/dom/ui/pageView";
import { box, card } from "../../../../src/presentation/ui/pieces";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { tinyFigure } from "../../admin/stage/tinyModels";
import { walkedBy } from "../../support/battleFixtures";
import { context, mustered } from "../../support/fixtures";
import "../../support/pageSizes";
import { begin, meet, NOBODY_IN_SIGHT, OTHERS_STAY_AWAY, playOn, unbeatableBand } from "../../support/playedBattle";
import { stillAsh } from "../../support/stillAsh";

/** Every body is the tiny figure; nothing else has a model, so props are stand-ins. */
const modelUrl: ModelUrl = (collection, id) => (collection === "bodies" ? modelPath(collection, id) : null);
const read = (url: string) => (url.startsWith("models/bodies/") ? Promise.resolve(tinyFigure()) : Promise.reject(new Error("no such file")));
const lookNamed = (id: string, sights?: SightKeeper): BoardLook => ({
  id,
  name: id,
  picture: null,
  stage: (canvas) => new BattleStage(new SmoothBoard(engineOf(canvas), { read }, { surfaces: (scene) => new FlatSurfaces(scene), ground: slabGround(hexesOver), atmosphere: stillAir }), modelUrl, sights),
  figureOf: ({ look, fitOf }) => (look ? figureOf(look, modelUrl, fitOf) : null),
  portraitOf: ({ body }) => (id === "bare" ? null : `${id}/${body}.webp`),
  weaponIconOf: (weaponId) => (id === "bare" || weaponId === NO_ICON ? null : `${id}/${weaponId}.webp`),
});
/** A weapon that no look has an icon for. */
const NO_ICON = "ladle";
const LOOKS = [lookNamed("plain"), lookNamed("other"), lookNamed("bare")];
const WIDTH = 800;
const HEIGHT = 600;

let root: HTMLElement;
let screen: TacticsScreen;
let tactics: ComposedTactics;
let reports: BattleReport[];

/** What draws the battle on the screen. */
const board = () => (screen.stage as BattleStage)["engine"] as SmoothBoard;
/** The first mission, fought on this kind of battlefield. */
const foughtOn = (terrain: string) => ({ ...encounterOf(context(), LOOTING_HELL.missions[0]!), terrains: [terrain] });

/** Opens a battle on a page of its own. */
function open(more: Partial<TacticsHost> = {}, look = LOOKS[0] as BoardLook): void {
  root = document.createElement("div");
  document.body.append(root);
  screen = new TacticsScreen(new PageSurface(root), { seenIn: pageView, drawOn: babylonCanvases(() => new NullEngine()), blows: new PageBlows() }, look);
  Object.defineProperties(boardView(), { clientWidth: { value: WIDTH }, clientHeight: { value: HEIGHT } });
  const ctx = context();
  reports = [];
  tactics = composeTactics({ roster: previewMuster(ctx, mustered(ctx)).roster, view: screen, random: new SeededRandom(NOBODY_IN_SIGHT), finish: (report) => reports.push(report), ...more });
  screen.connect(tactics.shown);
  tactics.battle.start();
}

/** The same battle on hexes one can see, in place of the one just opened. */
function openOnHexes(): void {
  close();
  open({ fields: hexBattlefieldOf(LOOTING_HELL) });
}

function close(): void {
  screen.dispose();
  root.remove();
}

beforeEach(() => {
  // What is drawn on canvases over the board isn't looked at here, and jsdom draws nothing.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  open();
});

afterEach(close);

const button = (name: string) => [...root.querySelectorAll("button")].find((candidate) => candidate.textContent === name) as HTMLButtonElement;
/** The button that opens the tray of looks. */
const pickLook = () => root.querySelector("[data-testid=style-picker] button") as HTMLButtonElement;
/** The board's part of the screen, which has the keyboard, and the picture in it. */
const boardView = () => root.querySelector('[data-testid="battlefield"]') as HTMLElement;
const canvas = () => boardView().querySelector("canvas") as HTMLCanvasElement;
const text = (testId: string) => root.querySelector(`[data-testid="${testId}"]`)?.textContent;

/** What the mouse does over a spot of the canvas. */
function mouse(type: string, x: number, y: number, shiftKey = false, button = 0): void {
  const event = new PointerEvent(type, { bubbles: true, button, isPrimary: true, shiftKey });
  Object.defineProperty(event, "offsetX", { value: x });
  Object.defineProperty(event, "offsetY", { value: y });
  canvas().dispatchEvent(event);
}

function click(x: number, y: number, shiftKey = false): void {
  for (const type of ["pointerdown", "pointerup"]) mouse(type, x, y, shiftKey);
}

/** The ways to let go of whoever is picked. */
const LETTING_GO: Readonly<Record<string, () => void>> = {
  Escape: () => canvas().dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", bubbles: true })),
  "Escape after a click on something that takes no keys, which other screens hear once more": () => {
    hearStrayEscape(root);
    canvas().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 1 }));
    document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true }));
  },
  "a right click": () => {
    for (const type of ["pointerdown", "pointerup"]) mouse(type, 100, 100, false, 2);
  },
};

/** A push of the wheel toward the player, and one away from them, in the pixels it reports: with Ctrl held a floor up, and down. */
const [UP, DOWN] = [100, -100];
const wheel = (deltaY: number, ctrlKey = true) => canvas().dispatchEvent(new WheelEvent("wheel", { deltaY, ctrlKey, bubbles: true, cancelable: true }));

/** A spot on the canvas, in pixels. */
interface CanvasSpot {
  readonly x: number;
  readonly y: number;
}

/** The mouse with Shift held: pressed on the canvas, and then moved, let go or taken away, wherever that is. */
function shifted(type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel", { x, y }: CanvasSpot): void {
  (type === "pointerdown" ? canvas() : window).dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y, shiftKey: true }));
}

/** Draws a box from one spot of the canvas to another, Shift held. */
function drawBox(from: CanvasSpot, to: CanvasSpot): void {
  shifted("pointerdown", from);
  shifted("pointermove", to);
  shifted("pointerup", to);
}

/** The ground the battle is fought on. */
const grid = () => tactics.battle["deps"].session.context.space;
const own = () => tactics.battle.state.battle.fighters.filter(({ sideId }) => sideId === tactics.battle.sideId);
/** The ids of those whose lines say that they are picked. */
const picked = () => [...root.querySelectorAll('.tactics-chip[aria-pressed="true"]')].map((chip) => chip.getAttribute("data-fighter"));
const chipOf = ({ id }: Pick<BattleFighter, "id">) => root.querySelector(`.tactics-chip[data-fighter="${id}"]`) as HTMLButtonElement;

/** Where a fighter's middle is on the canvas. */
const chestOf = (fighter: BattleFighter) => screen.stage.screenSpots([fighter], WIDTH, HEIGHT, "chest")[0] as CanvasSpot;

/** A hex a few steps ahead of the band, where nobody stands. */
function freeSpot(): Point {
  const [first] = own() as [BattleFighter];
  const away = ({ x, z }: Point) => Math.hypot(x - first.at.x, z - first.at.z);
  const ahead = grid().cells.filter((cell) => cell.z > first.at.z + 2 && grid().isOpen(cell));
  return ahead.toSorted((a, b) => away(a) - away(b))[0] as Point;
}

/** Where the hex holding a spot on the board is on the canvas: below the spot's head height, where the ground there shows. */
function onScreen(at: Point): { x: number; y: number } {
  const [head] = screen.stage.screenSpots([{ ...tactics.battle.state.battle.fighters[0]!, at }], WIDTH, HEIGHT);
  if (!head) throw new Error("The spot isn't on the screen");
  for (let y = Math.max(0, Math.round(head.y)); y < HEIGHT; y += 1) {
    const ground = screen.stage.groundPoint(head.x, y, WIDTH, HEIGHT);
    if (ground && grid().sameCell(ground, at)) return { x: head.x, y };
  }
  throw new Error("The spot isn't on the screen");
}

/** The last of these that is in sight, on the canvas. */
function farthestOnScreen(spots: readonly Point[]): CanvasSpot {
  for (const at of spots.toReversed()) {
    try {
      return onScreen(at);
    } catch {
      // The one before it, then.
    }
  }
  throw new Error("None of the spots is on the screen");
}

/** Has the next fighter do nothing, and what follows play out until it is the player's turn again; tells who it was. */
function passTurn(): string {
  const chip = root.querySelector(".band .tactics-chip.standing-ready") as HTMLButtonElement;
  const name = chip.querySelector(".chip-name")?.textContent ?? "";
  chip.click();
  button("End activation").click();
  for (let frame = 0; frame < 300 && text("turn") !== "Your turn"; frame += 1) screen.frame(0.1);
  return name;
}

async function untilReady(): Promise<void> {
  await expect.poll(() => {
    screen.frame(0.016);
    return root.querySelector(".tactics")?.getAttribute("data-state");
  }).toBe("ready");
}

describe("the battle's screen", () => {
  it("opens with the band walking about unnoticed: everybody picked, nothing drawn on the ground, and what a click does", async () => {
    expect(root.querySelector(".tactics")?.getAttribute("data-phase")).toBe("walking");
    expect(text("round")).toBe("Unnoticed");
    expect(picked()).toHaveLength(own().length);
    expect(button("Pick all").disabled).toBe(true);
    expect(text("hint")).toContain("Click");
    const drawn = vi.spyOn(screen.stage, "drawCells");
    screen.frame(0.016);
    expect(drawn.mock.lastCall?.[1]).toMatchObject({ hasLines: false, walks: [], targets: [], acting: null });
    await untilReady();
  });

  it("sends whoever is picked where the board is clicked, each marked where they are bound", async () => {
    await untilReady();
    const [first, second, ...rest] = own() as [BattleFighter, BattleFighter, ...BattleFighter[]];
    chipOf(first).click();
    expect(picked()).toEqual([first.id]);
    screen.frame(0.016);
    expect(root.querySelectorAll('[data-testid="fighter-tag"]')).toHaveLength(1);
    chipOf(second).dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    expect(picked()).toEqual([first.id, second.id]);
    const spot = onScreen(freeSpot());
    click(spot.x, spot.y);
    const walking = () => own().filter(({ route }) => route.length > 0).map(({ id }) => id);
    expect(walking()).toEqual([first.id, second.id]);
    expect(rest.every(({ id }) => chipOf({ id }).querySelector(".chip-doing")?.textContent === "Waits")).toBe(true);
    const drawn = vi.spyOn(screen.stage, "draw");
    screen.frame(0.016);
    expect(drawn.mock.lastCall?.[0].field.bound).toHaveLength(2);
  });

  it.each([["the spot", () => {}], ["the hex", openOnHexes]])("lights %s the mouse rests on, where a click sends those picked, until the mouse is gone, and none while the battle opens", async (_what, opened) => {
    opened();
    await untilReady();
    const drawn = vi.spyOn(screen.stage, "drawCells");
    const pointed = () => {
      screen.frame(0.016);
      return drawn.mock.lastCall?.[1].pointed;
    };
    const isLit = () => (grid().isSeamless ? board()["marks"].drawn.some((mesh) => mesh.name === "pointed ground" && mesh.isEnabled()) : (board()["cells"]["rim"]?.mesh.thinInstanceCount ?? 0) > 0);
    const walksThere = () => boardView().classList.contains("would-walk");
    const at = freeSpot();
    const spot = onScreen(at);
    expect(pointed()).toBeNull();
    expect(isLit()).toBe(false);
    mouse("pointermove", spot.x, spot.y);
    expect(pointed()).toEqual({ at, does: "walk" });
    expect(isLit()).toBe(true);
    expect(walksThere()).toBe(true);
    const chest = chestOf(own()[0] as BattleFighter);
    mouse("pointermove", chest.x, chest.y);
    expect(pointed()).toBeNull();
    expect(walksThere()).toBe(false);
    mouse("pointermove", spot.x, spot.y);
    expect(pointed()).not.toBeNull();
    mouse("pointerleave", spot.x, spot.y);
    expect(pointed()).toBeNull();
    mouse("pointermove", spot.x, spot.y);
    screen.openWith({ place: "", ...stillAsh() });
    expect(pointed()).toBeNull();
  });

  it("has the mouse's cursor turn into a hand while it is on a thing to use or take, and on nothing else", async () => {
    await untilReady();
    const isHand = () => {
      screen.frame(0.016);
      return boardView().classList.contains("on-thing");
    };
    screen.stage.pick = () => ({ doorId: "door" });
    expect(isHand()).toBe(false);
    mouse("pointermove", 100, 100);
    expect(isHand()).toBe(true);
    screen.stage.pick = () => ({ ground: freeSpot() });
    expect(isHand()).toBe(false);
    screen.stage.pick = () => ({ doorId: "door" });
    expect(isHand()).toBe(true);
    mouse("pointerleave", 100, 100);
    expect(isHand()).toBe(false);
  });

  it("has the cursor say how a click attacks the enemy it is on, and nothing of it over anybody else", async () => {
    await untilReady();
    const { battle } = tactics;
    const enemy = battle.state.battle.fighters.find(({ sideId }) => sideId === "north") as BattleFighter;
    const cursorOver = (fighter: BattleFighter, does: "strike" | "shoot" | null) => {
      vi.spyOn(battle, "highlights", "get").mockReturnValue({ ...NOTHING_LIT, aims: [], pointed: does && { at: fighter.at, does } });
      screen.frame(0.016);
      return ["would-walk", "would-strike", "would-shoot"].filter((name) => boardView().classList.contains(name));
    };
    expect(cursorOver(enemy, "strike")).toEqual(["would-strike"]);
    expect(cursorOver(enemy, "shoot")).toEqual(["would-shoot"]);
    expect(cursorOver(own()[0] as BattleFighter, null)).toEqual([]);
  });

  it("lights up whoever the mouse is on, in the colour of their side, with their name over them, and nobody once it is gone", async () => {
    begin(tactics.battle);
    await untilReady();
    const lit = root.querySelector('[data-testid="lit-fighter"]') as HTMLElement;
    const names = () => [...root.querySelectorAll('[data-testid="fighter-tag"]')].map((tag) => tag.textContent ?? "");
    const light = () => {
      screen.frame(0.016);
      return lit.classList.contains("pointed") ? lit.style.getPropertyValue("--glow") : null;
    };
    const colours = tactics.battle.shown.fighters.filter(({ activity }) => activity !== "down").flatMap((fighter) => {
      const chest = chestOf(fighter);
      if (!chest) return [];
      mouse("pointermove", chest.x, chest.y);
      const colour = light();
      const { pointedFighter } = tactics.battle;
      if (!pointedFighter) return [];
      expect(names().some((name) => name.startsWith(pointedFighter.name))).toBe(true);
      return [`${pointedFighter.sideId} ${colour}`];
    });
    // One colour for all of a side, another for the other's.
    const [south, north] = ["south", "north"].map((side) => new Set(colours.filter((colour) => colour.startsWith(side)).map((colour) => colour.split(" ")[1])));
    expect([south?.size, north?.size]).toEqual([1, 1]);
    expect([...south!]).not.toEqual([...north!]);
    mouse("pointerleave", 0, 0);
    expect(light()).toBeNull();
  });

  it("shows each of the band by a portrait as the battle is drawn, or by how their name begins, in the same place whatever becomes of them", () => {
    const portraits = () => [...root.querySelectorAll(".band .tactics-chip .portrait")].map((portrait) => portrait.querySelector("img")?.getAttribute("src") ?? portrait.textContent);
    const drawnAs = (look: string) => tactics.shown.battle.picture.fighters.filter(({ side }) => side === "own").map((fighter) => `${look}/${screen["figures"]?.of(fighter)?.body}.webp`);
    const places = own().map(chipOf);
    expect(portraits()).toEqual(drawnAs("plain"));
    screen.wear(LOOKS[1] as BoardLook);
    expect(portraits()).toEqual(drawnAs("other"));
    screen.wear(LOOKS[2] as BoardLook);
    expect(portraits()).toEqual(own().map(({ name }) => name[0]));
    begin(tactics.battle);
    places[0]?.click();
    button("End activation").click();
    expect(own().map(chipOf)).toEqual(places);
    expect(places[0]?.className).toContain("standing-spent");
    expect(places[0]?.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows on each portrait what the fighter fights with, that of the right hand first, and nothing for what has no icon", () => {
    const icons = (fighter: BattleFighter) => [...chipOf(fighter).querySelectorAll(".weapon-icon img")].map((icon) => icon.getAttribute("src"));
    const ofKind = (recruitId: string) => own().find((fighter) => fighter.recruitId === recruitId)!;
    expect(icons(ofKind("leader"))).toEqual(["plain/sword.webp", "plain/frying-pan.webp"]);
    expect(icons(ofKind("rioter"))).toEqual(["plain/frying-pan.webp"]);
    expect(icons(ofKind("hag"))).toEqual([]);
    screen.wear(LOOKS[1] as BoardLook);
    expect(icons(ofKind("rioter"))).toEqual(["other/frying-pan.webp"]);
    screen.wear(LOOKS[2] as BoardLook);
    expect(own().flatMap(icons)).toEqual([]);
  });

  it("says who is picked, or pointed at, and what they do, and goes to one on the board at a double click", async () => {
    await untilReady();
    const [first, second] = own() as [BattleFighter, BattleFighter];
    const caption = () => [...(root.querySelector(".portraits-caption")?.children ?? [])].map(({ textContent }) => textContent);
    expect(caption()).toEqual([`${own().length} picked`, expect.stringContaining("Shift")]);
    chipOf(first).click();
    expect(caption()).toEqual([first.name, "Waits"]);
    chipOf(second).dispatchEvent(new Event("pointerenter"));
    expect(caption()).toEqual([second.name, "Waits"]);
    chipOf(second).dispatchEvent(new Event("pointerleave"));
    expect(caption()).toEqual([first.name, "Waits"]);
    screen.frame(0.1);
    chipOf(second).dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    for (let frame = 0; frame < 20; frame += 1) screen.frame(0.1);
    const { aim } = screen.stage.sight as Sight;
    expect(Math.hypot(aim.x - second.at.x, aim.z - second.at.z)).toBeLessThan(1);
    expect(picked()).toEqual([first.id]);
  });

  it("points at whoever's move it is: by the tag over one alone, which stands out in their side's colour, and by a mark over each of several", async () => {
    await untilReady();
    const over = (kind: string) => {
      screen.frame(0.016);
      return [...root.querySelectorAll<HTMLElement>(`[data-testid="${kind}"]`)].map(({ dataset }) => dataset["fighter"]);
    };
    const [first, second] = own() as [BattleFighter, BattleFighter];
    expect(over("fighter-mark")).toEqual(own().map(({ id }) => id));
    chipOf(first).click();
    chipOf(second).dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    expect([over("fighter-mark"), over("fighter-tag")]).toEqual([[first.id, second.id], []]);
    chipOf(second).click();
    expect([over("fighter-mark"), over("fighter-tag")]).toEqual([[], [second.id]]);
    const tag = () => root.querySelector(`[data-testid="fighter-tag"][data-fighter="${second.id}"]`) as HTMLElement;
    expect(tag().classList.contains("active")).toBe(true);
    expect(tag().style.getPropertyValue("--side")).not.toBe("");
    // Somebody only pointed at is named beside them, and no more.
    chipOf(first).dispatchEvent(new Event("pointerenter"));
    expect(over("fighter-tag")).toEqual(expect.arrayContaining([first.id, second.id]));
    expect(root.querySelectorAll(".fighter-tag.active")).toHaveLength(1);
    expect(tag().classList.contains("active")).toBe(true);
  });

  it("shows the enemies in sight as portraits of their own, lights up whoever's is pointed at, and goes to them by a click", async () => {
    const enemies = () => [...root.querySelectorAll<HTMLButtonElement>(".enemies .tactics-chip")];
    expect(enemies()).toHaveLength(0);
    expect(text("enemies")).toBe("No enemy in sight");
    begin(tactics.battle);
    await untilReady();
    const inSight = tactics.battle.shown.fighters.filter(({ sideId, activity }) => sideId !== tactics.battle.sideId && activity !== "down");
    expect(enemies().map((tile) => tile.getAttribute("data-fighter"))).toEqual(inSight.map(({ id }) => id));
    expect(text("enemies")).toContain(String(inSight.length));
    const [foe] = inSight as [BattleFighter];
    const lit = root.querySelector('[data-testid="lit-fighter"]') as HTMLElement;
    const before = tactics.battle.state;
    enemies()[0]?.dispatchEvent(new Event("pointerenter"));
    screen.frame(0.016);
    expect(text("enemies")).toContain(foe.name);
    expect(lit.classList.contains("pointed")).toBe(true);
    enemies()[0]?.click();
    enemies()[0]?.dispatchEvent(new Event("pointerleave"));
    for (let frame = 0; frame < 20; frame += 1) screen.frame(0.05);
    expect(lit.classList.contains("pointed")).toBe(false);
    const { aim } = screen.stage.sight as Sight;
    expect(Math.hypot(aim.x - foe.at.x, aim.z - foe.at.z)).toBeLessThan(1);
    // Looking at them is no order.
    expect(tactics.battle.state.activation).toEqual(before.activation);
    expect(tactics.battle.state.spent).toEqual(before.spent);
  });

  describe("a fighter's details", () => {
    /** Who a card was made for, in the order asked. */
    let made: string[];
    const shown = () => root.querySelector(".tactics-details [data-card]")?.getAttribute("data-card") ?? null;
    const details = () => button("Details");
    const press = (code: string, on: Element = boardView()) => on.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true }));

    beforeEach(() => {
      made = [];
      screen.offerDetails((fighterId) => {
        made.push(fighterId);
        return card({ marks: { card: fighterId } });
      });
    });

    it("are offered only where there are cards to show", () => {
      expect(details()).toBeDefined();
      close();
      open();
      expect(details()).toBeUndefined();
      const [first] = own() as [BattleFighter];
      chipOf(first).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      expect(shown()).toBeNull();
    });

    it("open by the button on whoever is picked, or the first of several, and close by it, by the cross or by Escape", () => {
      const [first, second] = own() as [BattleFighter, BattleFighter];
      expect(shown()).toBeNull();
      details().click();
      expect(shown()).toBe(first.id);
      expect(details().getAttribute("aria-pressed")).toBe("true");
      expect(root.querySelector(".tactics")?.hasAttribute("data-details"), "the rest gives way").toBe(true);
      details().click();
      expect(shown()).toBeNull();
      expect(root.querySelector(".tactics")?.hasAttribute("data-details")).toBe(false);
      chipOf(second).click();
      expect(shown(), "picking alone opens nothing").toBeNull();
      details().click();
      expect(shown()).toBe(second.id);
      (root.querySelector('.tactics-details [aria-label="Close"]') as HTMLButtonElement).click();
      expect(shown()).toBeNull();
      details().click();
      press("Escape", details());
      expect(shown()).toBeNull();
      expect(details().getAttribute("aria-pressed")).toBe("false");
    });

    it.each(Object.entries(LETTING_GO))("close at %s before that calls off what was ordered ahead", (_, letGo) => {
      const { battle } = tactics;
      begin(battle);
      const [first, second] = own().filter(({ id }) => !battle.state.spent.includes(id)) as [BattleFighter, BattleFighter];
      const enemies = battle.state.battle.fighters.filter(({ sideId }) => sideId !== battle.sideId);
      const farness = ({ x, z }: Point) => Math.min(...enemies.map(({ at }) => Math.hypot(at.x - x, at.z - z)));
      chipOf(first).click();
      battle.handle({ type: "pointAtCell", at: battle.highlights.walks.toSorted((a, b) => farness(b) - farness(a))[0] as Point });
      chipOf(second).click();
      details().click();
      expect(shown()).toBe(second.id);
      expect(battle.isOrderedAhead).toBe(true);
      letGo();
      expect(shown()).toBeNull();
      expect(battle.isOrderedAhead).toBe(true);
      letGo();
      expect(battle.isOrderedAhead).toBe(false);
    });

    it("open on somebody by a right click on their portrait, those picked staying so", () => {
      const [, second] = own() as [BattleFighter, BattleFighter];
      const before = picked();
      const click = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      chipOf(second).dispatchEvent(click);
      expect(click.defaultPrevented, "no menu of the browser's").toBe(true);
      expect(shown()).toBe(second.id);
      expect(picked()).toEqual(before);
    });

    it("once open, follow whoever is picked or clicked last, one who has acted too, and are made again only then", async () => {
      await untilReady();
      const [first, second, third] = own() as [BattleFighter, BattleFighter, BattleFighter];
      details().click();
      press("Tab");
      press("Tab");
      expect(shown()).toBe(second.id);
      begin(tactics.battle);
      chipOf(first).click();
      button("End activation").click();
      chipOf(third).click();
      expect(shown()).toBe(third.id);
      const asked = made.length;
      for (let frame = 0; frame < 5; frame += 1) screen.frame(0.1);
      expect(made).toHaveLength(asked);
      expect(chipOf(first).className).toContain("standing-spent");
      chipOf(first).click();
      expect(shown()).toBe(first.id);
    });

    it("are drawn anew once the battle is drawn another way", () => {
      const [first] = own() as [BattleFighter];
      details().click();
      screen.wear(LOOKS[1] as BoardLook);
      expect(made).toEqual([first.id, first.id]);
      expect(shown()).toBe(first.id);
      details().click();
      screen.wear(LOOKS[0] as BoardLook);
      expect(made).toHaveLength(2);
    });
  });

  it("goes on to the next fighter by Tab and back by Shift and Tab, and picks everybody by Ctrl and A, on the board or after a click on a portrait, and leaves Tab alone among the buttons", async () => {
    await untilReady();
    const [first, second] = own() as [BattleFighter, BattleFighter];
    const press = (on: Element, how: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent("keydown", { code: "Tab", bubbles: true, cancelable: true, ...how });
      on.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(press(boardView())).toBe(true);
    expect(picked()).toEqual([first.id]);
    expect(press(document.body)).toBe(true);
    expect(picked()).toEqual([second.id]);
    expect(press(boardView(), { shiftKey: true })).toBe(true);
    expect(picked()).toEqual([first.id]);
    expect(press(boardView(), { code: "KeyA", ctrlKey: true })).toBe(true);
    expect(picked()).toHaveLength(own().length);
    chipOf(first).click();
    expect(press(button("Pick all"))).toBe(false);
    expect(press(boardView(), { ctrlKey: true })).toBe(false);
    expect(picked()).toEqual([first.id]);
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    chipOf(second).dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
  });

  it.each(Object.entries(LETTING_GO))("lets go of whoever is picked by %s, walking about and in a fight, the view staying where it is", async (_, letGo) => {
    await untilReady();
    letGo();
    expect(picked()).toEqual([]);
    expect(text("hint")).toContain("pick them");
    expect(button("Pick all").disabled).toBe(false);
    begin(tactics.battle);
    screen.frame(1);
    const ready = root.querySelector(".band .tactics-chip.standing-ready") as HTMLButtonElement;
    ready.click();
    expect(picked()).toEqual([ready.dataset["fighter"]]);
    screen.frame(1);
    letGo();
    expect(picked()).toEqual([]);
    expect(text("turn")).toBe("Your turn");
    expect(button("End activation").disabled).toBe(true);
    const moved = vi.spyOn(screen.stage, "lookFrom");
    for (let frame = 0; frame < 5; frame += 1) screen.frame(0.1);
    expect(moved).not.toHaveBeenCalled();
  });

  it("keeps somebody picked at another click on their portrait, as a double click goes to them, and lets them go at one with Shift, in a fight too", () => {
    begin(tactics.battle);
    const chip = root.querySelector(".band .tactics-chip.standing-ready") as HTMLButtonElement;
    chip.click();
    chip.click();
    expect(picked()).toEqual([chip.dataset["fighter"]]);
    chip.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    expect(picked()).toEqual([]);
  });

  it("lets nobody go while the battle opens", () => {
    screen.openWith({ place: "", ...stillAsh() });
    for (const letGo of Object.values(LETTING_GO)) letGo();
    expect(picked()).toHaveLength(own().length);
  });

  it("picks everybody in a box drawn with Shift held, and one on the board by a click, others beside them with Shift", async () => {
    await untilReady();
    const [first, second] = own() as [BattleFighter, BattleFighter];
    const [chest, other] = [chestOf(first), chestOf(second)];
    click(chest.x, chest.y);
    expect(picked()).toEqual([first.id]);
    click(other.x, other.y, true);
    expect(picked()).toEqual([first.id, second.id]);
    drawBox({ x: chest.x - 2, y: chest.y - 2 }, { x: chest.x + 8, y: chest.y + 2 });
    expect(picked()).toContain(first.id);
    expect(picked().length).toBeLessThan(own().length);
    drawBox({ x: 0, y: 0 }, { x: WIDTH, y: HEIGHT });
    expect(picked()).toHaveLength(own().length);
  });

  it("picks those a box is round while it is still drawn, the view staying, and whoever was picked before where it is round nobody or given up", async () => {
    await untilReady();
    const [first, second] = own() as [BattleFighter, BattleFighter];
    const other = chestOf(second);
    click(other.x, other.y);
    screen.frame(1);
    const chest = chestOf(first);
    const corner = { x: chest.x - 2, y: chest.y - 2 };
    shifted("pointerdown", corner);
    shifted("pointermove", { x: chest.x + 8, y: chest.y + 2 });
    expect(picked()).toContain(first.id);
    const moved = vi.spyOn(screen.stage, "lookFrom");
    screen.frame(1);
    expect(moved).not.toHaveBeenCalled();
    shifted("pointermove", { x: corner.x, y: corner.y - 1 });
    expect(picked()).toEqual([second.id]);
    shifted("pointermove", { x: WIDTH, y: HEIGHT });
    shifted("pointercancel", { x: WIDTH, y: HEIGHT });
    expect(picked()).toEqual([second.id]);
  });

  it("draws no box in a fight, where a drag with Shift moves the view as any other", async () => {
    begin(tactics.battle);
    await untilReady();
    const moved = vi.spyOn(screen.stage, "lookFrom");
    const picks = vi.spyOn(tactics.battle, "handle");
    drawBox({ x: 100, y: 100 }, { x: 300, y: 300 });
    expect(moved).toHaveBeenCalled();
    expect(picks).not.toHaveBeenCalled();
  });

  it("stops time by Space while the band walks, takes orders meanwhile, and has it go on by the button", async () => {
    await untilReady();
    boardView().dispatchEvent(new KeyboardEvent("keydown", { code: "Space", bubbles: true }));
    expect(text("turn")).toBe("Paused");
    const before = own().map(({ at }) => at);
    const spot = onScreen(freeSpot());
    click(spot.x, spot.y);
    screen.frame(0.1);
    expect(own().some(({ route }) => route.length > 0)).toBe(true);
    expect(own().map(({ at }) => at)).toEqual(before);
    button("Go on").click();
    screen.frame(0.1);
    expect(own().map(({ at }) => at)).not.toEqual(before);
  });

  it("slams down a sign as the two sides meet, over hexes drawn from then on, and takes it down as the battle is won or gone back in", () => {
    const heard: string[] = [];
    close();
    open({ goesBack: true });
    screen.openWith({ place: "", ...stillAsh(), announce: ({ type }) => heard.push(type) });
    const isUp = () => root.querySelector('[data-testid="fight-sign"]')?.classList.contains("up");
    expect(isUp()).toBe(false);
    meet(tactics.battle);
    expect(isUp()).toBe(true);
    expect(heard).toEqual(["fightBegins"]);
    expect(text("round")).toBe("Round 1");
    expect(text("news-line")).not.toBe("");
    const drawn = vi.spyOn(screen.stage, "drawCells");
    screen.frame(0.016);
    expect(drawn.mock.lastCall?.[1].hasLines).toBe(true);
    root.querySelector<HTMLButtonElement>('.history-tray button[aria-label="Go back: As your band came in"]')?.click();
    expect(isUp()).toBe(false);
    expect(text("round")).toBe("Unnoticed");
  });

  it("puts up a small sign as the last who saw the band falls, and takes it down as others notice them", () => {
    close();
    open({ roster: unbeatableBand(), random: new SeededRandom(OTHERS_STAY_AWAY) });
    const isUp = () => root.querySelector('[data-testid="walking-sign"]')?.classList.contains("up");
    meet(tactics.battle);
    expect(isUp()).toBe(false);
    playOn(tactics.battle, () => tactics.battle.state.phase === "fighting");
    expect(tactics.battle.state.phase).toBe("walking");
    expect(isUp()).toBe(true);
    meet(tactics.battle);
    expect(isUp()).toBe(false);
  });

  it("has everybody made ready from the start, enemies too, so that whoever comes on the board is there at once, in any look", async () => {
    const isExpecting = () => root.querySelector(".tactics")?.hasAttribute("data-expecting");
    const untilNobodyIsExpected = async () => {
      await untilReady();
      for (let frames = 0; frames < 200 && isExpecting(); frames += 1) {
        screen.frame(0.016);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      expect(isExpecting()).toBe(false);
    };
    const expected = vi.spyOn(BattleStage.prototype, "expect");
    screen.offerLooks(LOOKS, () => {});
    pickLook().click();
    (root.querySelector('[data-look="other"]') as HTMLButtonElement).click();
    const bodies = new Set(tactics.shown.battle.cast.fighters.map((fighter) => screen["figures"]?.of(fighter)?.body));
    expect(new Set(expected.mock.lastCall?.[0].map(({ body }) => body))).toEqual(bodies);
    expected.mockRestore();
    screen.frame(0.016);
    expect(isExpecting()).toBe(true);
    await untilNobodyIsExpected();
    begin(tactics.battle);
    screen.frame(0.016);
    expect(root.querySelector(".tactics")?.getAttribute("data-state")).toBe("ready");
  });

  it("ends an activation by key once a fight has begun, and leaves by the banner once the player retreats", () => {
    begin(tactics.battle);
    expect(text("turn")).toBe("Your turn");
    (root.querySelector(".band .tactics-chip.standing-ready") as HTMLButtonElement).click();
    boardView().dispatchEvent(new KeyboardEvent("keydown", { code: "Enter", bubbles: true }));
    expect(tactics.battle.state.sideToAct).toBe("north");
    boardView().dispatchEvent(new KeyboardEvent("keydown", { code: "KeyZ", bubbles: true }));
    for (let frame = 0; frame < 300 && text("turn") !== "Your turn"; frame += 1) screen.frame(0.1);
    expect(text("turn")).toBe("Your turn");
    button("Retreat").click();
    expect(text("banner")).toContain("Defeat");
    button("Count the losses").click();
    expect(reports).toHaveLength(1);
  });

  it("shows the hexes while left Alt is held, wherever on the page the last click was, each lit once", () => {
    openOnHexes();
    begin(tactics.battle);
    const chip = root.querySelector(".band .tactics-chip") as HTMLButtonElement;
    chip.click();
    const drawn = vi.spyOn(screen.stage, "drawCells");
    const litNow = () => {
      screen.frame(0.016);
      return drawn.mock.calls.at(-1)![1];
    };
    const lit = () => board()["cells"]["fills"]!.mesh.thinInstanceCount;
    expect(litNow().open).toEqual([]);
    const { walks } = tactics.battle.highlights;
    expect(lit()).toBe(walks.length + 1);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "AltLeft", altKey: true, bubbles: true }));
    const { open, closed, acting } = litNow();
    expect(acting).not.toBeNull();
    expect(closed).toEqual(grid().closed);
    expect(lit()).toBe(open.length + closed.length + 1);
    document.body.dispatchEvent(new KeyboardEvent("keyup", { code: "AltLeft", bubbles: true }));
    expect(litNow().open).toEqual([]);
    expect(lit()).toBe(walks.length + 1);
  });

  it("stands still for a moment as a blow wounds somebody, and then goes on", () => {
    const clock = () => tactics.shown.battle.picture.clock;
    const passes = () => {
      const before = clock();
      screen.frame(0.1);
      return clock() - before;
    };
    expect(passes()).toBeCloseTo(0.1);
    const { id } = tactics.shown.battle.picture.fighters[0]!;
    screen["hear"]({ type: "blowLanded", attackerId: id, defenderId: id, wounds: 2, isCritical: false });
    expect(passes()).toBe(0);
    expect(passes()).toBeLessThan(0.1);
    expect(passes()).toBeCloseTo(0.1);
  });

  it("tags an enemy the fighter acting may strike with the chance to hit, says more to whoever points at it, and says what the strike did, and beside them what it came to", () => {
    begin(tactics.battle);
    const battle = tactics.battle;
    const first = battle.state.battle.fighters.find((fighter) => fighter.sideId === "south") as BattleFighter;
    const enemy = battle.state.battle.fighters.find((fighter) => fighter.sideId === "north") as BattleFighter;
    const next = grid().within(first.at, 1).find((cell) => grid().touches(cell, first.at) && !battle.state.battle.fighters.some((one) => grid().crowds(one.at, cell))) as Point;
    const session = battle["deps"].session;
    session["current"] = { ...session.state, battle: { ...session.state.battle, fighters: session.state.battle.fighters.map((one) => (one.id === enemy.id ? { ...one, at: next } : one)) } };
    (root.querySelector(`.tactics-chip[data-fighter="${first.id}"]`) as HTMLButtonElement).click();
    screen.frame(0.016);
    const odds = root.querySelector('[data-testid="hit-chance"]');
    expect(odds?.textContent).toMatch(/^\d+%$/);
    expect(odds?.getAttribute("aria-description")).toMatch(/\d+ to \d+ damage/u);
    const mark = () => root.querySelector('[data-testid="blow-mark"]');
    // What the enemy's own blow came to may still be shown.
    for (let frame = 0; frame < 30 && mark(); frame += 1) screen.frame(0.1);
    const before = text("news-line");
    battle.handle({ type: "pointAtFighter", fighterId: enemy.id });
    expect(text("news-line")).toBe(before);
    expect(mark()).toBeNull();
    const told = vi.spyOn(screen.stage, "announce");
    screen.frame(1);
    expect(text("news-line")).toContain(`${first.name} strikes`);
    expect(mark()?.getAttribute("data-fighter")).toBe(enemy.id);
    // It lies over fighters' names, or the striker's could hide it.
    expect(root.querySelector(".view-overlay")!.compareDocumentPosition(mark()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const wounds = told.mock.calls.flatMap(([event]) => (event.type === "blowLanded" ? [event.wounds] : []))[0] as number;
    expect(mark()?.getAttribute("aria-label")).toMatch(wounds > 0 ? new RegExp(`^${wounds} damage$`, "u") : /miss/iu);
    // The board hears of it too, to show it; once the screen is closed, it no longer does.
    expect(told).toHaveBeenCalledWith(expect.objectContaining({ type: "blowLanded", attackerId: first.id, defenderId: enemy.id }));
    told.mockClear();
    screen.dispose();
    battle.handle({ type: "retreat" });
    expect(battle.state.phase).toBe("over");
    expect(told).not.toHaveBeenCalled();
  });

  it("shows whoever acts their action points over their own head, those a click would take told apart, what the way to the mouse costs and leaves, and over an enemy they can't attack why", () => {
    begin(tactics.battle);
    const { battle } = tactics;
    const [first, enemy] = ["south", "north"].map((side) => battle.shown.fighters.find(({ sideId }) => sideId === side)) as [BattleFighter, BattleFighter];
    (root.querySelector(`.tactics-chip[data-fighter="${first.id}"]`) as HTMLButtonElement).click();
    const pointAt = (spot: CanvasSpot) => {
      mouse("pointermove", spot.x, spot.y);
      screen.frame(0.016);
    };
    screen.frame(0.016);
    const meter = () => root.querySelector(`[data-testid="fighter-tag"][data-fighter="${first.id}"] [data-testid="points-left"]`) as HTMLElement;
    const { left, whole } = battle.turn!;
    expect(meter().getAttribute("aria-label")).toBe(`${left} of ${whole} action points`);
    expect(meter().dataset["spends"]).toBe("0");
    pointAt(farthestOnScreen(battle.highlights.walks));
    const way = battle.highlights.way!;
    expect(meter().dataset["spends"]).toBe(String(way.points));
    expect(text("way-leaves")).toBe(way.leaves);
    expect(battle.highlights.aims).toEqual([]);
    pointAt(chestOf(enemy));
    expect(root.querySelector(`[data-testid="fighter-tag"][data-fighter="${enemy.id}"] [data-testid="why-not"]`)?.textContent).toMatch(/\w/u);
    expect(meter().dataset["spends"]).toBe("0");
  });

  it("has a button over whoever acts for each thing of their own they can do, pressed while their next blow is to be that, which tells what it does", () => {
    begin(tactics.battle);
    const { battle } = tactics;
    const isAbleTo = ({ id }: BattleFighter) => {
      (root.querySelector(`.tactics-chip[data-fighter="${id}"]`) as HTMLButtonElement).click();
      screen.frame(0.016);
      return battle.asks.length > 0;
    };
    const able = own().find(isAbleTo) ?? expect.fail("Nobody of the band can do anything of their own");
    const asks = () => [...root.querySelectorAll<HTMLButtonElement>(`[data-testid="fighter-tag"][data-fighter="${able.id}"] [data-testid="asks"] button`)];
    expect(asks().map(({ textContent }) => textContent)).toEqual(battle.asks.map(({ label }) => label));
    expect(root.querySelectorAll('[data-testid="asks"]')).toHaveLength(1);
    expect(asks()[0]?.getAttribute("aria-pressed")).toBe("false");
    asks()[0]?.click();
    screen.frame(0.016);
    expect(battle.asks[0]?.isAsked).toBe(true);
    expect(asks()[0]?.getAttribute("aria-pressed")).toBe("true");
    expect(tipOf(asks()[0]!)).toContain(battle.asks[0]?.tells);
  });

  it("changes how the battle is drawn from the bar while it goes on, and remembers the look chosen", async () => {
    const remembered: string[] = [];
    screen.offerLooks(LOOKS, (id) => remembered.push(id));
    await untilReady();
    const before = screen.stage;
    const placed = tactics.battle.state.battle.fighters.length;
    pickLook().click();
    (root.querySelector('[data-look="other"]') as HTMLButtonElement).click();
    expect(remembered).toEqual(["other"]);
    expect(screen.stage).not.toBe(before);
    // Said at once: on a slow machine the next frame may take seconds to come.
    expect(root.querySelector(".tactics")?.getAttribute("data-state")).toBe("loading");
    screen.frame(0.016);
    expect(root.querySelector(".tactics")?.getAttribute("data-state")).toBe("loading");
    await untilReady();
    expect(tactics.battle.state.battle.fighters).toHaveLength(placed);
    expect(pickLook().querySelector(".choice-now")?.textContent).toBe("other");
  });

  it("wears the look of the same name at once when others are offered, shown its board as it asks, the battle going on", async () => {
    await untilReady();
    const { stage: before } = screen;
    const { board } = tactics.shown.battle.picture;
    const night = { ...board, mood: { ...board.mood, darkness: 100 } };
    screen.offerLooks(LOOKS, () => {});
    expect(screen.stage).toBe(before);
    screen.offerLooks(LOOKS.map((look) => ({ ...look, boardAs: () => night })), () => {});
    expect(screen.stage).not.toBe(before);
    const drawn = vi.spyOn(screen.stage, "draw");
    screen.frame(0.016);
    expect(drawn.mock.calls.at(-1)?.[0].field.board).toBe(night);
    expect(tactics.shown.battle.picture.board).toBe(board);
  });

  it("opens with a splash that the panels wait for, and then is the battle it would have been", async () => {
    screen.openWith({ place: "Rob the toll-gate", ...stillAsh() });
    const opening = () => root.querySelector(".tactics")?.getAttribute("data-opening");
    expect(opening()).toBe("waiting");
    screen.frame(0.016);
    const start = screen.stage.sight;
    await untilReady();
    screen.frame(0.1);
    expect(opening()).toBe("field");
    expect(screen.stage.sight).not.toEqual(start);
    root.querySelector('[data-testid="battle-opening"]')?.dispatchEvent(new Event("pointerdown"));
    screen.frame(0.1);
    expect(opening()).toBe("over");
    expect(screen.stage.sight?.yaw).toBeCloseTo(start?.yaw ?? NaN);
    expect(screen.stage.sight?.metresHigh).toBeCloseTo(start?.metresHigh ?? NaN);
    for (let frame = 0; frame < 20; frame += 1) screen.frame(0.1);
    expect(root.querySelector('[data-testid="battle-opening"]')).toBeNull();
    const spot = onScreen(freeSpot());
    click(spot.x, spot.y);
    expect(own().some(({ route }) => route.length > 0)).toBe(true);
  });

  describe("made ready while something else is shown", () => {
    const element = () => root.querySelector(".tactics") as HTMLElement;
    const script = { place: "", ...stillAsh() };
    const isAllThere = () => screen.stage.isReady && !screen.stage.isExpecting;
    const tab = () => document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "Tab", key: "Tab", bubbles: true }));
    let arrive = () => {};
    const untilItIsAllThere = () =>
      expect.poll(() => {
        screen.frame(0.1);
        return isAllThere();
      }).toBe(true);

    beforeEach(() => screen.openWith(script, new Promise((resolve) => (arrive = resolve))));

    it("stays out of sight with nothing going on and no key heard, until it opens", async () => {
      const clock = () => tactics.battle.state.battle.clock;
      const [before, everybody] = [clock(), picked()];
      await untilItIsAllThere();
      tab();
      screen.frame(0.1);
      expect(element().hasAttribute("data-unseen")).toBe(true);
      expect(element().getAttribute("data-state")).toBe("loading");
      expect(element().hasAttribute("data-opening")).toBe(false);
      expect([clock(), picked()]).toEqual([before, everybody]);
    });

    it("opens with its splash, everybody there at once, and hears keys from then on", async () => {
      await untilItIsAllThere();
      arrive();
      await expect.poll(() => element().getAttribute("data-opening")).toBe("waiting");
      expect(element().hasAttribute("data-unseen")).toBe(false);
      screen.frame(0.016);
      expect(element().getAttribute("data-state")).toBe("ready");
      root.querySelector('[data-testid="battle-opening"]')?.dispatchEvent(new Event("pointerdown"));
      for (let frame = 0; frame < 20; frame += 1) screen.frame(0.1);
      const everybody = picked();
      tab();
      expect(picked()).not.toEqual(everybody);
    });

    it("doesn't draw a picture that nobody sees again and again", async () => {
      await untilItIsAllThere();
      const drawn = vi.spyOn(screen.stage, "render");
      for (let frame = 0; frame < 5; frame += 1) screen.frame(0.1);
      expect(drawn).not.toHaveBeenCalled();
    });

    it("never opens once it has been left", async () => {
      const left = element();
      screen.dispose();
      arrive();
      await new Promise((resolve) => setTimeout(resolve));
      expect(left.hasAttribute("data-opening")).toBe(false);
    });
  });

  it("waits under its opening, and then looks at whoever comes in sight at once", async () => {
    close();
    const start: Sight = { aim: { x: 18, z: 4 }, yaw: 0, pitch: 1, metresHigh: 10 };
    open({}, lookNamed("near", new SightKeeper(() => start)));
    screen.openWith({ place: "", ...stillAsh() });
    // Somebody of the enemy stands before the band, to be seen from the first moment on, and out of the view the battle opens with.
    const { session } = tactics.battle["deps"];
    const space = grid();
    const steps = (cell: Point) => Math.min(...own().map(({ at }) => space.distance(cell, at)));
    const ahead = space.cells.filter((cell) => Math.round(steps(cell)) === 10).reduce((best, cell) => (cell.x > best.x ? cell : best));
    const [enemy] = session.state.battle.fighters.filter(({ sideId }) => sideId !== tactics.battle.sideId) as [BattleFighter];
    session["current"] = { ...session.state, battle: { ...session.state.battle, fighters: session.state.battle.fighters.map((one) => (one.id === enemy.id ? { ...one, at: ahead, facing: { x: 0, z: 1 } } : one)) } };
    const clock = () => tactics.battle.state.battle.clock;
    const before = clock();
    await untilReady();
    for (let frame = 0; frame < 20; frame += 1) screen.frame(0.1);
    expect(clock()).toBe(before);
    root.querySelector('[data-testid="battle-opening"]')?.dispatchEvent(new Event("pointerdown"));
    for (let frame = 0; frame < 30; frame += 1) screen.frame(0.1);
    expect(clock()).toBeGreaterThan(before);
    expect(text("news-line")).toContain(enemy.name);
    const { aim } = screen.stage.sight as Sight;
    expect(Math.hypot(aim.x - ahead.x, aim.z - ahead.z)).toBeLessThan(Math.hypot(start.aim.x - ahead.x, start.aim.z - ahead.z));
  });

  /** Has one fighter of each side left, beside each other: this side's a wound from falling, the other's a hand that hardly ever misses. Tells where the weak one stands. */
  const nearlyBeaten = (sideId: string): Point => {
    const { battle } = tactics;
    const space = grid();
    const session = battle["deps"].session;
    const { fighters } = battle.state.battle;
    const [first] = fighters.filter((fighter) => fighter.sideId === "south") as [BattleFighter];
    const [last] = fighters.filter((fighter) => fighter.sideId === "north") as [BattleFighter];
    const beside = space.neighbours(first.at).find((cell) => !fighters.some((one) => space.sameCell(one.at, cell))) as Point;
    const left = (one: BattleFighter): BattleFighter => ({ ...one, at: one.id === last.id ? beside : one.at, woundsLeft: one.sideId === sideId ? 1 : one.wounds, stats: one.sideId === sideId ? one.stats : { ...one.stats, fight: 20 } });
    const nearlyOver = (one: BattleFighter): BattleFighter => (one.id === first.id || one.id === last.id ? left(one) : { ...one, woundsLeft: 0, activity: "down" });
    session["current"] = { ...session.state, unaware: [], spent: [], battle: { ...session.state.battle, fighters: fighters.map(nearlyOver) } };
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    battle.handle(sideId === "north" ? { type: "pointAtFighter", fighterId: last.id } : { type: "endActivation" });
    return sideId === "north" ? beside : first.at;
  };
  const ending = () => root.querySelector(".tactics")?.getAttribute("data-ending");
  /** Has the end told as a player sees it, and keeps what others may go along with. */
  const hearEnding = (): readonly string[] => {
    const heard: string[] = [];
    screen.endWith({ ...stillAsh(), announce: ({ type }) => heard.push(type) });
    return heard;
  };

  it("is lost with the band's last fall, which is looked at, then its splash, then the banner, and is left through the dark", async () => {
    const heard = hearEnding();
    begin(tactics.battle);
    await untilReady();
    const at = nearlyBeaten("south");
    for (let frame = 0; frame < 100 && ending() !== "fall"; frame += 1) screen.frame(0.1);
    expect(tactics.battle.state.battle.winner).toBe("north");
    expect(ending()).toBe("fall");
    for (let frame = 0; frame < 25; frame += 1) screen.frame(0.1);
    expect(screen.stage.sight?.aim.x).toBeCloseTo(at.x, 0);
    expect(screen.stage.sight?.aim.z).toBeCloseTo(at.z, 0);
    for (let frame = 0; frame < 60 && ending() !== "told"; frame += 1) screen.frame(0.1);
    expect(ending()).toBe("told");
    button("Count the losses").click();
    expect(reports).toHaveLength(0);
    await expect.poll(() => reports).toHaveLength(1);
    expect(heard).toEqual(["lastFall", "defeat", "leavingField"]);
  });

  it("goes on once the last of the enemy has fallen, a sign saying so, until the player finishes the mission, which is then won at once", async () => {
    const heard = hearEnding();
    begin(tactics.battle);
    await untilReady();
    const { battle } = tactics;
    const [finish, retreat] = [() => button("Finish the mission"), () => button("Retreat")];
    expect([finish(), retreat()].map(Boolean)).toEqual([false, true]);
    nearlyBeaten("north");
    for (let frame = 0; frame < 100 && battle.state.phase === "fighting"; frame += 1) screen.frame(0.1);
    screen.frame(0.1);
    expect([battle.state.phase, ending()]).toEqual(["walking", null]);
    expect(root.querySelector('[data-testid="walking-sign"]')?.classList.contains("up")).toBe(true);
    expect(text("walking-sign")).toContain(text("round"));
    expect([finish(), retreat()].map(Boolean)).toEqual([true, false]);
    battle.handle({ type: "pointAtCell", at: { x: 5, z: 5 } });
    for (let frame = 0; frame < 100; frame += 1) screen.frame(0.1);
    expect(battle.state.phase).toBe("walking");
    finish().click();
    expect(battle.state.battle.winner).toBe("south");
    expect(ending()).toBe("title");
    for (let frame = 0; frame < 60 && ending() !== "told"; frame += 1) screen.frame(0.1);
    button("Count the losses").click();
    await expect.poll(() => reports).toHaveLength(1);
    expect(heard).toEqual(["victory", "leavingField"]);
  });

  it("says over what the band came for what it is, shows the way out once somebody has it, and ends by whoever got away with it", async () => {
    screen.endWith({ ...stillAsh() });
    const { battle } = tactics;
    const space = grid();
    const session = battle["deps"].session;
    const [first] = own() as [BattleFighter];
    const isFree = (cell: Point, but: readonly Point[]) => space.isOpen(cell) && ![...battle.state.battle.fighters.map(({ at }) => at), ...but].some((one) => space.crowds(one, cell));
    const near = (from: Point, but: readonly Point[] = []) => space.within(from, 2).find((cell) => space.distance(cell, from) >= 1 && isFree(cell, but)) as Point;
    const at = near(first.at);
    const wayOut = [near(at, [first.at])];
    session["current"] = { ...session.state, battle: { ...session.state.battle, prize: { propId: "strongbox", name: "the strongbox", sideId: "south", at, wayOut, carrierId: null } } };
    await untilReady();
    screen.frame(0.1);
    const signOver = () => root.querySelector<HTMLElement>('[data-testid="goal-sign"]');
    const sign = () => signOver()?.textContent;
    expect(sign()).toBe("The strongbox");
    expect(battle.highlights.wayOut).toEqual([]);
    const before = text("goal");
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    signOver()!.getBoundingClientRect = () => new DOMRect(300, 200, 100, 24);
    // The stage finds whoever crowds round the box under the mouse, but the sign stands over them all.
    screen.stage.pick = () => ({ fighterId: own()[1]!.id });
    click(350, 210);
    for (let frame = 0; frame < 40 && sign() === "The strongbox"; frame += 1) screen.frame(0.1);
    expect(sign()).toMatch(/way out/i);
    expect(battle.highlights.wayOut).toEqual(wayOut);
    expect(text("goal")).not.toBe(before);
    battle.handle({ type: "pointAtCell", at: wayOut[0]! });
    for (let frame = 0; frame < 60 && battle.state.phase !== "over"; frame += 1) screen.frame(0.1);
    expect(battle.state.battle.winner).toBe("south");
    screen.frame(0.1);
    expect(sign()).toBeUndefined();
    expect(root.querySelector(".tactics")?.getAttribute("data-ending")).toBe("fall");
    for (let frame = 0; frame < 25; frame += 1) screen.frame(0.1);
    expect(screen.stage.sight?.aim.x).toBeCloseTo(wayOut[0]!.x, 0);
    expect(screen.stage.sight?.aim.z).toBeCloseTo(wayOut[0]!.z, 0);
  });

  it("says over what is to be broken down how much of it still holds, and ends by whoever broke it, from far enough to see it fall", async () => {
    screen.endWith({ ...stillAsh() });
    const { battle } = tactics;
    const { session } = battle["deps"];
    const [first] = own() as [BattleFighter];
    const gate = { at: { x: first.at.x, z: first.at.z + 0.9 }, turn: 0, width: 4, depth: 0.5 };
    const barrier = (holdsStill: number) => ({ sideId: "south", propId: "leaf", name: "the gate", holds: 10, holdsStill, grounds: [gate] });
    const holding = (holdsStill: number) => void (session["current"] = { ...session.state, battle: { ...session.state.battle, barrier: barrier(holdsStill) } });
    holding(10);
    await untilReady();
    const left = () => {
      screen.frame(0.1);
      return root.querySelector<HTMLElement>('[data-testid="goal-sign"] .wound-fill')?.style.getPropertyValue("--left");
    };
    expect(left()).toBe("1");
    holding(5);
    expect(left()).toBe("0.5");
    holding(0.5);
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    battle.handle({ type: "pointAtBarrier" });
    for (let frame = 0; frame < 60 && battle.state.phase !== "over"; frame += 1) screen.frame(0.1);
    expect(battle.state.battle.winner).toBe("south");
    for (let frame = 0; frame < 28; frame += 1) screen.frame(0.1);
    expect(root.querySelector(".tactics")?.getAttribute("data-ending")).toBe("lying");
    expect(screen.stage.sight?.aim.x).toBeCloseTo(first.at.x, 0);
    expect(screen.stage.sight!.metresHigh).toBeGreaterThan(CLOSE_HIGH);
  });

  it("has a battle ended as picked behind a wrench, where the player may, and waits while they pick", () => {
    expect(root.querySelector("[data-testid=end-battle] .admin-tool")).toBeNull();
    close();
    open({ injuries: context().ruleset.injuries });
    begin(tactics.battle);
    const wrench = root.querySelector("[data-testid=end-battle] .admin-tool") as HTMLButtonElement;
    const clock = () => tactics.battle.state.battle.clock;
    screen.frame(0.1);
    wrench.click();
    const before = clock();
    screen.frame(0.1);
    expect(clock()).toBe(before);

    const lines = () => [...root.querySelectorAll<HTMLButtonElement>(".end-battle-fighter")];
    const choice = (name: string) => [...root.querySelectorAll<HTMLButtonElement>(".end-battle-fates .debug-choice")].find((each) => each.textContent === name);
    expect(lines()).toHaveLength(tactics.battle.state.battle.fighters.filter((fighter) => fighter.sideId === "south").length);
    expect(choice("Dead")).toBeUndefined();
    lines()[1]?.click();
    choice("Dead")?.click();
    expect(choice("Dead")?.getAttribute("aria-pressed")).toBe("true");
    expect(lines()[1]?.textContent).toContain("Dead");
    lines()[0]?.click();
    expect(lines().map((line) => line.getAttribute("aria-expanded")).filter((open) => open === "true")).toHaveLength(1);
    lines()[0]?.click();
    expect(choice("Dead")).toBeUndefined();
    button("Defeat").click();
    button("End the battle").click();
    expect(root.querySelector("[data-testid=end-battle] .admin-tool")).toBeNull();
    expect(text("banner")).toContain("Defeat");
    screen.frame(0.1);
    expect(clock()).toBeGreaterThan(before);
    button("Count the losses").click();
    expect(reports[0]?.fighters.map(({ takenOut }) => takenOut?.injuryId ?? null).filter((injury) => injury !== null)).toEqual(["dead"]);
  });

  describe("for a player who may go back", () => {
    // Nobody of theirs falls, so whoever has acted is there to be counted.
    beforeEach(() => {
      close();
      open({ goesBack: true, roster: unbeatableBand() });
    });

    const tray = () => root.querySelector<HTMLElement>(".history-tray");
    const wayBack = (label: string) => root.querySelector<HTMLButtonElement>(`.history-tray button[aria-label="${label}"]`)!;
    const spent = () => [...root.querySelectorAll(".band .tactics-chip.standing-spent .chip-name")].map((name) => name.textContent);
    it("takes a turn back from the hourglass, which closes, and offers the moment left", () => {
      begin(tactics.battle);
      const [first, second] = [passTurn(), passTurn()];
      expect(spent()).toEqual([first, second]);
      root.querySelector<HTMLButtonElement>("[data-testid=history] .admin-tool")?.click();
      expect(tray()?.hidden).toBe(false);
      const clock = tactics.battle.state.battle.clock;
      screen.frame(0.1);
      expect(tactics.battle.state.battle.clock).toBe(clock);
      wayBack(`Go back: Before ${second} acted`).click();
      expect(tray()?.hidden).toBe(true);
      expect(spent()).toEqual([first]);
      expect(tray()?.querySelector(".history-undo")).not.toBeNull();
    });

    it("wipes the board clean of the blood that was spilt since", () => {
      begin(tactics.battle);
      passTurn();
      const clean = vi.spyOn(Spatter.prototype, "clean");
      wayBack("Go back: As your band came in").click();
      expect(clean).toHaveBeenCalled();
      expect(text("round")).toBe("Unnoticed");
    });

    it("takes back the end, its splash too, and tells it again when it comes again", () => {
      const heard: string[] = [];
      screen.endWith({ ...stillAsh(), announce: ({ type }) => heard.push(type) });
      const ending = () => root.querySelector(".tactics")?.getAttribute("data-ending") ?? null;
      begin(tactics.battle);
      for (const time of [1, 2]) {
        passTurn();
        button("Retreat").click();
        for (let frame = 0; frame < 80 && ending() !== "told"; frame += 1) screen.frame(0.1);
        expect(ending()).toBe("told");
        expect(heard.filter((type) => type === "defeat")).toHaveLength(time);
        button("Back to my last turn").click();
        expect(ending()).toBeNull();
        expect(root.querySelector('[data-testid="battle-ending"]')).toBeNull();
        expect(text("banner")).toBeUndefined();
        expect(text("turn")).toBe("Your turn");
      }
      expect(reports).toHaveLength(0);
    });
  });

  describe("on ground with a house of several floors", () => {
    beforeEach(() => {
      close();
      open({ encounter: foughtOn("sunken-farm") });
    });

    /** Has the first of the band stand in the middle of these floors of that house, one on each, with no enemy anywhere to look at. */
    function putOn(levels: readonly Level[]): readonly BattleFighter[] {
      const { session } = tactics.battle["deps"];
      const { battle } = session.state;
      const { floors } = battle.board;
      const tall = floors.find(({ at }) => levelOf(at) > 0)!;
      const awayFrom = (from: Point) => (cell: Point) => Math.hypot(cell.x - from.x, cell.z - from.z);
      const middleOf = (level: Level) => {
        const floor = floors.find(({ at }) => at.x === tall.at.x && at.z === tall.at.z && levelOf(at) === level)!;
        return grid().cells.filter((cell) => isOnFloor(floor, cell)).toSorted((one, other) => awayFrom(floor.at)(one) - awayFrom(floor.at)(other))[0]!;
      };
      const places = levels.map(middleOf);
      session["current"] = { ...session.state, battle: { ...battle, fighters: own().map((fighter, index) => ({ ...fighter, at: places[index] ?? fighter.at })) } };
      return own();
    }
    /** Which floor is shown, as the picker of floors says and as the board is drawn. */
    const shownFloor = () => {
      const drawn = vi.spyOn(screen.stage, "draw");
      screen.frame(0.016);
      const [pressed, ...others] = [...root.querySelectorAll('[data-testid="storeys"] [aria-pressed="true"]')].map(({ textContent }) => textContent);
      expect(others).toEqual([]);
      expect(drawn.mock.lastCall![0].storeys!.level).toBe(FLOORS.get(pressed!));
      return pressed;
    };
    const press = (code: string) => {
      const event = new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true });
      boardView().dispatchEvent(event);
      return event.defaultPrevented;
    };
    const FLOORS = new Map<string, Level>([["Roofs", 0], ["Upper floor", 1], ["Ground", 0], ["Cellar", -1]]);

    it("shows that of whoever is picked, and tells who is on another by a name with an arrow up or down", async () => {
      await untilReady();
      const [high, low, deep] = putOn([1, 0, -1]) as [BattleFighter, BattleFighter, BattleFighter];
      const tags = () => new Map([...root.querySelectorAll<HTMLElement>('[data-testid="fighter-tag"]')].map((tag) => [tag.dataset["fighter"], tag.querySelector(".storey-arrow")?.className.replace("storey-arrow ", "") ?? ""]));
      for (const [who, floor, arrows] of [[high, "Upper floor", [[high.id, ""], [low.id, "below"], [deep.id, "below"]]], [low, "Ground", [[low.id, ""], [high.id, "above"], [deep.id, "below"]]], [deep, "Cellar", [[deep.id, ""], [high.id, "above"], [low.id, "above"]]]] as const) {
        chipOf(who).click();
        expect(shownFloor()).toBe(floor);
        expect(tags()).toEqual(new Map(arrows));
      }
    });

    it("turns to another by its button or by Page Up and Page Down, and no further than the house goes, until somebody else is picked", async () => {
      await untilReady();
      const [low, other] = putOn([0]) as [BattleFighter, BattleFighter];
      chipOf(low).click();
      expect(shownFloor()).toBe("Ground");
      for (const [code, floor] of [["PageUp", "Upper floor"], ["PageUp", "Roofs"], ["PageUp", "Roofs"], ["PageDown", "Upper floor"], ["PageDown", "Ground"], ["PageDown", "Cellar"], ["PageDown", "Cellar"]] as const) {
        expect(press(code)).toBe(true);
        expect(shownFloor()).toBe(floor);
      }
      button("Upper floor").click();
      expect(shownFloor()).toBe("Upper floor");
      chipOf(other).click();
      expect(shownFloor()).toBe("Roofs");
    });

    it("turns to another by the wheel with Ctrl held, a floor at each push, and the wheel alone only goes nearer", async () => {
      await untilReady();
      chipOf(putOn([0])[0]!).click();
      expect(shownFloor()).toBe("Ground");
      const zoomed = vi.spyOn(screen.stage, "zoom");
      for (const [way, floor] of [[UP, "Upper floor"], [UP, "Roofs"], [UP, "Roofs"], [DOWN, "Upper floor"], [DOWN, "Ground"], [DOWN, "Cellar"], [DOWN, "Cellar"]] as const) {
        wheel(way);
        screen.frame(0.016);
        expect(shownFloor()).toBe(floor);
      }
      expect(zoomed).not.toHaveBeenCalled();
      wheel(UP, false);
      screen.frame(0.016);
      expect(shownFloor()).toBe("Cellar");
      expect(zoomed).toHaveBeenCalled();
    });

    it("goes back to the floor of whoever is picked at another click on them", async () => {
      await untilReady();
      const [high] = putOn([1]) as [BattleFighter];
      chipOf(high).click();
      expect(shownFloor()).toBe("Upper floor");
      wheel(DOWN);
      expect(shownFloor()).toBe("Ground");
      chipOf(high).click();
      expect(shownFloor()).toBe("Upper floor");
    });

    it("goes to the floor of an enemy in sight who acts, whatever the player had turned to", async () => {
      await untilReady();
      const [high] = putOn([1]) as [BattleFighter];
      const { session } = tactics.battle["deps"];
      const enemy: BattleFighter = { ...high, id: "guard", sideId: "north" };
      session["current"] = { ...session.state, phase: "fighting", sideToAct: "north", battle: { ...session.state.battle, fighters: [...own(), enemy] } };
      for (const floor of ["Upper floor", "Ground"]) {
        wheel(DOWN);
        expect(shownFloor()).toBe(floor);
      }
      session["current"] = { ...session.state, activation: { fighterId: enemy.id, did: [walkedBy(1)] } };
      expect(shownFloor()).toBe("Upper floor");
    });

    it("goes to one on another floor at a double click, and picks in a box only those seen", async () => {
      await untilReady();
      const [high, low] = putOn([1, 0]) as [BattleFighter, BattleFighter];
      chipOf(low).click();
      expect(shownFloor()).toBe("Ground");
      chipOf(high).dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      for (let frame = 0; frame < 20; frame += 1) screen.frame(0.1);
      expect(shownFloor()).toBe("Upper floor");
      drawBox({ x: 0, y: 0 }, { x: WIDTH, y: HEIGHT });
      expect(picked()).toContain(high.id);
      expect(picked()).not.toContain(low.id);
    });
  });

  it("offers no floors to turn to where no house has any, and leaves Page Up to the page", () => {
    close();
    open({ encounter: foughtOn("woods") });
    screen.frame(0.016);
    expect(root.querySelector('[data-testid="storeys"] button')).toBeNull();
    const event = new KeyboardEvent("keydown", { code: "PageUp", bubbles: true, cancelable: true });
    boardView().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("offers no way back otherwise", () => {
    expect(root.querySelector("[data-testid=history] .admin-tool")).toBeNull();
    begin(tactics.battle);
    button("Retreat").click();
    expect(text("banner")).not.toContain("Back to my last turn");
  });

  it("brings those through whom a fight begins into view, and picks an enemy there by a click on it", async () => {
    await untilReady();
    meet(tactics.battle);
    for (let frame = 0; frame < 15; frame += 1) screen.frame(0.1);
    const pointAt = vi.spyOn(tactics.battle, "handle");
    const seen = tactics.battle.shown.fighters.find((fighter) => fighter.sideId === "north") as BattleFighter;
    const spot = chestOf(seen);
    expect(spot.x > 0 && spot.x < WIDTH && spot.y > 0 && spot.y < HEIGHT).toBe(true);
    click(spot.x, spot.y);
    expect(pointAt).toHaveBeenLastCalledWith({ type: "pointAtFighter", fighterId: seen.id, add: false });
    click(-50, -50);
    screen.dispose();
    screen.frame(0.016);
  });

  it("shows whoever is looked at clear of what a page lays over the board itself", async () => {
    const LAID_TO = 300;
    screen.layBesides((place) => ({ ...box({ name: "laid-over" }), place }));
    root.querySelector(".laid-over")!.getBoundingClientRect = () => new DOMRect(0, 0, WIDTH, LAID_TO);
    await untilReady();
    meet(tactics.battle);
    for (let frame = 0; frame < 15; frame += 1) screen.frame(0.1);
    const seen = tactics.battle.shown.fighters.find((fighter) => fighter.sideId === "north") as BattleFighter;
    expect(chestOf(seen).y).toBeGreaterThan(LAID_TO);
  });

  it("points at what is to be broken down that a click is on", async () => {
    await untilReady();
    const pointAt = vi.spyOn(tactics.battle, "handle");
    vi.spyOn(BattleStage.prototype, "pick").mockReturnValueOnce({ barrier: true });
    click(WIDTH / 2, HEIGHT / 2);
    expect(pointAt).toHaveBeenLastCalledWith({ type: "pointAtBarrier" });
  });

  it("points at the door that a click is on, and shows the houses' insides while left Alt is held", async () => {
    await untilReady();
    const pointAt = vi.spyOn(tactics.battle, "handle");
    vi.spyOn(BattleStage.prototype, "pick").mockReturnValueOnce({ doorId: "the back door" });
    click(WIDTH / 2, HEIGHT / 2);
    expect(pointAt).toHaveBeenLastCalledWith({ type: "pointAtDoor", doorId: "the back door" });
    const drawn = vi.spyOn(BattleStage.prototype, "draw");
    const looksInside = () => {
      screen.frame(0.016);
      return drawn.mock.lastCall![0].looksInside;
    };
    expect(looksInside()).toBe(false);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "AltLeft", altKey: true, bubbles: true }));
    expect(looksInside()).toBe(true);
    document.body.dispatchEvent(new KeyboardEvent("keyup", { code: "AltLeft", bubbles: true }));
    expect(looksInside()).toBe(false);
  });
});
