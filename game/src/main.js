// Bootstrap and input for Emberfall Delve.
// Reads ?seed= and ?shot=, owns every click and key, and re-renders after each action.

import {
  createRun, endTurn, enterNode, eventDrink, eventGather, pickReward,
  playCard, restHeal, restUpgrade, restartRun, skipReward,
} from './game.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot') || '';

let state = applyShot(seed, shot) || createRun(seed);
if (!shot) state.screen = 'title';

render(state);

function rerender() {
  render(state);
}

function closeOverlays() {
  if (state.deckOpen) { state.deckOpen = false; rerender(); return true; }
  if (state.mapPeek) { state.mapPeek = false; rerender(); return true; }
  return false;
}

function handleAction(action, el) {
  const idx = Number(el.dataset.index ?? '-1');
  switch (action) {
    case 'begin':
      state.screen = 'map';
      break;
    case 'enter-node':
      // Only from the map screen: the map peek overlay reuses these buttons.
      if (state.screen === 'map') enterNode(state, Number(el.dataset.floor), idx);
      break;
    case 'select-enemy': {
      const b = state.battle;
      if (!b || b.over) break;
      if (b.enemies[idx]?.dead) break;
      // Clicking an enemy picks the target; clicking a card plays at it.
      b.target = idx;
      break;
    }
    case 'play-card': {
      const b = state.battle;
      if (!b || b.over) break;
      if (!b.hand[idx]) break;
      playCard(state, idx);
      break;
    }
    case 'end-turn':
      endTurn(state);
      break;
    case 'pick-reward':
      pickReward(state, el.dataset.card);
      break;
    case 'skip-reward':
      skipReward(state);
      break;
    case 'rest-heal':
      restHeal(state);
      break;
    case 'rest-upgrade':
      restUpgrade(state);
      break;
    case 'event-drink':
      eventDrink(state);
      break;
    case 'event-gather':
      eventGather(state);
      break;
    case 'restart':
      state = restartRun(state);
      break;
    case 'toggle-deck':
      state.deckOpen = !state.deckOpen;
      break;
    case 'show-map':
      if (state.screen === 'map') break;
      state.mapPeek = !state.mapPeek;
      break;
    case 'close-peek':
      state.mapPeek = false;
      break;
    default:
      break;
  }
  rerender();
}

document.addEventListener('click', (event) => {
  const stop = event.target.closest('[data-stop]');
  if (stop) return;
  const el = event.target.closest('[data-action]');
  if (!el) return;
  // Clicking the overlay backdrop closes it; the panel itself stops propagation.
  if (el.classList.contains('overlay')) { closeOverlays(); return; }
  if (el.disabled) return;
  handleAction(el.dataset.action, el);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { closeOverlays(); return; }
  if (event.key === 'd' || event.key === 'D') { state.deckOpen = !state.deckOpen; rerender(); return; }
  if (event.key === 'm' || event.key === 'M') {
    if (state.screen !== 'map') { state.mapPeek = !state.mapPeek; rerender(); }
    return;
  }
  if (event.key === 'r' || event.key === 'R') {
    if (state.screen === 'victory' || state.screen === 'defeat') { state = restartRun(state); rerender(); }
    return;
  }
  if (state.screen !== 'battle' || !state.battle || state.battle.over) return;
  if (event.key === ' ') { event.preventDefault(); endTurn(state); rerender(); return; }
  const n = Number(event.key);
  if (n >= 1 && n <= 7) {
    const idx = n - 1;
    if (state.battle.hand[idx]) {
      const fake = { dataset: { action: 'play-card', index: String(idx) } };
      handleAction('play-card', fake);
    }
  }
});
