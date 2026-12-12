// DOM rendering for Emberfall Delve. One render(state) call rebuilds the visible
// screen from the run state; every clickable element carries a data-action the
// input layer reads, so mouse and keyboard drive the same handlers.

import { CARDS, NODE_GLYPH, NODE_LABEL } from './data.js';
import {
  MAX_HP, availableNodes, cardText, intentText, livingEnemies, nodeAt,
} from './game.js';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function statusChips(unit) {
  const chips = [];
  if (unit.block > 0) chips.push(`<span class="chip block">BLK ${unit.block}</span>`);
  if (unit.str > 0) chips.push(`<span class="chip str">STR +${unit.str}</span>`);
  if (unit.weak > 0) chips.push(`<span class="chip weak">WEAK ${unit.weak}</span>`);
  if (unit.burn > 0) chips.push(`<span class="chip burn">BURN ${unit.burn}</span>`);
  return chips.join('');
}

function cardHtml(entry, opts = {}) {
  const def = CARDS[entry.id];
  const idx = opts.index;
  const armed = opts.armed ? ' armed' : '';
  const keyHint = idx !== undefined && idx < 7 ? `<span class="key">${idx + 1}</span>` : '';
  const click = opts.clickable === false ? '' : ` data-action="play-card" data-index="${idx ?? ''}"`;
  return `<div class="card ${def.type}${entry.upg ? ' upg' : ''}${armed}"${click}>
    <div class="card-cost">${def.cost}</div>${keyHint}
    <div class="card-glyph">${def.glyph}</div>
    <div class="card-name">${esc(def.name)}${entry.upg ? ' +' : ''}</div>
    <div class="card-type">${def.type === 'attack' ? 'ATTACK' : 'SKILL'}</div>
    <div class="card-text">${esc(cardText(entry))}</div>
  </div>`;
}

function hpBar(unit) {
  const pct = Math.max(0, Math.round((unit.hp / unit.maxHp) * 100));
  return `<div class="hpbar"><div class="hpfill" style="width:${pct}%"></div>
    <span class="hptext">${unit.hp} / ${unit.maxHp}</span></div>`;
}

function topbar(state) {
  const p = state.player;
  const pct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
  const floor = state.position ? state.position.floor + 1 : 0;
  return `<header class="topbar">
    <div class="brand">🔥 EMBERFALL DELVE</div>
    <div class="topstat">Floor <b>${floor} / 9</b></div>
    <div class="topstat hp">HP <div class="hpbar small"><div class="hpfill" style="width:${pct}%"></div>
      <span class="hptext">${p.hp} / ${p.maxHp}</span></div></div>
    <div class="topstat">Deck <b>${state.deck.length}</b></div>
    <div class="topstat">Seed <b>${state.seed}</b></div>
    <button class="btn small" data-action="toggle-deck">Deck [D]</button>
    <button class="btn small" data-action="show-map">Map [M]</button>
  </header>`;
}

function renderTitle(state) {
  return `${topbar(state)}
  <main class="screen title">
    <div class="title-glyph">🏮</div>
    <h1>EMBERFALL<br>DELVE</h1>
    <p class="tagline">You are the <b>Lantern Warden</b>. Carry the last light down nine floors
    of ash and ember — and do not let it go out.</p>
    <button class="btn big" data-action="begin">BEGIN THE DELVE</button>
    <div class="howto">
      <div><b>70 HP · 3 Energy</b><br>Draw 5 cards a turn. Spend Energy to play them.</div>
      <div><b>Deckbuilder</b><br>Win battles to add 1 of 3 cards to your deck. Rest to heal or upgrade.</div>
      <div><b>Controls</b><br>Keys 1–7 play cards · Space ends turn · D deck · M map · R restart · Esc close</div>
    </div>
    <p class="fine">A deterministic run: the same seed always deals the same map and the same draws.
    Try <code>?seed=7</code> — or <code>?shot=battle</code>, <code>?shot=map</code>,
    <code>?shot=reward</code>, <code>?shot=victory</code> for staged views.</p>
  </main>`;
}

