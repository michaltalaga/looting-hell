import { describe, expect, it } from "vitest";
import { anvilWork } from "../../../../src/presentation/camp/road/anvilWork";

const SMITH = { id: "smith", x: 3, z: -1, turn: 40, height: 0.2 };
const LOOK = { anvilWork: { hot: ["/shoe.glb", "/sword.glb", "/cleaver.glb"], cold: ["/dented.glb"] } };
/** Chances from 0 to 1, evenly apart. */
const CHANCES = Array.from({ length: 12 }, (_, index) => index / 12);

const makes = (chance: number, iron: "hot" | "cold" = "hot", id = SMITH.id) => anvilWork({ ...SMITH, id }, iron, LOOK, chance)?.model;

describe("what lies on an anvil", () => {
  it("is any of the pieces there are, each as often as another, and the same by the same chance", () => {
    const made = CHANCES.map((chance) => makes(chance));
    expect(LOOK.anvilWork.hot.map((piece) => made.filter((model) => model === piece).length)).toEqual([4, 4, 4]);
    expect(CHANCES.map((chance) => makes(chance))).toEqual(made);
  });

  it("is each hammerer's own", () => {
    expect(new Set(["smith", "f1", "f2", "f3", "f4"].map((id) => makes(0, "hot", id))).size).toBeGreaterThan(1);
  });

  it("is a cold piece where there is no fire", () => {
    expect(makes(0.7, "cold")).toBe("/dented.glb");
  });

  it("lies before whoever beats it, its front to them, over the ground they stand on", () => {
    const piece = anvilWork(SMITH, "hot", LOOK, 0)!;
    const ahead = { x: Math.sin((SMITH.turn * Math.PI) / 180), z: -Math.cos((SMITH.turn * Math.PI) / 180) };
    const [x, z] = [piece.x - SMITH.x, piece.z - SMITH.z];
    expect((x * ahead.x + z * ahead.z) / Math.hypot(x, z)).toBeGreaterThan(0.99);
    expect((piece.turn - SMITH.turn) % 360).toBe(180);
    expect(piece.height).toBeGreaterThan(SMITH.height + 0.5);
  });

  it("is nothing where nobody has made a piece", () => {
    expect(anvilWork(SMITH, "hot", { anvilWork: { hot: [], cold: [] } }, 0.5)).toBeNull();
  });
});
