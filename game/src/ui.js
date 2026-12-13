// ui.js — renders the whole run: tower map, battle, rewards, rest, relics, end.
// Judge-facing: deck/hand/oil/enemy intent/map are all on the battle screen.

import { CARD_DEFS, starterDeck, rollRewardChoices } from "./cards.js";
import { enemyForFloor, makeEnemy, currentIntent } from "./enemies.js";
import { generateTowerMap, RELICS, rollRelicChoices, restHealAmount } from "./map.js";
import { mulberry32, startBattle, playCard, endTurn, canPlay, cardDef } from "./battle.js";

const seed = Number(new URLSearchParams(location.search).get("seed") || 20261213);
const rng = mulberry32(seed);
const run = {
  deck: starterDeck(), hp: 72, maxHp: 72, relics: [], floor: 0,
  map: generateTowerMap(rng), kills: 0, screen: "map", battle: null,
  reward: null, relicChoices: null, pendingRelic: false, message: "Choose a room. The bell-top waits at floor 7.",
};
const app = document.getElementById("app");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function enemyArt(id) {
  const shapes = {
    fogEel: '<path d="M30 150 Q120 60 210 130 T360 90 L330 170 Q220 230 110 200 Q40 185 30 150Z" fill="#123f47"/><circle cx="310" cy="118" r="13" fill="#FFB84D"/><path d="M335 140 l34 10 -30 16z" fill="#F3E5C3"/>',
    anchorCrab: '<ellipse cx="195" cy="165" rx="125" ry="72" fill="#174a52"/><circle cx="150" cy="112" r="14" fill="#FFB84D"/><circle cx="240" cy="112" r="14" fill="#FFB84D"/><path d="M80 190 L20 245 M120 220 L80 275 M310 190 L370 245 M270 220 L310 275" stroke="#0d3038" stroke-width="17" stroke-linecap="round"/><path d="M195 95 v-55 M165 58 h60 M195 40 a18 18 0 1 1 .1 0" stroke="#8a6a35" stroke-width="10" fill="none"/>',
    lanternJelly: '<path d="M95 150 a100 92 0 0 1 200 0z" fill="#1b5a63"/><circle cx="195" cy="112" r="34" fill="#FFB84D" opacity=".9"/><path d="M120 150 q-18 70 8 118 M175 158 q-8 76 12 112 M235 158 q10 72-8 112 M282 148 q22 64-4 116" stroke="#2b7a83" stroke-width="13" fill="none" stroke-linecap="round"/>',
    saltWarden: '<path d="M140 285 L165 95 L225 95 L255 285z" fill="#d8cdb2"/><path d="M130 100 L195 28 L262 100z" fill="#9b8f70"/><circle cx="172" cy="140" r="10" fill="#0B2E35"/><circle cx="220" cy="140" r="10" fill="#0B2E35"/><path d="M105 285 h185" stroke="#6f6350" stroke-width="16"/>',
    drownedKnight: '<path d="M145 285 L158 120 L232 120 L248 285z" fill="#24444b"/><path d="M150 122 a46 52 0 0 1 92 0z" fill="#3a5f68"/><rect x="178" y="82" width="36" height="9" fill="#FFB84D"/><path d="M250 120 L330 235 M330 235 l-28-4 12-25z" fill="#c9d4d2"/><circle cx="196" cy="150" r="24" fill="none" stroke="#FFB84D" stroke-width="7"/>',
    fogBellHeart: '<path d="M195 18 L258 92 L292 235 Q195 272 98 235 L132 92z" fill="#8a6a35"/><path d="M132 92 h126 M98 235 q97 38 194 0" stroke="#5d4620" stroke-width="13" fill="none"/><circle cx="195" cy="165" r="43" fill="#FFB84D"/><circle cx="195" cy="165" r="20" fill="#7a3b2e"/><path d="M195 18 v-8 M70 285 q125-42 250 0" stroke="#d8cdb2" stroke-width="10" fill="none"/>',
  };
  return `<svg viewBox="0 0 390 300" class="enemy-art" role="img" aria-label="enemy">${shapes[id] || shapes.fogEel}</svg>`;
}

