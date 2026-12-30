import { expect, it } from "vitest";
import { CampBearers } from "../../../../../../src/presentation/camp/components/bearers";
import type { Homecomer } from "../../../../../../src/presentation/camp/onFoot/home/comers";
import { Comers } from "../../../../../../src/presentation/camp/onFoot/home/comers";
import { OnStretchers } from "../../../../../../src/presentation/camp/onFoot/home/onStretchers";
import type { RestingPlace } from "../../../../../../src/presentation/camp/onFoot/home/restingPlace";

const comer = (id: string, isForTheDead: boolean): Homecomer => ({ brought: { id } as Homecomer["brought"], place: { isForTheDead } as RestingPlace, bearers: { front: "a", rear: "b" }, lies: null, isSentFor: true, carrying: null, doing: "waits" });

it("whoever is brought home can be found with whom they are and whether more come behind, for as long as two carry them", () => {
  const bearers = new CampBearers();
  let x = 0;
  const onStretchers = new OnStretchers(bearers, () => ({ x, z: 3, turn: 0 }));
  const comers = new Comers((all) => onStretchers.see(all));
  const found = () => bearers.with("distractible").map(({ id, at, says }) => ({ id, x: at.x, ...says }));

  comers.add(comer("late", true), comer("hurt", false));
  expect(found()).toEqual([{ id: "late", x: 0, carries: "the dead", isFollowed: false }, { id: "hurt", x: 0, carries: "the wounded", isFollowed: false }]);

  x = 5;
  comers.add(comer("later", true));
  expect(found()).toEqual([
    { id: "late", x: 5, carries: "the dead", isFollowed: true },
    { id: "hurt", x: 5, carries: "the wounded", isFollowed: false },
    { id: "later", x: 5, carries: "the dead", isFollowed: false },
  ]);

  comers.replace(0, { ...comers.all[0]!, doing: "carried" });
  expect(found()).toHaveLength(3);
  comers.replace(0, { ...comers.all[0]!, doing: "left" });
  expect(found().map(({ id }) => id)).toEqual(["hurt", "later"]);
  comers.keepOnly(({ brought }) => brought.id === "hurt");
  expect(found().map(({ id }) => id)).toEqual(["hurt"]);
});
