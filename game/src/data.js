// Static data for Emberfall Delve: the 16 cards, the 5 enemies and the 9-floor map plan.
// No behaviour lives here; game.js owns the rules, render.js owns the look.

// ---- Cards ----
// fx: dmg (to target, or to all when all:true), block, burn, weak, str, energy, draw, heal.
// upgFx replaces fx when the card is upgraded.
export const CARDS = {
  'lantern-strike': { name: 'Lantern Strike', cost: 1, type: 'attack', glyph: '✦',
    text: 'Deal 6 damage.', upgText: 'Deal 9 damage.',
    fx: { dmg: 6 }, upgFx: { dmg: 9 } },
  'ember-block': { name: 'Ember Block', cost: 1, type: 'skill', glyph: '❖',
    text: 'Gain 5 Block.', upgText: 'Gain 8 Block.',
    fx: { block: 5 }, upgFx: { block: 8 } },
  spark: { name: 'Spark', cost: 0, type: 'attack', glyph: '✦',
    text: 'Deal 3 damage.', upgText: 'Deal 5 damage.',
    fx: { dmg: 3 }, upgFx: { dmg: 5 } },
  kindling: { name: 'Kindling', cost: 1, type: 'skill', glyph: '❖',
    text: 'Gain 2 Energy. Draw 1 card.', upgText: 'Gain 2 Energy. Draw 2 cards.',
    fx: { energy: 2, draw: 1 }, upgFx: { energy: 2, draw: 2 } },
  'cinder-slash': { name: 'Cinder Slash', cost: 1, type: 'attack', glyph: '✦',
    text: 'Deal 8 damage.', upgText: 'Deal 11 damage.',
    fx: { dmg: 8 }, upgFx: { dmg: 11 } },
  'flame-wall': { name: 'Flame Wall', cost: 2, type: 'skill', glyph: '❖',
    text: 'Gain 12 Block.', upgText: 'Gain 16 Block.',
    fx: { block: 12 }, upgFx: { block: 16 } },
  ignite: { name: 'Ignite', cost: 1, type: 'skill', glyph: '❖',
    text: 'Apply 4 Burn.', upgText: 'Apply 6 Burn.',
    fx: { burn: 4 }, upgFx: { burn: 6 } },
  sear: { name: 'Sear', cost: 1, type: 'attack', glyph: '✦',
    text: 'Deal 4 damage. Apply 2 Burn.', upgText: 'Deal 6 damage. Apply 3 Burn.',
    fx: { dmg: 4, burn: 2 }, upgFx: { dmg: 6, burn: 3 } },
  'lantern-flare': { name: 'Lantern Flare', cost: 2, type: 'attack', glyph: '✦',
    text: 'Deal 12 damage.', upgText: 'Deal 16 damage.',
    fx: { dmg: 12 }, upgFx: { dmg: 16 } },
  'ember-shield': { name: 'Ember Shield', cost: 1, type: 'skill', glyph: '❖',
    text: 'Gain 7 Block. Draw 1 card.', upgText: 'Gain 10 Block. Draw 1 card.',
    fx: { block: 7, draw: 1 }, upgFx: { block: 10, draw: 1 } },
  stoke: { name: 'Stoke', cost: 0, type: 'skill', glyph: '❖',
    text: 'Gain 1 Strength.', upgText: 'Gain 2 Strength.',
    fx: { str: 1 }, upgFx: { str: 2 } },
  douse: { name: 'Douse', cost: 1, type: 'skill', glyph: '❖',
    text: 'Apply 3 Weak.', upgText: 'Apply 4 Weak.',
    fx: { weak: 3 }, upgFx: { weak: 4 } },
  wildfire: { name: 'Wildfire', cost: 2, type: 'attack', glyph: '✦',
    text: 'Deal 5 damage to ALL enemies.', upgText: 'Deal 8 damage to ALL enemies.',
    fx: { dmg: 5, all: true }, upgFx: { dmg: 8, all: true } },
  rekindle: { name: 'Rekindle', cost: 1, type: 'skill', glyph: '❖',
    text: 'Heal 6 HP.', upgText: 'Heal 9 HP.',
    fx: { heal: 6 }, upgFx: { heal: 9 } },
  'ashen-guard': { name: 'Ashen Guard', cost: 1, type: 'skill', glyph: '❖',
    text: 'Gain 6 Block. Apply 2 Burn.', upgText: 'Gain 9 Block. Apply 3 Burn.',
    fx: { block: 6, burn: 2 }, upgFx: { block: 9, burn: 3 } },
  'swift-spark': { name: 'Swift Spark', cost: 0, type: 'attack', glyph: '✦',
    text: 'Deal 2 damage. Draw 1 card.', upgText: 'Deal 4 damage. Draw 1 card.',
    fx: { dmg: 2, draw: 1 }, upgFx: { dmg: 4, draw: 1 } },
};

