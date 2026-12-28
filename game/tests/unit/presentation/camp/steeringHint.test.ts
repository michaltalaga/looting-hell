// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { SettingStore } from "../../../../src/domain/ports/settingStore";
import type { Steered } from "../../../../src/presentation/camp/campMoments";
import { SteeringHint } from "../../../../src/presentation/camp/steeringHint";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";

let kept: Map<string, string>;
let settings: SettingStore;

const steer = (hint: SteeringHint, how: Steered) => hint.hear({ type: "steered", how });
const told = (hint: SteeringHint) => [...elementOf(hint.piece).querySelectorAll<HTMLElement>("[data-way]")].map(({ dataset }) => dataset["way"]);

beforeEach(() => {
  kept = new Map();
  settings = { read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) };
});

describe("the hint how to look about the camp", () => {
  it("tells every way until the player has used it, and is then gone", () => {
    const hint = new SteeringHint(settings);
    expect(told(hint)).toEqual(["moves", "nears", "rises", "looksRound"]);
    steer(hint, "nears");
    hint.hear({ type: "buildingRaised" });
    expect(told(hint)).toEqual(["moves", "rises", "looksRound"]);
    steer(hint, "looksRound");
    steer(hint, "rises");
    steer(hint, "moves");
    expect(told(hint)).toEqual([]);
  });

  it("doesn't tell again what the player knew when they were here last", () => {
    steer(new SteeringHint(settings), "moves");
    expect(told(new SteeringHint(settings))).toEqual(["nears", "rises", "looksRound"]);
  });

  it("tells fingers only what they can do", () => {
    const { piece } = new SteeringHint(settings);
    const forFingers = [...elementOf(piece).querySelectorAll<HTMLElement>("[data-way]:has(.by-touch)")].map(({ dataset }) => dataset["way"]);
    expect(forFingers).toEqual(["moves", "nears", "looksRound"]);
  });
});
