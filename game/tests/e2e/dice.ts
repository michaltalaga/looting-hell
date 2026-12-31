/** The seed every test's rolls start from, so battles repeat. */
export const SEED = 7;

/** Dice by which the guards of the first mission notice nobody as the band goes for what they watch over, fast, with time standing still at every stop: `nobodyLooks.test.ts` checks it, and finds others. */
export const NOBODY_LOOKS = 3;

/** Dice by which the player's one fighter mostly beats the enemy's one in the trial battle, by standing and striking back, and soon and near to where they come in. A test that needs them to win fights again by other dice if not. */
export const DUEL_WON = 71;

/** Dice by which three of the six fall in the first quick battle of all of Mad Meg's mob, on the sunken farm: the leader dies, two are laid up, and somebody of the other three leads the band from then on. `leaderFalls.test.ts` checks it, and finds others. */
export const LEADER_FALLS = {
  seed: 936,
  leader: "Mother Geertruy",
  laidUp: [
    { name: "Neel Ladle", told: "Misses 2 missions" },
    { name: "Lijsbet Two-Pans", told: "Misses 1 mission" },
  ],
  heir: "Kaat the Sack",
} as const;
