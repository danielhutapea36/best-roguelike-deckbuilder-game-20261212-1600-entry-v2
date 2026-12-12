// Run state and combat rules for Emberfall Delve.
// Screens: title, map, battle, reward, rest, event, victory, defeat.
// Every random choice flows through the run's seeded rng, so ?seed=N replays a run.

import { CARDS, ENEMIES, FLOOR_PLAN, REWARD_POOL, STARTER_DECK } from './data.js';
import { makeRng } from './random.js';

export const MAX_HP = 70;
export const MAX_ENERGY = 3;
export const HAND_SIZE = 5;
export const REST_HEAL = 21; // 30% of 70
export const SPRING_HEAL = 12;

export function cardDef(id) {
  return CARDS[id];
}

export function cardFx(entry) {
  const def = CARDS[entry.id];
  return entry.upg ? def.upgFx : def.fx;
}

export function cardText(entry) {
  const def = CARDS[entry.id];
  return entry.upg ? def.upgText : def.text;
}

// ---- Run ----

export function createRun(seed) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    screen: 'title',
    // position of the last cleared node, null before the first room
    position: null,
    map: buildMap(rng),
    deck: STARTER_DECK.map((id) => ({ id, upg: false })),
    player: { hp: MAX_HP, maxHp: MAX_HP, block: 0, energy: MAX_ENERGY, str: 0, weak: 0, burn: 0 },
    battle: null,
    reward: null,
    rest: null,
    event: null,
    stats: { battlesWon: 0, cardsPlayed: 0, damageDealt: 0, damageTaken: 0, turns: 0, floorsCleared: 0 },
    log: [],
    deckOpen: false,
    mapPeek: false,
    message: '',
  };
  return state;
}

function buildMap(rng) {
  const floors = FLOOR_PLAN.map((types, f) => {
    const shuffled = f === FLOOR_PLAN.length - 1 ? [...types] : rng.shuffle(types);
    return {
      nodes: shuffled.map((type, i) => ({
        floor: f,
        index: i,
        type,
        // x jitter keeps the map organic while staying deterministic
        x: (i + 0.5) / shuffled.length + (rng.next() - 0.5) * 0.04,
        cleared: false,
        links: [],
      })),
    };
  });
  // Link each node to the nodes it can reach on the next floor, then make sure
  // every node on the next floor is reachable from at least one node above it.
  for (let f = 0; f < floors.length - 1; f++) {
    const cur = floors[f].nodes;
    const next = floors[f + 1].nodes;
    for (const node of cur) {
      const center = cur.length === 1 ? (next.length - 1) / 2
        : (node.index * (next.length - 1)) / (cur.length - 1);
      for (let j = 0; j < next.length; j++) {
        if (Math.abs(j - center) <= 1.1) node.links.push(j);
      }
    }
    for (let j = 0; j < next.length; j++) {
      if (!cur.some((node) => node.links.includes(j))) {
        let best = cur[0];
        let bestD = Infinity;
        for (const node of cur) {
          const center = cur.length === 1 ? (next.length - 1) / 2
            : (node.index * (next.length - 1)) / (cur.length - 1);
          const d = Math.abs(j - center);
          if (d < bestD) { bestD = d; best = node; }
        }
        best.links.push(j);
        best.links.sort((a, b) => a - b);
      }
    }
  }
  return { floors };
}

// Nodes the player may enter right now.
export function availableNodes(state) {
  if (!state.position) return state.map.floors[0].nodes.map((n) => n.index);
  const nextFloor = state.position.floor + 1;
  if (nextFloor >= state.map.floors.length) return [];
  const from = state.map.floors[state.position.floor].nodes[state.position.index];
  return [...from.links];
}

export function nodeAt(state, floor, index) {
  return state.map.floors[floor].nodes[index];
}

export function enterNode(state, floor, index) {
  const node = nodeAt(state, floor, index);
  if (!node) return false;
  const expectedFloor = state.position === null ? 0 : state.position.floor + 1;
  if (floor !== expectedFloor) return false;
  if (!availableNodes(state).includes(index)) return false;
  state.position = { floor, index };
  node.cleared = true;
  state.stats.floorsCleared += 1;
  state.message = '';
  state.lastUpgrade = null;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startBattle(state, enemiesFor(floor, node.type, state.rng));
  } else if (node.type === 'rest') {
    state.rest = { healed: false, upgraded: null };
    state.screen = 'rest';
  } else if (node.type === 'event') {
    state.event = { done: false, choice: null };
    state.screen = 'event';
  }
  return true;
}

