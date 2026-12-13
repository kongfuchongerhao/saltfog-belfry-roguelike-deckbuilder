// selftest.mjs — logic assertions + 200-run balance simulation (greedy policy).
import assert from "node:assert";
import { CARD_DEFS, starterDeck, rollRewardChoices } from "../game/src/cards.js";
import { BOSS_HP, enemyForFloor, makeEnemy, currentIntent } from "../game/src/enemies.js";
import { mulberry32, startBattle, playCard, endTurn, canPlay, cardDef, deckTotal } from "../game/src/battle.js";
import { generateTowerMap, rollRelicChoices, restHealAmount } from "../game/src/map.js";

// Locked design values
assert.equal(BOSS_HP, 115);
assert.equal(CARD_DEFS.risingTide.block, 6); assert.equal(CARD_DEFS.risingTide.draw, 1);
assert.equal(CARD_DEFS.saltShot.dmg, 4); assert.equal(CARD_DEFS.saltShot.vuln, 2);
assert.equal(CARD_DEFS.doubleToll.dmg, 3); assert.equal(CARD_DEFS.doubleToll.hits, 2);
assert.equal(restHealAmount([]), 22);

// Same seed, same shuffle
const a = startBattle({ deck: starterDeck(), enemy: makeEnemy("fogEel", 1), playerHp: 72, maxHp: 72, rng: mulberry32(42) });
const b = startBattle({ deck: starterDeck(), enemy: makeEnemy("fogEel", 1), playerHp: 72, maxHp: 72, rng: mulberry32(42) });
assert.deepEqual(a.hand, b.hand);
assert.equal(deckTotal(a), 10);

// Oil never negative; unaffordable card refused
a.oil = 0;
const pricey = a.hand.findIndex((c) => cardDef(c).cost > 0);
if (pricey >= 0) assert.equal(playCard(a, pricey), false);
assert.ok(a.oil >= 0);

// Add Oil works once per turn
const oilState = startBattle({ deck: ["addOil", "addOil", "toll", "toll", "toll", "toll", "toll", "toll", "toll", "toll"],
  enemy: makeEnemy("fogEel", 1), playerHp: 72, maxHp: 72, rng: mulberry32(7) });
oilState.hand = ["addOil", "addOil"]; oilState.oil = 3;
playCard(oilState, 0); playCard(oilState, 0);
assert.equal(oilState.oil, 4, "second Add Oil must not grant Oil");

// Relics: Salt Pouch Block survives turn-1 reset; Oil Flask gives 4 Oil turn 1
const relicState = startBattle({ deck: starterDeck(), enemy: makeEnemy("fogEel", 1),
  playerHp: 72, maxHp: 72, relics: ["saltPouch", "oilFlask"], rng: mulberry32(11) });
assert.equal(relicState.player.block, 5, "Salt Pouch must start battle with 5 Block");
assert.equal(relicState.oil, 4, "Oil Flask must give 4 Oil on turn 1");
const chartState = startBattle({ deck: starterDeck(), enemy: makeEnemy("fogEel", 1),
  playerHp: 72, maxHp: 72, relics: ["fogChart"], rng: mulberry32(11) });
assert.equal(chartState.hand.length, 6, "Fog Chart must draw 1 extra card on turn 1");

// Upgraded specials match their scaled card text (Hush -6, Ebb counter 6)
const upState = startBattle({ deck: starterDeck(), enemy: makeEnemy("fogEel", 1),
  playerHp: 72, maxHp: 72, rng: mulberry32(5) });
upState.hand = ["hushBell+", "ebbCounter+"]; upState.oil = 3;
playCard(upState, 0); playCard(upState, 0);
assert.equal(upState.hush, 6, "upgraded Hush Bell must reduce intent by 6");
assert.equal(upState.player.counter, 6, "upgraded Ebb Counter must counter for 6");
assert.equal(cardDef("hushBell+").text.includes("-6"), true);

// No upgrade is a no-op: every card's upgraded text differs from base, and
// the special/draw upgrades (all numbers < 4) actually change the effect.
for (const id of Object.keys(CARD_DEFS)) {
  assert.notEqual(cardDef(id + "+").text, CARD_DEFS[id].text, `${id}+ must differ from ${id}`);
}
assert.equal(cardDef("wick+").draw, 2); assert.equal(cardDef("brightLamp+").draw, 3);
const noopState = startBattle({ deck: Array(20).fill("toll"),
  enemy: makeEnemy("fogEel", 1), playerHp: 72, maxHp: 72, rng: mulberry32(9) });
