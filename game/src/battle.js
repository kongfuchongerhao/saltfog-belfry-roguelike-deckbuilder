// battle.js — pure battle state machine: draw, play cards, enemy intents.
// One mulberry32 stream seeds the whole run, so ?seed= replays a run exactly.

import { CARD_DEFS, BELL_CARDS, upgradedCard } from "./cards.js";
import { currentIntent } from "./enemies.js";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(deck, rng) {
  const out = [...deck];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// A deck entry is a card id, or "id+" for an upgraded card.
export function cardDef(entry) {
  return entry.endsWith("+") ? upgradedCard(entry.slice(0, -1)) : CARD_DEFS[entry];
}
export function cardId(entry) { return entry.replace(/\+$/, ""); }

export function startBattle({ deck, enemy, playerHp, maxHp, relics = [], rng }) {
  const state = {
    phase: "battle", rng, enemy, relics,
    player: { hp: playerHp, maxHp, block: 0, vuln: 0, thorns: 0, counter: 0 },
    drawPile: shuffle(deck, rng), hand: [], discardPile: [], exhaustPile: [],
    oil: 0, maxOil: 3, turn: 0, echoBonus: 0, hush: 0, retainBlock: false,
    addOilUsed: false, everlight: 0, drawPenalty: 0, log: [],
    stats: { blockGained: 0, turns: 0 },
  };
  if (relics.includes("anchorChain")) state.player.thorns += 2;
  beginPlayerTurn(state, relics.includes("oilFlask") ? 4 : 3);
  // After beginPlayerTurn: it resets Block, so Salt Pouch must land after it.
  if (relics.includes("saltPouch")) state.player.block += 5;
  // Fog Chart: the map is always fully visible, so its edge is a charted
  // opening hand — one extra card on turn 1 only.
  if (relics.includes("fogChart")) drawCards(state, 1);
  return state;
}

export function drawCards(state, count) {
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= 10) { state.log.push("Hand full: drawn card discarded."); }
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) return;
      state.drawPile = shuffle(state.discardPile, state.rng);
      state.discardPile = [];
    }
    const card = state.drawPile.pop();
    if (state.hand.length < 10) state.hand.push(card); else state.discardPile.push(card);
  }
}

export function beginPlayerTurn(state, oil = state.maxOil) {
  state.turn += 1;
  state.stats.turns += 1;
  state.oil = oil;
  state.echoBonus = 0;
  state.hush = 0;
  state.addOilUsed = false;
  if (!state.retainBlock) state.player.block = 0;
  else state.player.block = Math.floor(state.player.block / 2);
  state.retainBlock = false;
  const drawCount = Math.max(1, 5 + state.everlight - state.drawPenalty);
  state.drawPenalty = 0;
  drawCards(state, drawCount);
}