function enemiesFor(floor, type, rng) {
  if (type === 'boss') return ['ember-matriarch'];
  if (type === 'elite') return ['gilded-golem', 'cinder-mite'];
  const pool = floor < 2
    ? ['cinder-mite', 'hollow-hound']
    : floor < 5
      ? ['cinder-mite', 'hollow-hound', 'ash-cultist']
      : ['hollow-hound', 'ash-cultist', 'cinder-mite'];
  const shuffled = rng.shuffle(pool);
  // Floor 1 can be a single foe; every later battle brings two.
  const n = floor === 0 ? (rng.chance(0.35) ? 2 : 1) : 2;
  return shuffled.slice(0, n);
}

// ---- Battle ----

export function startBattle(state, enemyIds) {
  const enemies = enemyIds.map((id) => {
    const def = ENEMIES[id];
    return {
      id, name: def.name, glyph: def.glyph, maxHp: def.hp, hp: def.hp,
      block: 0, str: 0, weak: 0, burn: 0, intent: null, dead: false,
    };
  });
  state.battle = {
    enemies,
    hand: [],
    drawPile: state.rng.shuffle(state.deck.map((c) => ({ ...c }))),
    discardPile: [],
    turn: 0,
    target: 0,
    armed: -1,
    over: false,
  };
  state.screen = 'battle';
  state.player.block = 0;
  state.player.energy = MAX_ENERGY;
  rollIntents(state);
  drawCards(state, HAND_SIZE);
  pushLog(state, `Floor ${state.position.floor + 1}: ${enemies.map((e) => e.name).join(' and ')} bar the way.`);
}

function rollIntents(state) {
  for (const enemy of state.battle.enemies) {
    if (enemy.dead) { enemy.intent = null; continue; }
    const def = ENEMIES[enemy.id];
    enemy.intent = def.pattern[state.rng.int(def.pattern.length)];
  }
}

export function livingEnemies(state) {
  return state.battle.enemies.filter((e) => !e.dead);
}

function firstLiving(state) {
  return state.battle.enemies.find((e) => !e.dead) ?? null;
}

export function drawCards(state, n) {
  const b = state.battle;
  for (let i = 0; i < n; i++) {
    if (b.drawPile.length === 0) {
      if (b.discardPile.length === 0) break;
      b.drawPile = state.rng.shuffle(b.discardPile);
      b.discardPile = [];
      pushLog(state, 'The discard pile is shuffled back into the draw pile.');
    }
    b.hand.push(b.drawPile.pop());
  }
}

function effectiveAttack(state, base, attackerWeak, attackerStr) {
  let dmg = base + attackerStr;
  if (attackerWeak > 0) dmg = Math.floor(dmg * 0.75);
  return Math.max(0, dmg);
}

function dealDamageToEnemy(state, enemy, raw) {
  let left = raw;
  if (enemy.block > 0) {
    const absorbed = Math.min(enemy.block, left);
    enemy.block -= absorbed;
    left -= absorbed;
  }
  if (left > 0) {
    enemy.hp = Math.max(0, enemy.hp - left);
    state.stats.damageDealt += left;
  }
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true;
    pushLog(state, `${enemy.name} is extinguished.`);
  }
  return left;
}

function dealDamageToPlayer(state, raw) {
  const p = state.player;
  let left = raw;
  if (p.block > 0) {
    const absorbed = Math.min(p.block, left);
    p.block -= absorbed;
    left -= absorbed;
  }
  if (left > 0) {
    p.hp = Math.max(0, p.hp - left);
    state.stats.damageTaken += left;
  }
  return left;
}

