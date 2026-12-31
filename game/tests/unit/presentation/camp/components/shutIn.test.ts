import { expect, it } from "vitest";
import type { Bearer } from "../../../../../src/presentation/camp/components/bearers";
import { CampBearers } from "../../../../../src/presentation/camp/components/bearers";
import type { Components } from "../../../../../src/presentation/camp/components/components";
import { shutIn } from "../../../../../src/presentation/camp/components/shutIn";

const bearer = (id: string, x: number, components: Components): Bearer => ({ id, components, standing: () => ({ x, z: 0, turn: 0 }) });
const opens = (offer: string): Components => ({ opens: { offer } });
const STAYS_IN: Components = { staysIn: { within: 1 } };

function camp(...settled: readonly Bearer[]): CampBearers {
  const bearers = new CampBearers();
  bearers.settle(settled);
  return bearers;
}

it("finds the nearest thing that somebody stays in, and none for whoever is in nothing or has nothing against it", () => {
  const bearers = camp(bearer("far cage", 5, opens("Far")), bearer("cage", 0.8, opens("Open")), bearer("cask", 0.3, opens("Lift")), bearer("hermit", 0, STAYS_IN), bearer("wanderer", 20, STAYS_IN), bearer("guest", 5, {}));
  expect(shutIn(bearers, "hermit")).toEqual({ thing: "cask", offer: "Lift" });
  for (const id of ["wanderer", "guest", "nobody"]) expect(shutIn(bearers, id)).toBeNull();
});