function renderMap(state) {
  const avail = availableNodes(state);
  const curFloor = state.position ? state.position.floor : -1;
  const W = 1160;
  const H = 560;
  const lines = [];
  const nodes = [];
  // Floors render bottom-up: floor 1 at the bottom, the boss at the top.
  for (let f = 0; f < state.map.floors.length; f++) {
    const y = H - 40 - (f * (H - 80)) / 8;
    for (const node of state.map.floors[f].nodes) {
      const x = 60 + node.x * (W - 120);
      if (f < state.map.floors.length - 1) {
        for (const j of node.links) {
          const next = state.map.floors[f + 1].nodes[j];
          const nx = 60 + next.x * (W - 120);
          const ny = H - 40 - ((f + 1) * (H - 80)) / 8;
          lines.push(`<line x1="${x}" y1="${y}" x2="${nx}" y2="${ny}" class="map-link"/>`);
        }
      }
      const isAvail = f === curFloor + 1 && avail.includes(node.index);
      const isHere = state.position && state.position.floor === f && state.position.index === node.index;
      const cls = `map-node ${node.type}${isAvail ? ' avail' : ''}${isHere ? ' here' : ''}${node.cleared ? ' cleared' : ''}`;
      const action = isAvail ? ` data-action="enter-node" data-floor="${f}" data-index="${node.index}"` : '';
      nodes.push(`<button class="${cls}" style="left:${x - 28}px;top:${y - 28}px"${action} title="Floor ${f + 1} — ${NODE_LABEL[node.type]}">
        <span class="node-glyph">${NODE_GLYPH[node.type]}</span>
        <span class="node-floor">F${f + 1}</span></button>`);
    }
  }
  const legend = Object.keys(NODE_LABEL).map((t) =>
    `<span class="legend-item"><span class="node-glyph small">${NODE_GLYPH[t]}</span> ${NODE_LABEL[t]}</span>`).join('');
  return `${topbar(state)}
  <main class="screen map-screen">
    <h2>THE DELVE — CHOOSE YOUR PATH</h2>
    <p class="sub">Click a glowing room to enter it. The road branches; the boss waits on floor 9.</p>
    <div class="map-wrap" style="width:${W}px;height:${H}px">
      <svg class="map-svg" width="${W}" height="${H}">${lines.join('')}</svg>
      ${nodes.join('')}
    </div>
    <div class="legend">${legend}</div>
    ${state.event?.done ? `<p class="notice">${esc(state.event.choice)}</p>` : ''}
    ${state.lastUpgrade ? `<p class="notice">The smith tempers ${esc(state.lastUpgrade)} — it is upgraded.</p>` : ''}
  </main>`;
}

function renderBattle(state) {
  const b = state.battle;
  const p = state.player;
  const energyOrbs = Array.from({ length: 3 }, (_, i) =>
    `<span class="orb${i < p.energy ? ' lit' : ''}">●</span>`).join('');
  const enemies = b.enemies.map((e, i) => {
    const target = b.target === i && !e.dead ? ' target' : '';
    const dead = e.dead ? ' dead' : '';
    return `<div class="enemy${target}${dead}" data-action="select-enemy" data-index="${i}">
      <div class="enemy-glyph">${e.glyph}</div>
      <div class="enemy-name">${esc(e.name)}${e.id === 'gilded-golem' ? ' · ELITE' : ''}${e.id === 'ember-matriarch' ? ' · BOSS' : ''}</div>
      ${hpBar(e)}
      <div class="enemy-intent">${e.dead ? 'DEFEATED' : `INTENT: ${intentText(state, e)}`}</div>
      <div class="enemy-status">${statusChips(e)}</div>
    </div>`;
  }).join('');
  const hand = b.hand.map((entry, i) =>
    cardHtml(entry, { index: i, armed: b.armed === i })).join('');
  const logLines = state.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('');
  return `${topbar(state)}
  <main class="screen battle">
    <div class="enemies">${enemies}</div>
    <div class="player-row">
      <div class="player-card">
        <div class="player-glyph">🏮</div>
        <div><b>Lantern Warden</b><br>${hpBar(p)}</div>
        <div class="player-status">${statusChips(p)}</div>
      </div>
      <div class="energy">ENERGY<br><span class="orbs">${energyOrbs}</span><br><b>${p.energy} / 3</b></div>
      <div class="piles">
        <div class="pile">DRAW<br><b>${b.drawPile.length}</b></div>
        <div class="pile">DISCARD<br><b>${b.discardPile.length}</b></div>
      </div>
      <button class="btn big end" data-action="end-turn">END TURN [Space]</button>
    </div>
    <div class="hand">${hand || '<p class="sub">No cards in hand.</p>'}</div>
    ${state.message ? `<p class="notice warn">${esc(state.message)}</p>` : ''}
    <div class="log">${logLines}</div>
  </main>`;
}

function renderReward(state) {
  const choices = state.reward.choices.map((id) =>
    `<div class="reward-card" data-action="pick-reward" data-card="${id}">${cardHtml({ id, upg: false }, { clickable: false })}</div>`).join('');
  return `${topbar(state)}
  <main class="screen reward">
    <h2>SPOILS OF THE DELVE</h2>
    <p class="sub">Choose one card to add to your deck.</p>
    <div class="reward-row">${choices}</div>
    <button class="btn" data-action="skip-reward">Skip — keep the deck as it is</button>
  </main>`;
}

function renderRest(state) {
  const upgradable = state.deck.some((c) => !c.upg);
  return `${topbar(state)}
  <main class="screen rest">
    <h2>CAMPFIRE — REST SITE</h2>
    <p class="sub">The fire is warm and the night is quiet. Choose one.</p>
    <div class="rest-row">
      <button class="rest-option" data-action="rest-heal">
        <span class="rest-glyph">✚</span><b>Rest</b>
        <span>Heal ${21} HP (${state.player.hp} → ${Math.min(state.player.maxHp, state.player.hp + 21)})</span>
      </button>
      <button class="rest-option" data-action="rest-upgrade" ${upgradable ? '' : 'disabled'}>
        <span class="rest-glyph">⚒</span><b>Smith</b>
        <span>${upgradable ? 'Upgrade a random card in your deck' : 'Every card is already upgraded'}</span>
      </button>
    </div>
  </main>`;
}

