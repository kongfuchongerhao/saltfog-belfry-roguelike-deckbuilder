// enemies.js — six fog-beasts with readable, rotating intents.
// Boss Heart of the Fog Bell: HP 115 (locked value), enrages below half HP.

export const BOSS_HP = 115;

export const ENEMY_DEFS = {
  fogEel:        { name: "Fog Eel",              hp: 34, intents: [
    { kind: "attack", amount: 7,  label: "Attack 7" },
    { kind: "charge", amount: 0,  label: "Charging" },
    { kind: "attack", amount: 14, label: "Attack 14" } ] },
  anchorCrab:    { name: "Anchor Crab",          hp: 40, intents: [
    { kind: "attackArmor", amount: 5, armor: 6, label: "Attack 5 + Armor 6" },
    { kind: "attack", amount: 9,  label: "Attack 9" } ] },
  lanternJelly:  { name: "Lantern Jelly",        hp: 30, intents: [
    { kind: "summonFog", amount: 0, label: "Summon Fog: draw -1" },
    { kind: "multiAttack", amount: 4, hits: 2, label: "Attack 4x2" } ] },
  saltWarden:    { name: "Salt Warden",          hp: 46, intents: [
    { kind: "vulnerable", amount: 2, label: "Vulnerable 2" },
    { kind: "attack", amount: 10, label: "Attack 10" } ] },
  drownedKnight: { name: "Drowned Knight",       hp: 95, elite: true, intents: [
    { kind: "attack", amount: 12, label: "Attack 12" },
    { kind: "blockCounter", amount: 14, counter: 4, label: "Block 14 + Counter 4" } ] },
  fogBellHeart:  { name: "Heart of the Fog Bell", hp: BOSS_HP, boss: true, intents: [
    { kind: "summonFog", amount: 0, label: "Summon Fog: draw -1" },
    { kind: "attack", amount: 9,  label: "Attack 9" },
    { kind: "charge", amount: 0,  label: "Charging" },
    { kind: "attack", amount: 18, label: "Attack 18" } ] },
};

const NORMAL_BY_FLOOR = ["fogEel", "anchorCrab", "lanternJelly", "saltWarden", "fogEel", "anchorCrab"];

export function makeEnemy(id, floor = 1) {
  const def = ENEMY_DEFS[id];
  const scaled = def.boss || def.elite ? def.hp : 28 + floor * 6;
  return { id, name: def.name, hp: scaled, maxHp: scaled, block: 0, vuln: 0,
           intentIndex: 0, stunned: 0, counter: 0, elite: !!def.elite, boss: !!def.boss };
}

export function enemyForFloor(floor, rng) {
  if (floor >= 7) return makeEnemy("fogBellHeart", floor);
  if (floor === 3) return makeEnemy("drownedKnight", floor);
  const pool = NORMAL_BY_FLOOR.slice(0, Math.min(2 + floor, NORMAL_BY_FLOOR.length));
  return makeEnemy(pool[Math.floor(rng() * pool.length)], floor);
}

export function currentIntent(enemy) {
  const def = ENEMY_DEFS[enemy.id];
  const intent = { ...def.intents[enemy.intentIndex % def.intents.length] };
  if (enemy.boss && enemy.hp <= enemy.maxHp / 2 && intent.amount > 0) {
    intent.amount += 2;
    intent.label = intent.label.replace(/\d+/, String(intent.amount)) + " (enraged)";
  }
  if (enemy.stunned > 0) return { kind: "stunned", amount: 0, label: "Stunned" };
  return intent;
}