function dealDamageToEnemy(state, base, entry) {
  const enemy = state.enemy;
  let amount = base;
  if (state.echoBonus && BELL_CARDS.includes(cardId(entry))) amount += state.echoBonus;
  if (entry === "toll" || entry === "toll+") { /* copper tongue handled below */ }
  if (state.relics.includes("copperTongue") && BELL_CARDS.includes(cardId(entry)) && !state.copperUsed) {
    amount += 3; state.copperUsed = true;
  }
  if (enemy.vuln > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  enemy.hp -= amount - blocked;
  state.log.push(`${cardDef(entry).name} hits ${enemy.name} for ${amount - blocked}.`);
  if (enemy.counter > 0 && enemy.hp > 0) hurtPlayer(state, enemy.counter, true);
}

function hurtPlayer(state, amount, piercing = false) {
  const player = state.player;
  let dmg = amount;
  if (player.vuln > 0) dmg = Math.floor(dmg * 1.5);
  if (!piercing) {
    const blocked = Math.min(player.block, dmg);
    player.block -= blocked;
    dmg -= blocked;
  }
  player.hp -= dmg;
  if (dmg > 0 && player.thorns > 0) state.enemy.hp -= player.thorns;
  if (dmg > 0 && player.counter > 0) { state.enemy.hp -= player.counter; player.counter = 0; }
  return dmg;
}

export function canPlay(state, handIndex) {
  const entry = state.hand[handIndex];
  if (!entry || state.phase !== "battle") return false;
  return cardDef(entry).cost <= state.oil;
}

export function playCard(state, handIndex) {
  if (!canPlay(state, handIndex)) return false;
  const entry = state.hand.splice(handIndex, 1)[0];
  const def = cardDef(entry);
  state.oil -= def.cost;
  if (state.oil < 0) state.oil = 0; // oil never goes negative
  const enemy = state.enemy;
  // Stop mid-card if either side dies: enemy Counter can kill the player
  // on hit 1 of Double Toll, and hit 2 must not land from beyond the grave.
  if (def.dmg) for (let h = 0; h < (def.hits || 1); h++) {
    if (enemy.hp <= 0 || state.player.hp <= 0) break;
    dealDamageToEnemy(state, def.dmg, entry);
  }
  // Enemy Counter killed the keeper on the hit: the rest of the card
  // (Dawn Bell's draw, block, specials) must not resolve for a dead player.
  if (state.player.hp <= 0) {
    state.discardPile.push(entry);
    state.phase = "lost";
    return true;
  }
  if (def.block) { state.player.block += def.block; state.stats.blockGained += def.block; }
  if (def.thorns) state.player.thorns += def.thorns;
  if (def.vuln) enemy.vuln += def.vuln;
  if (def.stun && !enemy.boss && !enemy.elite) enemy.stunned += def.stun;
  if (def.heal) state.player.hp = Math.min(state.player.maxHp, state.player.hp + def.heal);
  if (def.draw) drawCards(state, def.draw);
  switch (def.special) {
    case "echo": state.echoBonus += def.upgraded ? 3 : 2; break;
    case "hush": state.hush += def.upgraded ? 6 : 4; break; // matches upgraded card text (-6)
    case "ebb": state.retainBlock = true; state.player.counter += def.upgraded ? 6 : 4; break; // matches upgraded text
    case "deepDive": {
      const worst = state.hand.findIndex((c) => cardDef(c).cost > state.oil);
      const idx = worst >= 0 ? worst : 0;
      if (state.hand.length) state.discardPile.push(state.hand.splice(idx, 1)[0]);
      drawCards(state, def.upgraded ? 3 : 2);
      break;
    }
    case "addOil":
      if (def.upgraded || !state.addOilUsed) { state.oil += 1; state.addOilUsed = true; }
      break;
    case "everlight": state.everlight += def.upgraded ? 2 : 1; break;
    case "guideLamp": {
      // Card text promises a choice: peek at the top 3, take the best
      // (by the same rough value the sim uses), leave the rest on top.
      const take = def.upgraded ? 2 : 1;
      for (let t = 0; t < take; t++) {
        if (!state.drawPile.length && state.discardPile.length) {
          state.drawPile = shuffle(state.discardPile, state.rng); state.discardPile = [];
        }
        const peek = state.drawPile.slice(-3);
        if (!peek.length || state.hand.length >= 10) break;
        const value = (e) => { const d = cardDef(e);
          return (d.dmg || 0) * (d.hits || 1) + (d.block || 0) + (d.draw || 0) * 4
            + (d.vuln || 0) * 3 + (d.heal || 0) - d.cost; };
        const best = peek.reduce((bi, e, i) => value(e) > value(peek[bi]) ? i : bi, 0);
        const idx = state.drawPile.length - peek.length + best;
        const [picked] = state.drawPile.splice(idx, 1);
        state.hand.push(picked);
        state.log.push(`Guide Lamp: took ${cardDef(picked).name} from the top ${peek.length}.`);
      }
      break;
    }
  }
  state.discardPile.push(entry);
  if (enemy.hp <= 0) state.phase = "won";
  // Enemy Counter (piercing) can kill the player during their own card:
  // without this the battle stayed open at HP<=0 and Lighthouse could
  // heal a dead keeper back into the run.
  else if (state.player.hp <= 0) state.phase = "lost";
  return true;
}

export function endTurn(state) {
  if (state.phase !== "battle") return state.phase;
  state.discardPile.push(...state.hand);
  state.hand = [];
  const enemy = state.enemy;
  enemy.block = 0;
  enemy.counter = 0;
  const intent = currentIntent(enemy);
  if (enemy.stunned > 0) {
    enemy.stunned -= 1;
    state.log.push(`${enemy.name} is stunned.`);
  } else {
    // "attackArmor" has a capital A, so includes("attack") missed it and
    // Hush did nothing against the Anchor Crab — list damaging kinds.
    const damaging = ["attack", "multiAttack", "attackArmor"].includes(intent.kind);
    // Hush cuts the intent's TOTAL damage once ("intent damage -4"), not
    // -4 per hit: vs Lantern Jelly 4x2 it must leave 4, not 0x2.
    let hushLeft = damaging ? state.hush : 0;
    const nextHit = (base) => { const cut = Math.min(base, hushLeft); hushLeft -= cut; return base - cut; };
    switch (intent.kind) {
      case "attack": hurtPlayer(state, nextHit(intent.amount || 0)); break;
      case "multiAttack": for (let h = 0; h < intent.hits; h++) {
        if (enemy.hp <= 0 || state.player.hp <= 0) break; // thorns may end it mid-volley
        hurtPlayer(state, nextHit(intent.amount || 0));
      } break;
      case "attackArmor": hurtPlayer(state, nextHit(intent.amount || 0)); enemy.block += intent.armor; break;
      case "summonFog": state.drawPenalty += 1; break;
      case "vulnerable": state.player.vuln += intent.amount; break;
      case "blockCounter": enemy.block += intent.amount; enemy.counter += intent.counter; break;
      case "charge": break;
    }
    state.log.push(`${enemy.name}: ${intent.label}.`);
  }
  enemy.intentIndex += 1;
  if (enemy.vuln > 0) enemy.vuln -= 1;
  if (state.player.vuln > 0) state.player.vuln -= 1;
  if (enemy.hp <= 0) { state.phase = "won"; return state.phase; }
  if (state.player.hp <= 0) { state.phase = "lost"; return state.phase; }
  beginPlayerTurn(state);
  return state.phase;
}

export function deckTotal(state) {
  return state.drawPile.length + state.hand.length + state.discardPile.length + state.exhaustPile.length;
}