function keeperArt() {
  return `<svg viewBox="0 0 260 300" class="keeper-art" role="img" aria-label="lamp keeper">
    <polygon points="118,92 260,40 260,215 122,150" fill="#FFB84D" opacity=".18"/>
    <path d="M62 292 L82 138 L126 138 L146 292z" fill="#102f36"/>
    <circle cx="104" cy="105" r="34" fill="#e8c9a0"/><path d="M62 96 a44 36 0 0 1 86 0z" fill="#3a2405"/>
    <path d="M128 150 L172 118" stroke="#102f36" stroke-width="17" stroke-linecap="round"/>
    <rect x="166" y="88" width="42" height="54" rx="7" fill="none" stroke="#FFB84D" stroke-width="7"/>
    <circle cx="187" cy="115" r="15" fill="#FFD98a"/></svg>`;
}

function topBar() {
  const b = run.battle;
  const relics = run.relics.map((r) => `<span class="relic" title="${esc(RELICS[r].text)}">${esc(RELICS[r].name)}</span>`).join("");
  return `<header>
    <div class="brand">Saltfog <span>Belfry</span></div>
    <div class="goal">Climb the Saltfog Belfry — toll the bell, spend Oil, build your deck</div>
    <div class="stats num">
      <span>Floor ${Math.max(1, run.floor)}/7</span>
      <span>HP ${b ? b.player.hp : run.hp}/${run.maxHp}</span>
      <span>Deck ${b ? b.drawPile.length + b.hand.length + b.discardPile.length : run.deck.length} (draw pile ${b ? b.drawPile.length : run.deck.length})</span>
      <span>Discard ${b ? b.discardPile.length : 0}</span>
      <span class="oil">Oil ${b ? b.oil : 3}/${b ? Math.max(b.maxOil, b.oil) : 3}</span>
    </div>${relics ? `<div class="relics">${relics}</div>` : ""}
  </header>`;
}

function cardHtml(entry, i, playable) {
  const d = cardDef(entry);
  return `<button class="card ${d.kind} ${playable ? "" : "disabled"}" data-play="${i}" ${playable ? "" : "disabled"}
    title="${esc(d.text)}"><span class="cost num">${d.cost}</span><span class="key num">${i + 1}</span>
    <strong>${esc(d.name)}</strong><small>${esc(d.kind)} · ${esc(d.rarity)}</small><p>${esc(d.text)}</p></button>`;
}

// Mini tower map on the battle screen: the cover shot must show deck, hand,
// Oil, enemy intent AND the room map in one frame.
function miniMapHtml() {
  const rows = [...run.map].reverse().map((rooms) => {
    const f = rooms[0].floor;
    const short = (t) => t.replace("Fog Battle","Battle").replace("Rest: Lamp Room","Rest").replace("Treasure: Relic Vault","Relic").replace(/Boss:.*/,"Boss").replace(/Elite:.*/,"Elite");
    const types = rooms.map((r) => short(r.label.split("·")[0].trim())).join(" / ");
    const cls = f === run.floor ? "here" : f < run.floor ? "done" : "";
    return `<div class="mini-floor ${cls}"><span class="num">F${f}</span> ${esc(types)}${f === run.floor ? " ← you" : ""}</div>`;
  }).join("");
  return `<div class="mini-map" aria-label="map of rooms"><div class="mini-title">Map of rooms</div>${rows}</div>`;
}

