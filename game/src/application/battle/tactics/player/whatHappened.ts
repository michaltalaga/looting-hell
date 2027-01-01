import type { SideId } from "../../../../domain/battle/battleState";
import { findBattleFighter } from "../../../../domain/battle/battleState";
import type { TacticalSessionEvent } from "../../../../domain/battle/tacticalEvents";
import type { ComputersTurns } from "../computersTurns";
import type { OrdersAhead } from "../ordersAhead";
import type { TacticalSession } from "../tacticalSession";
import type { CalledOff } from "../whyNot";
import { describeCalledOff } from "../whyNot";
import type { Chosen } from "./chosen";
import type { Pause } from "./pause";
import type { PlayersScreen } from "./playersScreen";
import type { Told } from "./told";

/** All that what happens has a bearing on. */
interface Concerned {
  readonly chosen: Chosen;
  readonly orders: OrdersAhead;
  readonly told: Told;
  readonly pause: Pause;
  readonly computer: ComputersTurns;
  readonly screen: PlayersScreen;
}

/** What it changes for the player when something happens in the battle, beyond the battle itself: what they are told, whether time waits for them, and whether what they ordered ahead still stands. */
export class WhatHappened {
  private readonly session: TacticalSession;
  private readonly sideId: SideId;
  private readonly by: Concerned;

  constructor(session: TacticalSession, sideId: SideId, by: Concerned) {
    this.session = session;
    this.sideId = sideId;
    this.by = by;
  }

  hear(event: TacticalSessionEvent): void {
    const { session: { state }, by: { told, pause, orders, chosen, computer } } = this;
    switch (event.type) {
      case "fightBegan":
        told.of(event);
        pause.awaitOrder(false);
        computer.openFight();
        break;
      case "permitAsked":
      case "permitAccepted":
        told.of(event);
        pause.set(false);
        break;
      case "fightEnded":
        orders.callOff();
        chosen.pickEverybody();
        break;
      case "battleWon":
        orders.callOff();
        break;
      case "sighted":
        told.of(event);
        // Whoever attacks already is on their way, and time with them.
        pause.awaitOrder(Object.keys(state.hunts).length === 0);
        break;
      case "strikeRolled":
        told.of(event);
        if (orders.ordered.has(event.defenderId)) this.callOff("struck");
        break;
      case "joinedFight":
      case "prizeTaken":
      case "prizeDropped":
        told.of(event);
        this.callOff("joined");
        break;
      case "ailed":
        told.came(event);
        break;
      case "hurt":
        if (event.how === "crashed") told.came(event);
        else told.of(event);
        break;
      case "called":
      case "cameOut":
      case "brokenDown":
      case "findsSeen":
      case "findTaken":
      case "findsDropped":
        told.of(event);
        break;
      case "fighterDown":
        if (findBattleFighter(state.battle, event.fighterId)?.sideId === this.sideId) this.callOff("fallen");
        break;
      case "heard":
        told.heard(event.by);
        break;
      default:
    }
  }

  /** What the player ordered ahead is carried out as its moment comes, unless they have to think again: somebody new is in sight. */
  goOnWithOrders(): void {
    const { session: { state }, by: { orders } } = this;
    if (state.phase !== "fighting" || !orders.isWaiting) return;
    if (orders.meetSomebodyNew()) this.callOff("sighted");
    else if (orders.carryOut()) this.tellCalledOff("hindered");
  }

  /** Drops what waits and tells the player why; with nothing waiting there is nothing to tell. */
  private callOff(why: CalledOff): void {
    const { orders } = this.by;
    if (!orders.isWaiting) return;
    orders.callOff();
    this.tellCalledOff(why);
  }

  private tellCalledOff(why: CalledOff): void {
    this.by.told.say(describeCalledOff(why));
    this.by.screen.isToChange();
  }
}
