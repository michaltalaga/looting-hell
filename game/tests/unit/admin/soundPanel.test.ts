// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { soundPanel } from "../../../admin/lootingHell/sounds/soundPanel.ts";
import { SOUND_KINDS, SOUNDS } from "../../../admin/lootingHell/sounds/sounds.ts";
import { LOOTING_HELL_SOUNDS } from "../../../src/themes/lootingHell/sounds.ts";
import { FakeView } from "./fakePanelView.ts";

const HIT = "hit-blade";
const { sounds } = LOOTING_HELL_SOUNDS;

function open(recordId: string, muted = false) {
  const host = document.createElement("div");
  const stop = soundPanel(sounds, muted).mount(host, new FakeView(SOUNDS.id, recordId));
  return { players: [...host.querySelectorAll("audio")], host, stop };
}

describe("a sound's page", () => {
  it("is there for every sound the game has, under what it is for", () => {
    expect(SOUNDS.given?.map(({ id }) => id)).toEqual(Object.keys(sounds));
    const kinds = new Set(SOUND_KINDS.map(({ value }) => value));
    expect(Object.values(sounds).filter(({ kind }) => !kinds.has(kind))).toEqual([]);
  });

  it("plays each of its takes, as loud as the game does, one at a time", () => {
    const { players, host, stop } = open(HIT);
    expect(players.map((player) => player.getAttribute("src"))).toEqual(sounds[HIT]?.takes);
    expect(players[0]?.volume).toBeCloseTo(sounds[HIT]!.volume);
    expect(players[0]?.muted).toBe(false);
    const paused = players.map((player) => vi.spyOn(player, "pause").mockImplementation(() => undefined));
    players[1]?.dispatchEvent(new Event("play"));
    expect(paused.map(({ mock }) => mock.calls.length > 0)).toEqual(players.map((_, index) => index !== 1));
    stop();
    expect(paused[1]).toHaveBeenCalled();
    expect(host.childElementCount).toBe(0);
  });

  it("is mute where a program drives the browser, and empty for a sound there isn't", () => {
    expect(open(HIT, true).players.every((player) => player.muted)).toBe(true);
    expect(open("a sound there isn't").players).toEqual([]);
  });
});
