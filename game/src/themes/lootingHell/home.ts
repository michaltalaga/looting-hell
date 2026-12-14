import type { HomeDefinition } from "../../domain/model/home";

/** The camp at the Hellmouth: open-ended, with one prerequisite chain. */
export const HELLMOUTH_CAMP: HomeDefinition = {
  improvements: [
    {
      id: "gaping-jaw",
      name: "The Gaping Jaw",
      kindName: "Tavern",
      levels: [
        {
          cost: 40,
          upkeep: 2,
          effects: [{ kind: "recruitDiscount", params: { recruitId: "rioter", amount: 3 } }],
          summary: "Rioters cost 3 gold less to hire.",
        },
        {
          cost: 50,
          upkeep: 4,
          effects: [{ kind: "recruitDiscount", params: { recruitId: "rioter", amount: 5 } }],
          summary: "Rioters cost 5 gold less to hire.",
        },
        {
          cost: 60,
          upkeep: 6,
          effects: [
            { kind: "recruitDiscount", params: { recruitId: "rioter", amount: 5 } },
            { kind: "fighterCapacity", params: { amount: 1 } },
          ],
          summary: "Rioters cost 5 gold less, and one more place in the mob.",
        },
      ],
    },
    {
      id: "cauldron-forge",
      name: "Cauldron Forge",
      kindName: "Smithy",
      levels: [
        {
          cost: 40,
          upkeep: 3,
          effects: [{ kind: "equipmentGrant", params: { equipmentId: "cleaver", count: 1 } }],
          summary: "One free cleaver at each muster.",
        },
        {
          cost: 45,
          upkeep: 5,
          effects: [{ kind: "equipmentGrant", params: { equipmentId: "cleaver", count: 2 } }],
          summary: "Two free cleavers at each muster.",
        },
        {
          cost: 70,
          upkeep: 7,
          effects: [
            { kind: "equipmentGrant", params: { equipmentId: "cleaver", count: 2 } },
            { kind: "statBonus", params: { statId: "toughness", amount: 1, recruitId: "brute" } },
          ],
          summary: "Two free cleavers, and riveted aprons: brutes are tougher.",
        },
      ],
    },
    {
      id: "bell-of-alarms",
      name: "Bell of Alarms",
      kindName: "Tower",
      levels: [
        {
          cost: 60,
          upkeep: 6,
          effects: [{ kind: "grantAbility", params: { abilityId: "tocsin" } }],
          summary: "Reroll one deployment roll each battle.",
        },
        {
          cost: 90,
          upkeep: 8,
          effects: [
            { kind: "grantAbility", params: { abilityId: "tocsin" } },
            { kind: "grantAbility", params: { abilityId: "hidden-in-the-crowd" } },
          ],
          summary: "Tocsin, and one fighter may deploy inside a crowd.",
        },
      ],
    },
    {
      id: "bonesetters-tent",
      name: "Bonesetter's Tent",
      kindName: "Surgeon",
      levels: [
        {
          cost: 35,
          upkeep: 3,
          effects: [{ kind: "healDiscount", params: { percent: 50 } }],
          summary: "Healing costs half. Lasting injuries stay.",
        },
        {
          cost: 70,
          upkeep: 5,
          effects: [{ kind: "healDiscount", params: { percent: 75 } }],
          summary: "Healing costs a quarter.",
        },
      ],
    },
    {
      id: "fences-stall",
      name: "The Fence's Stall",
      kindName: "Fence",
      levels: [
        {
          cost: 80,
          upkeep: 2,
          effects: [{ kind: "lootBonus", params: { percent: 20 } }],
          summary: "Stolen gold is worth a fifth more.",
        },
        {
          cost: 60,
          upkeep: 3,
          effects: [{ kind: "lootBonus", params: { percent: 35 } }],
          summary: "Stolen gold is worth a third more.",
        },
      ],
    },
    {
      id: "reliquary",
      name: "Reliquary",
      kindName: "Shrine",
      prerequisites: [{ improvementId: "cauldron-forge", level: 2 }],
      levels: [
        {
          cost: 120,
          upkeep: 6,
          effects: [{ kind: "grantAbility", params: { abilityId: "burning-relic", uses: 1 } }],
          summary: "Once a battle, one fighter's blows burn devils.",
        },
        {
          cost: 100,
          upkeep: 8,
          effects: [{ kind: "grantAbility", params: { abilityId: "burning-relic", uses: 2 } }],
          summary: "Twice a battle, one fighter's blows burn devils.",
        },
      ],
    },
  ],
};