function burnTick(state, unit, isPlayer) {
  if (unit.burn <= 0) return;
  const dmg = unit.burn;
  if (isPlayer) {
    state.player.hp = Math.max(0, state.player.hp - dmg);
    state.stats.damageTaken += dmg;
    pushLog(state, `Burn sears you for ${dmg}.`);
  } else {
    unit.hp = Math.max(0, unit.hp - dmg);
    state.stats.damageDealt += dmg;
    pushLog(state, `Burn sears ${unit.name} for ${dmg}.`);
    if (unit.hp <= 0 && !unit.dead) {
      unit.dead = true;
      pushLog(state, `${unit.name} is extinguished.`);
    }
  }
  unit.burn -= 1;
}

export function playCard(state, handIndex) {
  const b = state.battle;
  if (!b || b.over || state.screen !== 'battle') return false;
  const entry = b.hand[handIndex];
  if (!entry) return false;
  const def = cardDef(entry.id);
  const fx = cardFx(entry);
  if (def.cost > state.player.energy) {
    state.message = `Not enough Energy for ${def.name}.`;
    return false;
  }
  const target = b.enemies[b.target]?.dead ? firstLiving(state) : b.enemies[b.target];
  state.player.energy -= def.cost;
  b.hand.splice(handIndex, 1);
  b.discardPile.push(entry);
  b.armed = -1;
  state.stats.cardsPlayed += 1;

  const p = state.player;
  if (fx.dmg) {
    const raw = effectiveAttack(state, fx.dmg, p.weak, p.str);
    if (fx.all) {
      for (const e of livingEnemies(state)) dealDamageToEnemy(state, e, raw);
      pushLog(state, `${def.name} hits every enemy for ${raw}.`);
    } else if (target) {
      const dealt = dealDamageToEnemy(state, target, raw);
      pushLog(state, `${def.name} hits ${target.name} for ${dealt}.`);
    }
  }
  if (fx.block) {
    p.block += fx.block;
    pushLog(state, `${def.name}: you gain ${fx.block} Block.`);
  }
  if (fx.burn && target) {
    target.burn += fx.burn;
    pushLog(state, `${def.name}: ${target.name} takes ${fx.burn} Burn.`);
  }
  if (fx.weak && target) {
    target.weak += fx.weak;
    pushLog(state, `${def.name}: ${target.name} takes ${fx.weak} Weak.`);
  }
  if (fx.str) {
    p.str += fx.str;
    pushLog(state, `${def.name}: you gain ${fx.str} Strength.`);
  }
  if (fx.energy) p.energy += fx.energy;
  if (fx.draw) drawCards(state, fx.draw);
  if (fx.heal) {
    p.hp = Math.min(p.maxHp, p.hp + fx.heal);
    pushLog(state, `${def.name}: you recover ${fx.heal} HP.`);
  }
  state.message = '';
  checkBattleEnd(state);
  return true;
}

export function endTurn(state) {
  const b = state.battle;
  if (!b || b.over || state.screen !== 'battle') return;
  b.armed = -1;
  b.discardPile.push(...b.hand);
  b.hand = [];
  // Enemy phase: burn ticks, then each living enemy acts on its intent.
  for (const enemy of b.enemies) {
    if (enemy.dead) continue;
    enemy.block = 0;
    burnTick(state, enemy, false);
  }
  if (checkBattleEnd(state)) return;
  for (const enemy of b.enemies) {
    if (enemy.dead || !enemy.intent) continue;
    const intent = enemy.intent;
    if (intent.k === 'attack') {
      const raw = effectiveAttack(state, intent.v, enemy.weak, enemy.str);
      const dealt = dealDamageToPlayer(state, raw);
      pushLog(state, `${enemy.name} strikes you for ${dealt}.`);
    } else if (intent.k === 'block') {
      enemy.block += intent.v;
      pushLog(state, `${enemy.name} raises ${intent.v} Block.`);
    } else if (intent.k === 'buff') {
      enemy.str += intent.v;
      pushLog(state, `${enemy.name} grows stronger (+${intent.v} Strength).`);
    } else if (intent.k === 'hex') {
      if (intent.status === 'weak') {
        state.player.weak += intent.v;
        pushLog(state, `${enemy.name} hexes you: ${intent.v} Weak.`);
      } else if (intent.status === 'burn') {
        state.player.burn += intent.v;
        pushLog(state, `${enemy.name} hexes you: ${intent.v} Burn.`);
      }
    }
    if (state.player.hp <= 0) break;
  }
  if (state.player.hp <= 0) {
    defeat(state);
    return;
  }
  // Player turn: burn ticks, Block fades, Energy refills, draw, new intents.
  state.player.block = 0;
  burnTick(state, state.player, true);
  if (state.player.hp <= 0) {
    defeat(state);
    return;
  }
  if (state.player.weak > 0) state.player.weak -= 1;
  state.player.energy = MAX_ENERGY;
  b.turn += 1;
  state.stats.turns += 1;
  for (const enemy of b.enemies) {
    if (!enemy.dead && enemy.weak > 0) enemy.weak -= 1;
  }
  rollIntents(state);
  drawCards(state, HAND_SIZE);
}

