import type { Theme } from "../../domain/model/theme";

/**
 * A tiny test theme. Its only job is to prove that shared code holds no fantasy
 * assumptions: no buildings, a different currency, and an exclusive patron.
 */
export const DIVINE: Theme = {
  id: "divine",
  name: "Divine",
  startingFunds: 30,
  wage: { camp: 0, mission: 1 },
  wageRise: { camp: 0, mission: 1 },
  skin: {
    homeName: "Devotion",
    homeShortName: "Devotion",
    homeTagline: "Choose one patron, then earn their blessings.",
    improvementNoun: "blessing",
    currencyName: "favour",
    phaseNames: { camp: "Devotion", board: "Callings", map: "Paths" },
    gateName: "The way out",
    noGames: "Nobody follows you yet.",
    noMissions: "Nothing calls now.",
    musterHeading: "Who walks?",
    setOutLabel: "Set out",
    firstCampLabel: "Pitch camp",
  },
  home: {
    exclusiveGroups: [{ id: "patron", name: "Patron" }],
    improvements: [
      {
        id: "patron-of-war",
        name: "Patron of war",
        kindName: "Patron",
        exclusiveGroup: "patron",
        levels: [
          {
            cost: 10,
            upkeep: 1,
            effects: [{ kind: "statBonus", params: { statId: "toughness", amount: 1 } }],
            summary: "+1 Toughness.",
          },
        ],
      },
      {
        id: "patron-of-thieves",
        name: "Patron of thieves",
        kindName: "Patron",
        exclusiveGroup: "patron",
        levels: [
          {
            cost: 10,
            upkeep: 1,
            effects: [{ kind: "lootBonus", params: { percent: 50 } }],
            summary: "Favour gained is half again.",
          },
        ],
      },
      {
        id: "shield-of-faith",
        name: "Shield of faith",
        kindName: "Blessing",
        prerequisites: [{ improvementId: "patron-of-war", level: 1 }],
        levels: [
          { cost: 15, upkeep: 1, effects: [{ kind: "grantAbility", params: { abilityId: "ward" } }], summary: "Ward." },
        ],
      },
      {
        id: "quick-feet",
        name: "Quick feet",
        kindName: "Blessing",
        prerequisites: [{ improvementId: "patron-of-thieves", level: 1 }],
        levels: [
          {
            cost: 15,
            upkeep: 1,
            effects: [{ kind: "statBonus", params: { statId: "move", amount: 0.5 } }],
            summary: "+0.5 m of Move.",
          },
        ],
      },
      {
        id: "mercy",
        name: "Mercy",
        kindName: "Blessing",
        levels: [
          {
            cost: 8,
            upkeep: 0,
            effects: [{ kind: "healDiscount", params: { percent: 100 } }],
            summary: "Healing is free.",
          },
        ],
      },
    ],
  },
  warbandTypes: [
    {
      id: "pilgrims",
      name: "Pilgrims",
      tagline: "A small band walking in faith.",
      baseCapacity: 4,
      abilities: [],
      recruits: [
        {
          id: "pilgrim",
          name: "Pilgrim",
          cost: 10,
          stats: { points: 6, move: 2, fight: 4, shoot: 3, strength: 3, toughness: 3, wounds: 24 },
          equipment: ["staff"],
          abilities: [],
          hireable: true,
        },
      ],
      startingRoster: [
        { recruitId: "pilgrim", name: "First pilgrim" },
        { recruitId: "pilgrim", name: "Second pilgrim" },
      ],
      namePool: ["Third pilgrim", "Fourth pilgrim"],
    },
  ],
  equipment: [{ id: "staff", name: "Staff", weapon: { points: 3, damage: 7, mostDamage: 13, range: 1.2, noise: 22 } }],
  abilities: [{ id: "ward", name: "Ward", rule: "Ignore the first wound each battle." }],
  loot: [{ id: "grace", name: "Grace", kind: "currency" }],
  rivals: ["the doubters"],
  foes: [{ id: "doubter", name: "Doubter", stats: { points: 6, move: 1.5, fight: 3, shoot: 3, strength: 3, toughness: 2, wounds: 18 }, equipment: [] }],
  missions: [
    {
      id: "vigil",
      name: "Keep the vigil",
      description: "Watch through the night at the shrine.",
      guards: { name: "The doubters", groups: [{ foe: "doubter", count: 2 }] },
      reward: [{ lootId: "grace", min: 5, max: 10 }],
    },
  ],
};
