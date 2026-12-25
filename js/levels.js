'use strict';
const WORLDS = [
  { name: 'Ice Village', kind: 'express' },
  { name: 'Aurora Bay', kind: 'fragile' },
  { name: 'Snowy Forest', kind: 'frozen' },
  { name: 'Crystal Cave', kind: 'golden' },
  { name: 'Volcano Hot Spring', kind: 'stinky' },
  { name: 'Moon Post Office', kind: 'mystery' }
];
const KINDS = {
  express: { name: 'EXPRESS', tip: 'Be quick: x2 score!' },
  fragile: { name: 'FRAGILE', tip: 'Tap twice, then deliver' },
  frozen: { name: 'FROZEN', tip: 'Tap once to thaw' },
  golden: { name: 'GOLDEN', tip: 'Rare: x5 score + coins!' },
  stinky: { name: 'STINKY FISH', tip: 'Drag it to the bin!' },
  mystery: { name: 'MYSTERY', tip: 'Deliver for a surprise!' }
};
const LEVELS = 60, TIME_LIMIT = 90;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function mulberry32(a) {
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// From world 3 on, some boxes share a colour or a symbol so both must be read.
function makeDests(count, twins, rng) {
  const p = [0, 1, 2, 3, 4, 5];
  for (let i = 5; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const base = count - twins, out = [];
  for (let k = 0; k < count; k++) {
    if (k < base) out.push({ c: p[k], s: p[k] });
    else out.push((k - base) % 2 ? { c: p[k], s: p[k - base] } : { c: p[k - base], s: p[k] });
  }
  return out;
}

function buildLevel(d, world, goal, count, twins, rng) {
  const gap = lerp(2.6, 1.3, Math.pow(d, .75)), travel = lerp(13, 7.5, d);
  const n = { deliver: lerp(10, 42, d), combo: lerp(6, 22, d), rush: lerp(8, 32, d), perfect: lerp(8, 28, d) }[goal];
  const target = Math.round(n);
  return {
    world, goal, target, gap, travel, dests: makeDests(count, twins, rng), specials: {}, intro: null,
    limit: goal === 'rush' ? Math.min(TIME_LIMIT, Math.ceil(target * gap * 1.25 + travel * .6)) : TIME_LIMIT
  };
}

const GOALS = ['deliver', 'deliver', 'deliver', 'combo', 'rush', 'deliver', 'perfect', 'combo', 'rush', 'deliver'];
function makeLevel(n) {
  const w = Math.floor((n - 1) / 10), i = (n - 1) % 10, rng = mulberry32(n * 7919);
  const d = Math.max(0, (n - 1) / 59 - (i < 2 ? .06 : 0));      // each world opens a little easier
  const count = w === 0 ? [2, 3, 3, 3, 4, 4, 4, 4, 4, 4][i] : Math.min(6, 4 + Math.floor(((w - 1) * 10 + i) / 15));
  const lv = buildLevel(d, w, GOALS[i], count, [0, 0, 1, 2, 2, 3][w], rng);
  lv.n = n;
  if (n === 1) { lv.target = 6; lv.dests = [{ c: 0, s: 0 }, { c: 1, s: 1 }]; }
  for (let k = 0; k <= w; k++) lv.specials[WORLDS[k].kind] = k === w ? .2 : k === 3 ? .04 : .05;
  if (w === 0 && i < 2) lv.specials = {};
  if (i === (w === 0 ? 2 : 0)) lv.intro = WORLDS[w].kind;
  return lv;
}

function makeDaily(day) {
  const rng = mulberry32(day * 104729);
  const goal = ['deliver', 'combo', 'rush', 'perfect'][Math.floor(rng() * 4)];
  const lv = buildLevel(.3 + rng() * .25, Math.floor(rng() * 6), goal, 5, 1, rng);
  for (const k in KINDS) lv.specials[k] = .06;
  lv.n = 0; lv.daily = day;
  return lv;
}
