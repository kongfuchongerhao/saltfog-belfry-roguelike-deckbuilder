// map.js — the 7-floor Saltfog Belfry: branching rooms ending at the bell-top boss.

export const RELICS = {
  copperTongue: { name: "Copper Tongue", text: "First Bell card each battle +3 damage." },
  saltPouch:    { name: "Salt Pouch",    text: "Start each battle with 5 Block." },
  oilFlask:     { name: "Oil Flask",     text: "First turn of each battle: 4 Oil." },
  fogChart:     { name: "Fog Chart",     text: "Charted route: draw 1 extra card on the first turn of each battle." },
  anchorChain:  { name: "Anchor Chain",  text: "Thorns +2." },
  nightLamp:    { name: "Night Lamp",    text: "Rest heals +50%." },
};

export function rollRelicChoices(rng, owned = []) {
  const pool = Object.keys(RELICS).filter((id) => !owned.includes(id));
  const picks = [];
  while (picks.length < Math.min(3, pool.length)) {
    const id = pool[Math.floor(rng() * pool.length)];
    if (!picks.includes(id)) picks.push(id);
  }
  return picks;
}

// Floor plan: 1-2 battle, 3 elite-or-rest fork, 4 battle, 5 treasure,
// 6 battle-or-rest fork, 7 boss. Each floor offers 2-3 rooms to choose from.
export function generateTowerMap(rng) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const floors = [
    [{ type: "battle" }, { type: "battle" }],
    [{ type: "battle" }, { type: pick(["battle", "treasure"]) }],
    [{ type: "elite" }, { type: "rest" }],
    [{ type: "battle" }, { type: "battle" }, { type: pick(["rest", "battle"]) }],
    [{ type: "treasure" }, { type: "battle" }],
    [{ type: "battle" }, { type: "rest" }],
    [{ type: "boss" }],
  ];
  return floors.map((rooms, i) => rooms.map((room, j) => ({
    ...room, floor: i + 1, index: j, visited: false,
    label: { battle: "Fog Battle", elite: "Elite: Drowned Knight", rest: "Rest: Lamp Room",
             treasure: "Treasure: Relic Vault", boss: "Boss: Heart of the Fog Bell" }[room.type],
    hint: { battle: "win a card for your deck", elite: "95 HP, hits 12 — win a card + a relic",
            rest: "heal 22 or upgrade a card", treasure: "choose 1 of 3 relics",
            boss: "115 HP — silence the bell" }[room.type],
  })));
}

export const REST_HEAL = 22;
export function restHealAmount(relics = []) {
  return relics.includes("nightLamp") ? Math.round(REST_HEAL * 1.5) : REST_HEAL;
}