// Returns 'won' | 'lost' | null.
export function checkBattleEnd(state) {
  const b = state.battle;
  if (!b || b.over) return null;
  if (livingEnemies(state).length === 0) {
    b.over = true;
    winBattle(state);
    return 'won';
  }
  if (state.player.hp <= 0) {
    b.over = true;
    defeat(state);
    return 'lost';
  }
  return null;
}

function winBattle(state) {
  state.stats.battlesWon += 1;
  const node = nodeAt(state, state.position.floor, state.position.index);
  if (node.type === 'boss') {
    state.screen = 'victory';
    state.battle = null;
    return;
  }
  state.reward = { choices: state.rng.shuffle([...REWARD_POOL]).slice(0, 3) };
  state.screen = 'reward';
}

export function defeat(state) {
  state.screen = 'defeat';
  state.battle = null;
}

export function pickReward(state, cardId) {
  if (!state.reward || !state.reward.choices.includes(cardId)) return false;
  state.deck.push({ id: cardId, upg: false });
  pushLog(state, `${CARDS[cardId].name} joins your deck.`);
  state.reward = null;
  state.screen = 'map';
  return true;
}

export function skipReward(state) {
  if (!state.reward) return false;
  state.reward = null;
  state.screen = 'map';
  return true;
}

// ---- Rest site ----

export function restHeal(state) {
  if (!state.rest || state.rest.healed) return false;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + REST_HEAL);
  state.rest.healed = true;
  state.rest = null;
  state.screen = 'map';
  return true;
}

export function restUpgrade(state) {
  if (!state.rest || state.rest.upgraded) return false;
  const candidates = state.deck.map((c, i) => ({ c, i })).filter(({ c }) => !c.upg);
  if (candidates.length === 0) return false;
  const pick = candidates[state.rng.int(candidates.length)];
  pick.c.upg = true;
  state.rest.upgraded = CARDS[pick.c.id].name;
  state.lastUpgrade = CARDS[pick.c.id].name;
  state.rest = null;
  state.screen = 'map';
  return true;
}

// ---- Event: Ember Spring ----

export function eventDrink(state) {
  if (!state.event || state.event.done) return false;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + SPRING_HEAL);
  state.event = { done: true, choice: `You drink from the spring and recover ${SPRING_HEAL} HP.` };
  state.screen = 'map';
  return true;
}

export function eventGather(state) {
  if (!state.event || state.event.done) return false;
  const cardId = state.rng.pick(REWARD_POOL);
  state.deck.push({ id: cardId, upg: false });
  state.event = { done: true, choice: `${CARDS[cardId].name} is kindled from the spring's embers and joins your deck.` };
  state.screen = 'map';
  return true;
}

// ---- Helpers ----

export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

export function restartRun(state) {
  const next = createRun(state.seed + 1);
  next.screen = 'map';
  return next;
}

export function intentText(state, enemy) {
  if (!enemy.intent) return '—';
  const intent = enemy.intent;
  if (intent.k === 'attack') {
    return `ATK ${effectiveAttack(state, intent.v, enemy.weak, enemy.str)}`;
  }
  if (intent.k === 'block') return `BLOCK ${intent.v}`;
  if (intent.k === 'buff') return `BUFF +${intent.v} STR`;
  if (intent.k === 'hex') return `HEX ${intent.status.toUpperCase()} ${intent.v}`;
  return '—';
}