// The 10-card starter deck: 4 Lantern Strike, 4 Ember Block, 1 Spark, 1 Kindling.
export const STARTER_DECK = [
  'lantern-strike', 'lantern-strike', 'lantern-strike', 'lantern-strike',
  'ember-block', 'ember-block', 'ember-block', 'ember-block',
  'spark', 'kindling',
];

// The 12-card reward pool offered after battles.
export const REWARD_POOL = [
  'cinder-slash', 'flame-wall', 'ignite', 'sear', 'lantern-flare', 'ember-shield',
  'stoke', 'douse', 'wildfire', 'rekindle', 'ashen-guard', 'swift-spark',
];

// ---- Enemies ----
// pattern: the intent the enemy shows and performs, cycled with a seeded roll each turn.
// attack v: damage before Strength / Weak. block v: Block gained. buff v: Strength gained.
// hex: applies v stacks of the named status to the player.
export const ENEMIES = {
  'cinder-mite': { name: 'Cinder Mite', glyph: '❋', hp: 18,
    pattern: [
      { k: 'attack', v: 5 }, { k: 'block', v: 6 }, { k: 'attack', v: 7 },
    ] },
  'hollow-hound': { name: 'Hollow Hound', glyph: '◉', hp: 26,
    pattern: [
      { k: 'attack', v: 7 }, { k: 'attack', v: 9 }, { k: 'hex', status: 'weak', v: 2 },
    ] },
  'ash-cultist': { name: 'Ash Cultist', glyph: '☾', hp: 30,
    pattern: [
      { k: 'attack', v: 6 }, { k: 'buff', v: 2 }, { k: 'hex', status: 'weak', v: 2 },
    ] },
  'gilded-golem': { name: 'Gilded Golem', glyph: '⬢', hp: 55, elite: true,
    pattern: [
      { k: 'attack', v: 10 }, { k: 'block', v: 12 }, { k: 'buff', v: 3 },
    ] },
  'ember-matriarch': { name: 'Ember Matriarch', glyph: '♛', hp: 80, boss: true,
    pattern: [
      { k: 'attack', v: 12 }, { k: 'attack', v: 8 }, { k: 'buff', v: 2 }, { k: 'hex', status: 'burn', v: 3 },
    ] },
};

// ---- Map ----
// One row per floor, bottom (floor 1) to top (floor 9). Types are shuffled per run
// except the boss floor, which is always a single boss node.
export const FLOOR_PLAN = [
  ['battle', 'battle'],
  ['battle', 'battle', 'event'],
  ['battle', 'battle'],
  ['battle', 'elite', 'battle'],
  ['rest', 'rest'],
  ['battle', 'event', 'battle'],
  ['battle', 'elite', 'battle'],
  ['rest', 'rest'],
  ['boss'],
];

export const NODE_LABEL = {
  battle: 'Battle',
  elite: 'Elite',
  event: 'Event',
  rest: 'Rest',
  boss: 'Boss',
};

export const NODE_GLYPH = {
  battle: '⚔',
  elite: '★',
  event: '?',
  rest: '✚',
  boss: '♛',
};