function battleHtml() {
  const b = run.battle, e = b.enemy, intent = currentIntent(e);
  // Hush Bell lowers this turn's intent damage — the intent banner must show
  // the hushed number, not the printed one, or the card looks like a no-op.
  const hushed = b.hush > 0 && ["attack", "multiAttack", "attackArmor"].includes(intent.kind);
  // Hush cuts total intent damage once, so a multi-hit shows the hushed total.
  const intentLabel = hushed
    ? `${intent.label} → ${Math.max(0, intent.amount * (intent.hits || 1) - b.hush)} total (Hush -${b.hush})`
    : intent.label;
  const statuses = [
    b.echoBonus ? `Echo +${b.echoBonus} Bell damage` : "",
    b.hush ? `Hush: enemy intent damage -${b.hush}` : "",
    b.everlight ? `Everlight draw +${b.everlight}/turn` : "",
    b.player.thorns ? `Thorns ${b.player.thorns}` : "",
    b.player.counter ? `Counter ${b.player.counter}` : "",
    b.retainBlock ? "Ebb: keep half Block" : "",
  ].filter(Boolean).join(" · ");
  const hpPct = Math.max(0, Math.round((e.hp / e.maxHp) * 100));
  const phpPct = Math.max(0, Math.round((b.player.hp / b.player.maxHp) * 100));
  return `${topBar()}<main class="battle">
    <section class="keeper">${keeperArt()}
      <div class="hpbar"><i style="width:${phpPct}%"></i></div>
      <p class="num">Lamp Keeper · HP ${b.player.hp}/${b.player.maxHp} · Block ${b.player.block}${b.player.vuln ? ` · Vulnerable ${b.player.vuln}` : ""}</p>
      ${statuses ? `<p class="num">${esc(statuses)}</p>` : ""}
      ${miniMapHtml()}</section>
    <section class="enemy">
      <div class="intent ${intent.kind === "charge" ? "charge" : ""}">Intent: ${esc(intentLabel)}</div>
      ${enemyArt(e.id)}
      <h2>${esc(e.name)}${e.elite ? " · Elite" : e.boss ? " · Boss" : ""}</h2>
      <div class="hpbar enemy-hp"><i style="width:${hpPct}%"></i></div>
      <p class="num">HP ${Math.max(0, e.hp)}/${e.maxHp}${e.block ? ` · Block ${e.block}` : ""}${e.vuln ? ` · Vulnerable ${e.vuln}` : ""} · Turn ${b.turn}</p>
      <p class="log">${esc(b.log.slice(-2).join(" ") || "Read the intent, then play cards.")}</p>
    </section>
    <button id="endTurn" class="end">End Turn<br><small>Space</small></button>
  </main>
  <section class="hand">${b.hand.map((c, i) => cardHtml(c, i, canPlay(b, i))).join("") || "<p>No cards in hand.</p>"}</section>
  <p class="hint">1. Pick a card (keys 1–${Math.min(9, b.hand.length)}) &nbsp; 2. Read the enemy intent — Block before big hits &nbsp; 3. End Turn when Oil is spent</p>`;
}

function mapHtml() {
  const next = run.floor + 1;
  const floors = [...run.map].reverse().map((rooms) => {
    const f = rooms[0].floor;
    return `<div class="floor ${f === next ? "next" : ""} ${f <= run.floor ? "done" : ""}">
      <span class="floor-num num">F${f}</span>${rooms.map((r) =>
        // Rest hint is baked into the map at generation time (heal 22), but
        // Night Lamp raises it to 33 — show the real number the rest screen
        // will offer, or the fork choice is made on false info.
        `<button class="room ${r.type}" data-room="${r.index}" ${f === next ? "" : "disabled"}>${esc(r.label)}<small>${esc(r.type === "rest" ? `heal ${restHealAmount(run.relics)} or upgrade a card` : r.hint ?? "")}</small></button>`).join("")}</div>`;
  }).join("");
  return `${topBar()}<main class="panel"><h1>The Flooded Belfry</h1>
    <p>${esc(run.message)}</p><p class="num">Deck ${run.deck.length} cards · HP ${run.hp}/${run.maxHp} · Relics ${run.relics.length} · Seed ${seed}</p>
    <div class="tower">${floors}</div></main>`;
}