function renderEvent(state) {
  return `${topbar(state)}
  <main class="screen event">
    <h2>EMBER SPRING</h2>
    <p class="story">Deep in the ash you find a spring that glows like banked coals.
    Its water steams; its embers drift upward and never go out. The spring offers
    a choice to any warden who finds it.</p>
    <div class="rest-row">
      <button class="rest-option" data-action="event-drink">
        <span class="rest-glyph">✚</span><b>Drink from the spring</b>
        <span>Heal ${12} HP</span>
      </button>
      <button class="rest-option" data-action="event-gather">
        <span class="rest-glyph">✦</span><b>Gather the embers</b>
        <span>Add a random card to your deck</span>
      </button>
    </div>
  </main>`;
}

function summaryTable(state, won) {
  const s = state.stats;
  return `<table class="summary">
    <tr><td>Result</td><td><b>${won ? 'Victory — the Ember Matriarch falls' : 'Defeat'}</b></td></tr>
    <tr><td>Seed</td><td>${state.seed}</td></tr>
    <tr><td>Floors cleared</td><td>${s.floorsCleared} / 9</td></tr>
    <tr><td>Battles won</td><td>${s.battlesWon}</td></tr>
    <tr><td>Turns fought</td><td>${s.turns}</td></tr>
    <tr><td>Cards played</td><td>${s.cardsPlayed}</td></tr>
    <tr><td>Damage dealt</td><td>${s.damageDealt}</td></tr>
    <tr><td>Damage taken</td><td>${s.damageTaken}</td></tr>
    <tr><td>HP remaining</td><td>${state.player.hp} / ${state.player.maxHp}</td></tr>
    <tr><td>Deck size</td><td>${state.deck.length} cards</td></tr>
  </table>`;
}

function renderEnd(state) {
  const won = state.screen === 'victory';
  return `${topbar(state)}
  <main class="screen end">
    <h1>${won ? 'THE EMBERFALL IS YOURS' : 'THE LANTERN GOES DARK'}</h1>
    <p class="tagline">${won
      ? 'The Matriarch is ash, the delve is done, and your lantern still burns.'
      : 'The delve claims another warden. The lantern passes to the next hand.'}</p>
    ${summaryTable(state, won)}
    <button class="btn big" data-action="restart">DELVE AGAIN [R]</button>
    <p class="fine">A new seed, a new map, the same nine floors.</p>
  </main>`;
}

function deckOverlay(state) {
  if (!state.deckOpen) return '';
  const grouped = new Map();
  for (const c of state.deck) {
    const key = `${c.id}|${c.upg ? '1' : '0'}`;
    grouped.set(key, { entry: c, n: (grouped.get(key)?.n ?? 0) + 1 });
  }
  const cards = [...grouped.values()].map(({ entry, n }) =>
    `<div class="deck-entry">${cardHtml(entry, { clickable: false })}<div class="deck-count">× ${n}</div></div>`).join('');
  return `<div class="overlay" data-action="toggle-deck">
    <div class="overlay-panel" data-stop="1">
      <h2>YOUR DECK — ${state.deck.length} CARDS</h2>
      <div class="deck-grid">${cards}</div>
      <button class="btn" data-action="toggle-deck">CLOSE [Esc / D]</button>
    </div>
  </div>`;
}

function mapPeekOverlay(state) {
  if (!state.mapPeek) return '';
  return `<div class="overlay" data-action="close-peek">
    <div class="overlay-panel wide" data-stop="1">
      ${renderMap(state).replace(topbar(state), '')}
      <button class="btn" data-action="close-peek">CLOSE [Esc / M]</button>
    </div>
  </div>`;
}

export function render(state) {
  const app = document.getElementById('app');
  let html = '';
  if (state.screen === 'title') html = renderTitle(state);
  else if (state.screen === 'map') html = renderMap(state);
  else if (state.screen === 'battle') html = renderBattle(state);
  else if (state.screen === 'reward') html = renderReward(state);
  else if (state.screen === 'rest') html = renderRest(state);
  else if (state.screen === 'event') html = renderEvent(state);
  else html = renderEnd(state);
  app.innerHTML = html;
  const overlay = document.getElementById('overlay');
  overlay.innerHTML = deckOverlay(state) + mapPeekOverlay(state);
  // Keep the live state readable for the play-test driver.
  window.__game = {
    screen: state.screen,
    hp: state.player.hp,
    maxHp: state.player.maxHp,
    energy: state.player.energy,
    deckSize: state.deck.length,
    handSize: state.battle ? state.battle.hand.length : 0,
    enemies: state.battle ? state.battle.enemies.map((e) => ({ name: e.name, hp: e.hp, dead: e.dead, intent: e.intent })) : [],
    floor: state.position ? state.position.floor + 1 : 0,
    seed: state.seed,
    stats: state.stats,
  };
}

// Exported for the screenshot staging module.
export { cardHtml, topbar };
