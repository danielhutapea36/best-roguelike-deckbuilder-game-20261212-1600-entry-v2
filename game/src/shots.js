// Deterministic staged views for the four screenshots, driven by ?shot=.
// Each shot builds a real game state from the seed and renders it through the
// same screens a player sees — no mock HTML, no special-case renderer.

import { CARDS } from './data.js';
import {
  createRun, drawCards, startBattle,
} from './game.js';

// Build the fixed battle shot: floor 1, Cinder Mite + Hollow Hound, both showing
// an attack intent, a 5-card hand, 3/3 Energy, draw and discard piles visible.
function stageBattle(seed) {
  const state = createRun(seed);
  state.screen = 'map';
  state.position = { floor: 0, index: 0 };
  state.map.floors[0].nodes[0].cleared = true;
  state.stats.floorsCleared = 1;
  startBattle(state, ['cinder-mite', 'hollow-hound']);
  // Force the exact hand the screenshot shows, then fix the intents to attacks.
  const b = state.battle;
  b.discardPile = [];
  b.drawPile = state.rng.shuffle(state.deck.map((c) => ({ ...c })));
  b.hand = [
    { id: 'lantern-strike', upg: false },
    { id: 'lantern-strike', upg: false },
    { id: 'ember-block', upg: false },
    { id: 'spark', upg: false },
    { id: 'kindling', upg: false },
  ];
  // The draw pile holds the rest of the deck: the 10 starter cards minus the
  // exact 5 copies dealt into the hand.
  const remaining = state.rng.shuffle(state.deck.map((c) => ({ ...c })));
  for (const h of b.hand) {
    const at = remaining.findIndex((c) => c.id === h.id);
    if (at >= 0) remaining.splice(at, 1);
  }
  b.drawPile = remaining;
  b.enemies[0].intent = { k: 'attack', v: 5 };
  b.enemies[1].intent = { k: 'attack', v: 7 };
  b.target = 0;
  state.player.energy = 3;
  state.log = [
    'Floor 1: Cinder Mite and Hollow Hound bar the way.',
    'Your lantern flares. The delve begins.',
  ];
  return state;
}

// The map shot: the branching 9-floor map at the start of a run, legend included.
function stageMap(seed) {
  const state = createRun(seed);
  state.screen = 'map';
  return state;
}

// The reward shot: three cards to choose from after a won battle.
function stageReward(seed) {
  const state = createRun(seed);
  state.position = { floor: 0, index: 0 };
  state.stats.floorsCleared = 1;
  state.stats.battlesWon = 1;
  state.stats.cardsPlayed = 9;
  state.stats.damageDealt = 34;
  state.reward = { choices: ['cinder-slash', 'ignite', 'ember-shield'] };
  state.screen = 'reward';
  return state;
}

// The victory shot: the run summary after the boss falls.
function stageVictory(seed) {
  const state = createRun(seed);
  state.position = { floor: 8, index: 0 };
  state.stats = {
    battlesWon: 8, cardsPlayed: 87, damageDealt: 612, damageTaken: 96,
    turns: 41, floorsCleared: 9,
  };
  state.player.hp = 38;
  // A 14-card deck: the starter ten plus four rewards, one upgraded.
  state.deck = [
    ...state.deck,
    { id: 'cinder-slash', upg: false },
    { id: 'ignite', upg: true },
    { id: 'ember-shield', upg: false },
    { id: 'stoke', upg: false },
  ];
  state.screen = 'victory';
  return state;
}

export function applyShot(seed, shot) {
  if (shot === 'battle') return stageBattle(seed);
  if (shot === 'map') return stageMap(seed);
  if (shot === 'reward') return stageReward(seed);
  if (shot === 'victory') return stageVictory(seed);
  return null;
}

// Keep the card catalogue reachable for the staging checks.
export { CARDS, drawCards };