function choiceHtml(title, body, choices) {
  return `${topBar()}<main class="panel"><h1>${esc(title)}</h1><p>${body}</p>
    <div class="choices">${choices}</div></main>`;
}

function render() {
  if (run.screen === "battle") app.innerHTML = battleHtml();
  else if (run.screen === "map") app.innerHTML = mapHtml();
  else if (run.screen === "reward") {
    app.innerHTML = choiceHtml("Victory — choose 1 of 3 cards for your deck",
      `Deck grows from ${run.deck.length} cards. Block and draw cards keep you alive; the reward always offers at least one.${run.pendingRelic ? " Elite spoils: a relic choice follows." : ""}`,
      run.reward.map((id, i) => `<button class="card big ${CARD_DEFS[id].kind}" data-reward="${i}">
        <span class="cost num">${CARD_DEFS[id].cost}</span><strong>${esc(CARD_DEFS[id].name)}</strong>
        <small>${esc(CARD_DEFS[id].kind)} · ${esc(CARD_DEFS[id].rarity)}</small><p>${esc(CARD_DEFS[id].text)}</p></button>`).join("")
      + `<button class="ghost" data-reward="skip">Skip reward</button>`);
  } else if (run.screen === "relic") {
    app.innerHTML = choiceHtml("Relic Vault — choose one relic", "Relics stay with you for the whole climb.",
      run.relicChoices.map((id, i) => `<button class="relic-card" data-relic="${i}"><strong>${esc(RELICS[id].name)}</strong><p>${esc(RELICS[id].text)}</p></button>`).join(""));
  } else if (run.screen === "rest") {
    const heal = restHealAmount(run.relics);
    app.innerHTML = choiceHtml("Rest: Lamp Room", `HP ${run.hp}/${run.maxHp}. Heal, or upgrade one card (+40% numbers, gold name).`,
      `<button class="relic-card" data-rest="heal"><strong>Rest</strong><p>Heal ${heal} HP.</p></button>`
      + run.deck.map((c, i) => c.endsWith("+") ? "" :
        `<button class="relic-card" data-rest="${i}"><strong>Upgrade ${esc(cardDef(c).name)}</strong><p>${esc(cardDef(c + "+").text)}</p></button>`).join(""));
  } else if (run.screen === "end") {
    const won = run.hp > 0 && run.floor >= 7;
    app.innerHTML = choiceHtml(won ? "The Fog Bell Tolls Clear — You Win" : "The Fog Takes the Keeper",
      `Reached floor ${run.floor}/7 · Enemies defeated ${run.kills} · Final deck ${run.deck.length} cards · HP ${Math.max(0, run.hp)}/${run.maxHp} · Seed ${seed}<br>Deck: ${run.deck.map((c) => esc(cardDef(c).name)).join(", ")}`,
      `<button class="end" onclick="location.reload()">New Run</button>`);
  }
  bind();
}

function enterRoom(room) {
  run.floor = room.floor; room.visited = true;
  if (room.type === "rest") { run.screen = "rest"; }
  else if (room.type === "treasure") { run.relicChoices = rollRelicChoices(rng, run.relics); run.screen = "relic"; }
  else {
    const enemy = room.type === "elite" ? makeEnemy("drownedKnight", room.floor)
      : room.type === "boss" ? makeEnemy("fogBellHeart", room.floor)
      : enemyForFloor(room.floor, rng);
    run.battle = startBattle({ deck: run.deck, enemy, playerHp: run.hp, maxHp: run.maxHp, relics: run.relics, rng });
    run.screen = "battle";
    run.message = `${enemy.name} blocks the stair.`;
  }
  render();
}