noopState.hand = ["echo+", "addOil", "addOil+", "everlight+", "guideLamp+", "deepDive+", "toll"];
noopState.oil = 9; noopState.drawPile = Array(15).fill("toll"); noopState.discardPile = [];
playCard(noopState, 0); assert.equal(noopState.echoBonus, 3, "Echo+ must grant +3");
playCard(noopState, 0); playCard(noopState, 0);
assert.equal(noopState.oil, 9 - 1 + 2, "Add Oil+ must work after a plain Add Oil");
playCard(noopState, 0); assert.equal(noopState.everlight, 2, "Everlight+ must draw +2/turn");
const beforeGuide = noopState.hand.length;
playCard(noopState, 0); assert.equal(noopState.hand.length, beforeGuide + 1, "Guide Lamp+ takes 2");
const beforeDive = noopState.hand.length;
playCard(noopState, 0); assert.equal(noopState.hand.length, beforeDive + 1, "Deep Dive+ discards 1 draws 3");

// Enemy Counter killing the player mid-card ends the battle as lost
// (regression: phase stayed "battle" at HP<=0, heal could revive the dead).
const counterState = startBattle({ deck: Array(20).fill("toll"),
  enemy: makeEnemy("drownedKnight", 3), playerHp: 3, maxHp: 72, rng: mulberry32(17) });
counterState.hand = ["doubleToll", "lighthouse"]; counterState.oil = 9;
counterState.enemy.counter = 4;
playCard(counterState, 0);
assert.equal(counterState.phase, "lost", "Counter kill during playCard must lose the battle");
assert.equal(playCard(counterState, 0), false, "no cards (not even heal) after death");

// Counter kill also stops the killing card's own follow-up effects:
// Dawn Bell must not draw 2 for a keeper who died on its hit.
const dawnState = startBattle({ deck: Array(20).fill("toll"),
  enemy: makeEnemy("drownedKnight", 3), playerHp: 3, maxHp: 72, rng: mulberry32(23) });
dawnState.hand = ["dawnBell", "toll"]; dawnState.oil = 9;
dawnState.enemy.counter = 4;
playCard(dawnState, 0);
assert.equal(dawnState.phase, "lost");
assert.deepEqual(dawnState.hand, ["toll"], "Dawn Bell draw must not resolve after Counter kill");

// Guide Lamp really chooses: top 3 are wick/tideGuard/heavyToll (top = end),
// it must take heavyToll and leave the other two on the pile.
const guideState = startBattle({ deck: Array(20).fill("toll"),
  enemy: makeEnemy("fogEel", 1), playerHp: 72, maxHp: 72, rng: mulberry32(13) });
guideState.hand = ["guideLamp"]; guideState.oil = 3;
guideState.drawPile = ["toll", "wick", "tideGuard", "heavyToll"]; guideState.discardPile = [];
playCard(guideState, 0);
assert.ok(guideState.hand.includes("heavyToll"), "Guide Lamp must take the best of the top 3");
assert.deepEqual(guideState.drawPile, ["toll", "wick", "tideGuard"], "Guide Lamp leaves the rest on top");

// Hush vs attackArmor: Anchor Crab intent is Attack 5 + Armor 6; Hush -4
// must cut it to 1 (kind "attackArmor" once slipped past includes("attack")).
const hushState = startBattle({ deck: starterDeck(), enemy: makeEnemy("anchorCrab", 1),
  playerHp: 72, maxHp: 72, rng: mulberry32(17) });
hushState.hand = ["hushBell"]; hushState.oil = 3; hushState.player.block = 0;
playCard(hushState, 0); endTurn(hushState);
assert.equal(hushState.player.hp, 71, "Hush must reduce attackArmor damage 5 -> 1");
assert.equal(hushState.enemy.block, 6, "attackArmor still grants its Armor");

// Hush vs multiAttack: Lantern Jelly 4x2, Hush -4 cuts total 8 -> 4 once,
// not -4 per hit (which wrongly left 0x2).
const hushMulti = startBattle({ deck: starterDeck(), enemy: makeEnemy("lanternJelly", 1),
  playerHp: 72, maxHp: 72, rng: mulberry32(19) });
hushMulti.enemy.intentIndex = 1; // Attack 4x2
hushMulti.hand = ["hushBell"]; hushMulti.oil = 3; hushMulti.player.block = 0;
playCard(hushMulti, 0); endTurn(hushMulti);
assert.equal(hushMulti.player.hp, 68, "Hush must cut multiAttack total 8 -> 4, not per hit");

