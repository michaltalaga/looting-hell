import type { AilmentKind } from "../../src/domain/battle/ailments.ts";
import { applyTacticalEvent, battleAfter } from "../../src/domain/battle/applyTacticalEvent.ts";
import { findBattleFighter } from "../../src/domain/battle/battleState.ts";
import { findOf } from "../../src/domain/battle/plunder.ts";
import { METRES_A_STEP } from "../../src/domain/battle/point.ts";
import type { TacticalFact } from "../../src/domain/battle/tacticalEvents.ts";
import type { TacticalState } from "../../src/domain/battle/tacticalState.ts";
import { describeTacticalRefusal } from "../../src/application/battle/tactics/whyNot.ts";
import type { PlayedBattle } from "./playedBattle.ts";

const SECOND = 1000;
const MINUTE = 60;

/** Minutes and seconds, such as 3:07. */
export const clock = (ms: number): string => `${Math.floor(ms / SECOND / MINUTE)}:${String(Math.floor(ms / SECOND) % MINUTE).padStart(2, "0")}`;

type Names = (id: string) => string;
type Fact<T extends TacticalFact["type"]> = Extract<TacticalFact, { type: T }>;
/** What is said of one kind of event, the battle being as it was right before it; null: nothing, as another event says it. */
type Telling = { readonly [T in TacticalFact["type"]]?: (event: Fact<T>, name: Names, before: TacticalState) => string | null };

const LEFT_WITH: Readonly<Record<AilmentKind, string>> = { stunned: "stunned", steady: "steady again", bleeding: "bleeding", lamed: "lamed", numb: "numb" };
const all = (ids: readonly string[], name: Names) => ids.map(name).join(", ");
const thing = (id: string, { battle }: TacticalState) => findOf(battle, id)?.name ?? id;

/** The words for what tells most of how a battle goes. Any other event is told by its own name and what is in it. */
const TELLING: Telling = {
  cameThisFar: () => null,
  swung: () => null,
  struck: () => null,
  activationEnded: () => null,
  sent: ({ ways, targetId, errand }, name) => `${all(ways.map(({ fighterId }) => fighterId), name)} go${targetId === null ? "" : ` for ${name(targetId)}`}${errand ? ` to ${errand.opens ? "open" : "close"} a door` : ""}`,
  sighted: ({ by, whom }, name) => `${name(by)} sees ${all(whom, name)}`,
  fightBegan: ({ cause }, name) => `A fight begins: ${name(cause.by)} ${cause.type === "noticed" ? "notices" : "attacks"} ${name(cause.whom)}`,
  joinedFight: ({ aware }, name) => `${all(aware, name)} join in`,
  heard: ({ whom, who }, name) => `${name(whom)} is heard by ${all(who, name)}, who come to look`,
  fightEnded: () => "The fight is over",
  roundStarted: ({ round }) => `Round ${round}`,
  activated: ({ fighterId }, name) => `${name(fighterId)} acts`,
  deactivated: ({ fighterId }, name) => `${name(fighterId)} doesn't act after all`,
  walked: ({ fighterId, steps }, name) => `${name(fighterId)} walks ${(steps * METRES_A_STEP).toFixed(1)} m`,
  stoppedShort: ({ by }, name) => `${name(by)} comes upon somebody they hadn't seen, and stops`,
  strikeRolled: ({ attackerId, defenderId, weaponName, traitName, hits, wounds }, name, { battle }) => `${name(attackerId)} strikes ${name(defenderId)} (${weaponName}${traitName ? `, ${traitName}` : ""}): ${hits === 0 ? "misses" : `hits for ${wounds}, ${Math.max(findBattleFighter(battle, defenderId)?.woundsLeft ?? 0, 0)} left`}`,
  ailed: ({ fighterId, ailment }, name) => `${name(fighterId)} is ${LEFT_WITH[ailment.kind]}`,
  hurt: ({ fighterId, wounds, how }, name) => `${name(fighterId)} loses ${wounds} (${how})`,
  knockedBack: ({ fighterId }, name) => `${name(fighterId)} is sent back`,
  loaded: ({ fighterId, weaponId }, name) => `${name(fighterId)} loads (${weaponId})`,
  fighterDown: ({ fighterId }, name) => `${name(fighterId)} FALLS`,
  prizeTaken: ({ fighterId }, name, { battle }) => `${name(fighterId)} takes up ${battle.prize?.name}`,
  findTaken: ({ fighterId, findId }, name, before) => `${name(fighterId)} takes ${thing(findId, before)}`,
  broughtHome: ({ findIds, withPrize }, _name, before) => `Brought home: ${[...findIds.map((id) => thing(id, before)), ...(withPrize ? [before.battle.prize?.name] : [])].join(", ") || "nothing"}`,
  endedByHand: () => "An admin ends the battle as picked",
  retreated: () => "The band retreats",
};

/** A battle move by move, each line with when it came by the player's clock. */
export function told(battle: PlayedBattle): readonly string[] {
  let state: TacticalState | null = null;
  let name: Names = (id) => id;
  return battle.lines.flatMap((line) => {
    const say = (words: string) => `${clock(line.at).padStart(6)}  ${words}`;
    if ("refused" in line) return [say(`✗ asked in vain: ${describeTacticalRefusal(line.refused)}`)];
    return line.step.events.flatMap((event) => {
      if (event.type === "wentBack") {
        state = battleAfter(battle.steps, event.to);
        return [say(`↶ goes back to step ${event.to}`)];
      }
      if (event.type === "battleOpened") {
        state = event.battle;
        name = namesIn(state);
        return sidesOf(state, name).map(say);
      }
      const before = state as TacticalState;
      state = applyTacticalEvent(before, event);
      const words = event.type === "battleWon" ? (event.sideId === battle.about.sideId ? "WON" : "LOST") : wordsFor(event, name, before);
      return words === null ? [] : [say(words)];
    });
  });
}

function wordsFor<E extends TacticalFact>(event: E, name: Names, before: TacticalState): string | null {
  const telling = TELLING[event.type] as ((event: E, name: Names, before: TacticalState) => string | null) | undefined;
  if (telling) return telling(event, name, before);
  const { type, ...rest } = event;
  return `${type} ${JSON.stringify(rest, (_key, value: unknown) => (typeof value === "string" ? name(value) : value))}`;
}

/** Everybody by name; those who share one are told apart by a number. */
function namesIn({ battle }: TacticalState): Names {
  const names = new Map(battle.fighters.map(({ id, name, sideId }) => {
    const alike = battle.fighters.filter((other) => other.name === name && other.sideId === sideId);
    return [id, alike.length > 1 ? `${name} ${alike.findIndex((other) => other.id === id) + 1}` : name];
  }));
  return (id) => names.get(id) ?? id;
}

/** Who stands on each side, with their wounds and weapons. */
function sidesOf({ battle, arms }: TacticalState, name: Names): readonly string[] {
  return battle.sides.map((side) => `${side.name}: ${battle.fighters.filter(({ sideId }) => sideId === side.id).map(({ id, woundsLeft }) => `${name(id)} (${[`${woundsLeft} HP`, ...(arms[id] ?? []).map((weapon) => weapon.name)].join(", ")})`).join("; ")}`);
}