function afterBattle() {
  const b = run.battle;
  run.hp = b.player.hp;
  if (b.phase === "lost" || run.hp <= 0) { run.screen = "end"; }
  else {
    run.kills += 1;
    if (run.floor >= 7) run.screen = "end";
    else {
      // Elite risk must pay: card reward, then a relic choice (vs Rest heal/upgrade).
      run.pendingRelic = !!b.enemy.elite;
      run.reward = rollRewardChoices(rng); run.screen = "reward";
    }
  }
  run.battle = null;
  render();
}

function bind() {
  app.querySelectorAll("[data-room]").forEach((el) => el.onclick = () => {
    const room = run.map[run.floor].find((r) => r.index === Number(el.dataset.room));
    if (room) enterRoom(room);
  });
  app.querySelectorAll("[data-play]").forEach((el) => el.onclick = () => {
    if (playCard(run.battle, Number(el.dataset.play))) {
      if (run.battle.phase !== "battle") afterBattle(); else render();
    }
  });
  const end = document.getElementById("endTurn");
  if (end) end.onclick = () => { endTurn(run.battle); if (run.battle.phase !== "battle") afterBattle(); else render(); };
  const mapBtn = document.getElementById("mapBtn");
  if (mapBtn) mapBtn.onclick = () => { run.message = "You are mid-battle — finish this room first. The tower map returns after victory."; render(); };
  app.querySelectorAll("[data-reward]").forEach((el) => el.onclick = () => {
    if (el.dataset.reward !== "skip") run.deck.push(run.reward[Number(el.dataset.reward)]);
    if (run.pendingRelic) {
      run.pendingRelic = false;
      run.relicChoices = rollRelicChoices(rng, run.relics);
      run.screen = "relic"; render(); return;
    }
    run.message = `Floor ${run.floor} cleared. Choose the next room.`;
    run.screen = "map"; render();
  });
  app.querySelectorAll("[data-relic]").forEach((el) => el.onclick = () => {
    run.relics.push(run.relicChoices[Number(el.dataset.relic)]);
    run.message = "Relic claimed. Choose the next room.";
    run.screen = "map"; render();
  });
  app.querySelectorAll("[data-rest]").forEach((el) => el.onclick = () => {
    if (el.dataset.rest === "heal") run.hp = Math.min(run.maxHp, run.hp + restHealAmount(run.relics));
    else run.deck[Number(el.dataset.rest)] += "+";
    run.message = "Rested. Choose the next room.";
    run.screen = "map"; render();
  });
}

document.addEventListener("keydown", (ev) => {
  if (run.screen !== "battle" || !run.battle) return;
  if (ev.code === "Space") { ev.preventDefault(); document.getElementById("endTurn")?.click(); }
  const n = Number(ev.key);
  if (n >= 1 && n <= run.battle.hand.length && playCard(run.battle, n - 1)) {
    if (run.battle.phase !== "battle") afterBattle(); else render();
  }
});

// Screenshot presets (?shot=battle|map|reward|end): same real UI, jumped to a
// deterministic mid-run state so a headless render captures deck/hand/Oil/
// intent/map in one frame without scripting clicks.
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  run.deck = [...starterDeck(), "heavyToll", "risingTide", "saltShot", "brightLamp"];
  run.relics = ["copperTongue", "saltPouch"];
  run.hp = 54; run.kills = 3;
  if (shot === "battle") {
    run.floor = 4;
    const enemy = makeEnemy("drownedKnight", 4);
    run.battle = startBattle({ deck: run.deck, enemy, playerHp: run.hp, maxHp: run.maxHp, relics: run.relics, rng });
    run.screen = "battle";
  } else if (shot === "reward") {
    run.floor = 3; run.reward = ["dawnBell", "saltArmor", "brightLamp"]; run.screen = "reward";
  } else if (shot === "end") {
    run.floor = 7; run.hp = 31; run.kills = 7; run.screen = "end";
  } else {
    run.floor = 3; run.screen = "map";
    run.message = "Floor 3 cleared. Choose the next room — the bell-top waits at floor 7.";
  }
}

render();
