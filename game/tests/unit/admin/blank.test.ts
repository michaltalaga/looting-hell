import { expect, it } from "vitest";
import { blankGroup } from "../../../admin/editor/blank.ts";

it("a new group's numbers are nothing, or as near to it as they may be", () => {
  const number = (key: string, min: number, max: number) => ({ kind: "number", key, label: key, min, max }) as const;
  expect(blankGroup({ kind: "group", key: "place", label: "Place", fields: [number("wide", 0.5, 9), number("right", -9, 9), number("deep", -9, -2)] })).toEqual({ wide: 0.5, right: 0, deep: -2 });
});
