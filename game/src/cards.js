// cards.js — every card definition: starter deck plus the 18-card reward pool.
// Balance values are the locked design: Rising Tide 6 Block + draw 1,
// Salt Shot 4 damage + Vulnerable 2, Double Toll 3 damage x2.

export const CARD_DEFS = {
  toll:        { name: "Toll",         cost: 1, rarity: "starter", kind: "attack",  dmg: 6,  text: "Deal 6 damage." },
  tideGuard:   { name: "Tide Guard",   cost: 1, rarity: "starter", kind: "defense", block: 5, text: "Gain 5 Block." },
  wick:        { name: "Wick",         cost: 0, rarity: "starter", kind: "draw",    draw: 1, text: "Draw 1 card." },
  // Bell school
  heavyToll:   { name: "Heavy Toll",   cost: 2, rarity: "common",  kind: "attack",  dmg: 12, text: "Deal 12 damage." },
  doubleToll:  { name: "Double Toll",  cost: 1, rarity: "common",  kind: "attack",  dmg: 3, hits: 2, text: "Deal 3 damage twice." },
  shockwave:   { name: "Shockwave",    cost: 2, rarity: "rare",    kind: "attack",  dmg: 7, all: true, stun: 1, text: "Deal 7 damage to ALL enemies. Stun small enemies 1 turn." },
  echo:        { name: "Echo",         cost: 1, rarity: "rare",    kind: "attack",  special: "echo", text: "This turn, each Bell card you play deals +2 damage." },
  dawnBell:    { name: "Dawn Bell",    cost: 3, rarity: "epic",    kind: "attack",  dmg: 20, draw: 2, text: "Deal 20 damage. Draw 2 cards." },
  hushBell:    { name: "Hush Bell",    cost: 1, rarity: "common",  kind: "defense", special: "hush", text: "Enemy intent damage -4 this turn." },
  // Tide school
  risingTide:  { name: "Rising Tide",  cost: 1, rarity: "common",  kind: "defense", block: 6, draw: 1, text: "Gain 6 Block. Draw 1 card." },
  ebbCounter:  { name: "Ebb Counter",  cost: 1, rarity: "common",  kind: "defense", block: 4, special: "ebb", text: "Gain 4 Block, keep half your Block next turn, counter for 4." },
  saltArmor:   { name: "Salt Armor",   cost: 2, rarity: "rare",    kind: "defense", block: 12, thorns: 3, text: "Gain 12 Block. Thorns 3." },
  deepDive:    { name: "Deep Dive",    cost: 0, rarity: "common",  kind: "draw",    special: "deepDive", text: "Discard 1 card, draw 2 cards." },
  seaWall:     { name: "Sea Wall",     cost: 3, rarity: "epic",    kind: "defense", block: 24, text: "Gain 24 Block." },
  saltShot:    { name: "Salt Shot",    cost: 1, rarity: "common",  kind: "attack",  dmg: 4, vuln: 2, text: "Deal 4 damage. Apply Vulnerable 2." },
  // Lamp school
  addOil:      { name: "Add Oil",      cost: 0, rarity: "rare",    kind: "energy",  energy: 1, special: "addOil", text: "Gain 1 Oil. Only the first Add Oil each turn works." },
  brightLamp:  { name: "Bright Lamp",  cost: 1, rarity: "common",  kind: "draw",    draw: 2, text: "Draw 2 cards." },
  flare:       { name: "Flare",        cost: 1, rarity: "common",  kind: "attack",  dmg: 6, vuln: 1, text: "Deal 6 damage. Apply Vulnerable 1." },
  everlight:   { name: "Everlight",    cost: 2, rarity: "rare",    kind: "draw",    special: "everlight", text: "At the start of each turn, draw +1 card." },
  lighthouse:  { name: "Lighthouse",   cost: 3, rarity: "epic",    kind: "defense", heal: 8, vuln: 2, all: true, text: "Heal 8 HP. ALL enemies gain Vulnerable 2." },
  guideLamp:   { name: "Guide Lamp",   cost: 0, rarity: "rare",    kind: "draw",    special: "guideLamp", text: "Look at the top 3 cards of your deck, take the best 1 into your hand." },
};

export const BELL_CARDS = ["toll", "heavyToll", "doubleToll", "shockwave", "dawnBell", "hushBell"];

export function starterDeck() {
  return ["toll", "toll", "toll", "toll", "toll",
          "tideGuard", "tideGuard", "tideGuard", "tideGuard", "wick"];
}

export const REWARD_POOL = Object.keys(CARD_DEFS).filter((id) => CARD_DEFS[id].rarity !== "starter");

const RARITY_WEIGHT = { common: 60, rare: 30, epic: 10 };

export function rollRewardChoices(rng) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const picks = [];
    while (picks.length < 3) {
      const total = REWARD_POOL.reduce((s, id) => s + RARITY_WEIGHT[CARD_DEFS[id].rarity], 0);
      let roll = rng() * total;
      for (const id of REWARD_POOL) {
        roll -= RARITY_WEIGHT[CARD_DEFS[id].rarity];
        if (roll <= 0) { if (!picks.includes(id)) picks.push(id); break; }
      }
    }
    // Block is the survival line: at least one defense/draw card is guaranteed.
    if (picks.some((id) => CARD_DEFS[id].kind === "defense" || CARD_DEFS[id].kind === "draw")) return picks;
  }
  return ["risingTide", "heavyToll", "brightLamp"];
}

// Cards whose numbers are all < 4 (or in special logic) gain nothing from
// the x1.4 scaling below, so their upgrade is spelled out explicitly —
// otherwise a rest-site upgrade on them would be a no-op.
const UPGRADE_OVERRIDES = {
  wick:       { draw: 2, text: "Draw 2 cards." },
  echo:       { text: "This turn, each Bell card you play deals +3 damage." },
  deepDive:   { text: "Discard 1 card, draw 3 cards." },
  addOil:     { text: "Gain 1 Oil. No once-per-turn limit." },
  brightLamp: { draw: 3, text: "Draw 3 cards." },
  everlight:  { text: "At the start of each turn, draw +2 cards." },
  guideLamp:  { text: "Look at the top 3 cards of your deck, take the best 2 into your hand." },
  doubleToll: { text: "Deal 4 damage twice." }, // dmg 3 x1.4 rounds to 4, text scaler skips <4
};

export function upgradedCard(id) {
  const base = CARD_DEFS[id];
  const up = { ...base, name: base.name + "+", upgraded: true };
  for (const key of ["dmg", "block", "heal"]) if (up[key]) up[key] = Math.round(up[key] * 1.4);
  up.text = base.text.replace(/\d+/g, (n) => {
    const v = Number(n);
    return String(v >= 4 ? Math.round(v * 1.4) : v);
  });
  if (UPGRADE_OVERRIDES[id]) Object.assign(up, UPGRADE_OVERRIDES[id]);
  return up;
}