// Reward guarantee: 1000 rolls, each has a defense/draw card, no duplicates
const rngR = mulberry32(99);
for (let i = 0; i < 1000; i++) {
  const picks = rollRewardChoices(rngR);
  assert.equal(new Set(picks).size, 3);
  assert.ok(picks.some((id) => ["defense", "draw"].includes(CARD_DEFS[id].kind)));
}

// Map shape: 7 floors, boss on top
const map = generateTowerMap(mulberry32(3));
assert.equal(map.length, 7);
assert.equal(map[6][0].type, "boss");

// --- 200-run simulation, greedy policy through the real battle logic ---
function greedyTurn(state) {
  let guard = 0;
  while (state.phase === "battle" && guard++ < 30) {
    const intent = currentIntent(state.enemy);
    const incoming = ["attack", "multiAttack", "attackArmor"].includes(intent.kind)
      ? (intent.amount || 0) * (intent.hits || 1) : 0;
    let best = -1, bestScore = -1;
    state.hand.forEach((entry, i) => {
      if (!canPlay(state, i)) return;
      const d = cardDef(entry);
      let score = (d.dmg || 0) * (d.hits || 1) + (d.draw || 0) * 4 + (d.vuln || 0) * 3 + (d.energy || 0) * 5;
      if (d.block) score += state.player.block < incoming ? d.block * 1.2 : d.block * 0.4;
      if (d.special === "echo" || d.special === "everlight") score += 6;
      if (d.heal) score += state.player.hp < 40 ? 10 : 2;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best < 0) break;
    if (!playCard(state, best)) break;
  }
}

function simulateRun(seed) {
  const rng = mulberry32(seed);
  let deck = starterDeck(), hp = 72; const maxHp = 72, relics = [];
  let totalTurns = 0, totalBlock = 0, battles = 0;
  const floors = generateTowerMap(rng);
  for (const rooms of floors) {
    // Greedy room choice: rest when hurt, treasure when offered, else first battle.
    let room = rooms[0];
    if (hp < 34 && rooms.some((r) => r.type === "rest")) room = rooms.find((r) => r.type === "rest");
    else if (rooms.some((r) => r.type === "treasure")) room = rooms.find((r) => r.type === "treasure");
    if (room.type === "rest") {
      if (hp < 50) hp = Math.min(maxHp, hp + restHealAmount(relics));
      else { const i = deck.findIndex((c) => !c.endsWith("+")); if (i >= 0) deck[i] += "+"; }
      continue;
    }
    if (room.type === "treasure") { const r = rollRelicChoices(rng, relics)[0]; if (r) relics.push(r); continue; }
    const enemy = room.type === "boss" ? makeEnemy("fogBellHeart", 7)
      : room.type === "elite" ? makeEnemy("drownedKnight", 3)
      : enemyForFloor(room.floor, rng);
    const state = startBattle({ deck, enemy, playerHp: hp, maxHp, relics, rng });
    let guard = 0;
    while (state.phase === "battle" && guard++ < 60) { greedyTurn(state); if (state.phase === "battle") endTurn(state); }
    hp = state.player.hp; totalTurns += state.stats.turns; totalBlock += state.stats.blockGained; battles++;
    assert.ok(state.oil >= 0);
    if (state.phase !== "won") return { won: false, floor: room.floor, totalTurns, totalBlock, battles };
    if (room.type === "elite") { const r = rollRelicChoices(rng, relics)[0]; if (r) relics.push(r); }
    if (room.type !== "boss") {
      const picks = rollRewardChoices(rng);
      const chosen = picks.sort((x, y) =>
        ((CARD_DEFS[y].dmg || 0) + (CARD_DEFS[y].block || 0)) - ((CARD_DEFS[x].dmg || 0) + (CARD_DEFS[x].block || 0)))[0];
      deck.push(chosen);
    }
  }
  return { won: true, floor: 7, totalTurns, totalBlock, battles, hpLeft: hp };
}

const N = 200;
let wins = 0, turns = 0, block = 0, battles = 0;
const deathFloor = {};
for (let seed = 1; seed <= N; seed++) {
  const r = simulateRun(seed * 7919);
  if (r.won) wins++; else deathFloor[r.floor] = (deathFloor[r.floor] || 0) + 1;
  turns += r.totalTurns; block += r.totalBlock; battles += r.battles;
}
console.log(`SIM ${N} runs: winrate=${(wins / N * 100).toFixed(1)}% avgBattleTurns=${(turns / battles).toFixed(2)} avgBlockPerTurn=${(block / turns).toFixed(2)} deathsByFloor=${JSON.stringify(deathFloor)}`);
console.log("ALL SELFTESTS PASS");
