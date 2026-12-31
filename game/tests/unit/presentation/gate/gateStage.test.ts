// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { babylonCamps } from "../../../../src/presentation/camp/babylon/babylonCamp";
import { smoothArt } from "../../../../src/presentation/camp/babylon/campArt";
import { neverJumps } from "../../../../src/presentation/camp/framePace";
import { POSES } from "../../../../src/presentation/camp/road/poses";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { pageView } from "../../../../src/presentation/dom/ui/pageView";
import { FIRST_ROW } from "../../../../src/presentation/gate/gateGround";
import type { GatePlay } from "../../../../src/presentation/gate/gateStage";
import { GateStage } from "../../../../src/presentation/gate/gateStage";
import { secondsOf } from "../../../../src/presentation/speech/speech";
import { box } from "../../../../src/presentation/ui/pieces";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { CAMP_CLIPS, LOOK } from "../camp/campFixtures";
import { NullStage } from "../camp/nullStage";

/** In milliseconds. */
const FRAME_TIME = 100;
const PEOPLE = ["devil", "leader"];
const NAME = box({ name: "name" });

let stage: NullStage;
let gate: GateStage;
let page: HTMLElement;
/** Whose name hangs over them. */
let named: string | null;

const read = (url: string) => Promise.resolve(url === CAMP_CLIPS ? tinyClips(["idle"]) : url === "/figure.glb" ? tinyFigure() : tinyPart(1));
const placeOf = (id: string) => ({ x: PEOPLE.indexOf(id) * 2 - 1, z: FIRST_ROW });
const play: GatePlay = {
  cast: () => PEOPLE.map((id) => ({ id, figure: LOOK.figureOf({ recruitId: "rioter" })!, pose: POSES.stand, turn: 0, height: 0, ...placeOf(id) })),
  layTags: (overlay) => overlay.lay(NAME, gate.footOf(placeOf("leader")), 2),
  nameOver: (id) => (id === named ? NAME : null),
  resized: () => undefined,
  onOpen: () => undefined,
};
const said = () => [...page.querySelectorAll<HTMLElement>("[data-testid=spoken]")].map(({ dataset, textContent, classList }) => [dataset["by"], textContent, classList.contains("over-name")]);

beforeEach(() => {
  named = null;
  stage = new NullStage(1200, 800);
  gate = new GateStage({ seenIn: pageView, drawOn: babylonCamps({ makeEngine: () => stage.engine, models: { read }, drawn: smoothArt.camp }), still: () => true, pace: neverJumps }, { look: LOOK, lamp: { ...placeOf("leader"), high: 4 }, name: "gate-view", waiting: "" });
  gate.viewer.look(() => gate.footOf({ x: 0, z: FIRST_ROW }), () => ({ away: 9, raised: 0.2, over: 0 }));
  page = elementOf(gate.piece);
  document.body.append(page);
});
afterEach(async () => {
  gate.dispose();
  page.remove();
  await stage.leave();
});

describe("the road's end before the gate", () => {
  it("has people say things over their heads, one after another, from when the player can see them", async () => {
    const [question, answer] = ["Anything to declare?", "No."];
    const untilSaid = (words: string) => stage.draw(Math.ceil((secondsOf(words) * 1000) / FRAME_TIME), FRAME_TIME);
    gate.speech.say([{ by: "devil", words: question }, { by: "leader", words: answer }]);
    gate.begin(play);
    expect(said()).toEqual([]);
    while (!gate.isOpen) await stage.draw(1, FRAME_TIME);
    await stage.draw(3, FRAME_TIME);
    expect(said()).toEqual([["devil", question, false]]);
    named = "leader";
    await untilSaid(question);
    expect(said()).toEqual([["leader", answer, true]]);
    await untilSaid(answer);
    expect(said()).toEqual([]);
  });
});
