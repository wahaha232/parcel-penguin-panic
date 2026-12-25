'use strict';
// node test/run.js  - rules, 60-level bot, save tests. No dependencies.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const store = {};
const box = {
  Math: Object.create(Math), console,
  localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); } }
};
vm.createContext(box);
const src = ['levels', 'engine', 'save'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
vm.runInContext(src + '\nthis.G={Engine,Save,makeLevel,makeDaily,WORLDS,KINDS,BIN,LEVELS,mulberry32};', box);
const { Engine, Save, makeLevel, makeDaily, WORLDS, BIN, LEVELS, mulberry32 } = box.G;
const NOUP = { slow: 0, heart: 0, magnet: 0, helper: 0 };

// Bot with human limits: one action at a time, `delay` s per drag, .3 s per tap, `err` wrong-drop chance.
function play(lv, seed, delay, err, up = NOUP) {
  const g = new Engine(lv, up, seed), r = mulberry32(seed + 1);
  let busy = 0, job = null;
  for (let i = 0; i < 60 * 200 && g.status === 'play'; i++) {
    g.update(1 / 60);
    if ((busy -= 1 / 60) > 0 || g.status !== 'play') continue;
    if (job && g.parcels.includes(job)) {
      if (job.taps) { g.tap(job); busy = .3; continue; }
      const wrong = r() < err;
      g.deliver(job, wrong ? (job.dest === BIN ? 0 : (job.dest + 1) % lv.dests.length) : job.dest);
      job = null; continue;
    }
    job = g.parcels.filter(p => p.t > .04).sort((a, b) => b.t - a.t)[0] || null;
    if (job) busy = delay;
  }
  return g;
}

// 1. Level data
const goals = new Set();
for (let n = 1; n <= LEVELS; n++) {
  const lv = makeLevel(n), keys = lv.dests.map(d => d.c + ':' + d.s);
  goals.add(lv.goal);
  assert.equal(new Set(keys).size, keys.length, `L${n} duplicate boxes`);
  assert(lv.limit <= 90 && lv.target * lv.gap < lv.limit, `L${n} impossible`);
  if (lv.intro) assert.equal(lv.intro, WORLDS[lv.world].kind);
}
assert.equal(goals.size, 4);
assert.deepEqual(JSON.stringify(makeDaily(20000)), JSON.stringify(makeDaily(20000)));
assert.notEqual(JSON.stringify(makeDaily(20000)), JSON.stringify(makeDaily(20001)));

// 2. Every level: 3-star with clean play, winnable by an average player without upgrades
const RUNS = 40; let table = [], coins = 0;
for (let n = 1; n <= LEVELS; n++) {
  const lv = makeLevel(n); let clean = 0, avg = 0, secs = 0;
  for (let s = 0; s < RUNS; s++) {
    if (play(lv, s * 31 + n, .55, 0).stars === 3) clean++;
    const g = play(lv, s * 17 + n, .85, .025); if (g.status === 'won') avg++; secs += g.time;
  }
  table.push({ n, goal: lv.goal + ' ' + lv.target, limit: lv.limit, clean3: clean / RUNS * 100 + '%', avgWin: Math.round(avg / RUNS * 100) + '%', sec: Math.round(secs / RUNS) });
  assert.equal(clean, RUNS, `L${n} not always 3-star with clean play (${clean}/${RUNS})`);
  assert(avg / RUNS >= .25, `L${n} too hard for an average player: ${avg}/${RUNS}`);
}
if (process.argv[2] === '-v') console.table(table);

// 3. Rules
const idle = new Engine(makeLevel(2), NOUP, 5);
for (let i = 0; i < 9000; i++) idle.update(1 / 60);
assert.equal(idle.status, 'lost'); idle.revive(); assert.equal(idle.status, 'play'); assert.equal(idle.hearts, 1);
idle.status = 'lost'; idle.revive(); assert.equal(idle.status, 'lost', 'only one revive');
const tut = new Engine(makeLevel(1), NOUP, 5);
for (let i = 0; i < 60 * 120; i++) tut.update(1 / 60);
assert.equal(tut.status, 'play'); assert.equal(tut.mistakes, 0, 'tutorial waits for the player');
function force(kind) {
  const g = new Engine(makeLevel(60), NOUP, 9); g.lv = Object.assign({}, g.lv, { specials: { [kind]: 1 }, goal: 'deliver' });
  g.hearts = 3; g.spawn(); return [g, g.parcels[0]];
}
let [g, p] = force('fragile');
assert.equal(g.deliver(p, p.dest), 'back'); g.tap(p); assert.equal(g.deliver(p, p.dest), 'back'); g.tap(p); assert.equal(g.deliver(p, p.dest), 'ok');
[g, p] = force('frozen'); assert.equal(g.deliver(p, p.dest), 'back'); g.tap(p); assert.equal(g.deliver(p, p.dest), 'ok');
[g, p] = force('stinky'); assert.equal(g.deliver(p, 0), 'wrong'); assert.equal(g.hearts, 2);
[g, p] = force('stinky'); assert.equal(g.deliver(p, BIN), 'ok');
[g, p] = force('express'); g.deliver(p, p.dest); assert.equal(g.score, 20);
[g, p] = force('express'); p.express = 0; g.deliver(p, p.dest); assert.equal(g.score, 10);
[g, p] = force('golden'); g.deliver(p, p.dest); assert.equal(g.score, 50);
[g, p] = force('mystery'); g.deliver(p, p.dest); assert(g.events.some(e => e.e === 'surprise'));
const h = new Engine(makeLevel(2), Object.assign({}, NOUP, { helper: 5 }), 3);
for (let i = 0; i < 60 * 12; i++) h.update(1 / 60);
assert(h.delivered >= 1, 'helper delivers');

// 4. Save
const KEY = 'parcel-penguin-panic';
Save.load(); assert(Save.isNew);
Object.assign(Save.data, { coins: 123, gems: 7, mute: true }); Save.data.stars[0] = 3; Save.data.up.slow = 2; Save.write();
Save.load(); assert(!Save.isNew); assert.equal(Save.data.coins, 123); assert.equal(Save.data.stars[0], 3); assert.equal(Save.data.up.slow, 2); assert(Save.data.mute);
store[KEY] = '{"v":1,"stars":[3,'; Save.load(); assert.equal(Save.data.coins, 123, 'truncated save restores from backup');
store[KEY] = JSON.stringify({ v: 99, stars: [3, 'x', 9, -1], coins: 'NaN', gems: 5, up: null, outfit: 99, owned: 'no' }); Save.load();
assert.equal(Save.data.stars.slice(0, 4).join(), '3,0,3,0'); assert.equal(Save.data.gems, 5); assert.equal(Save.data.coins, 0); assert.equal(Save.data.outfit, 0);
store[KEY] = 'garbage'; store[KEY + '-backup'] = '[]'; Save.load(); assert(Save.isNew); assert.equal(Save.data.stars.length, 60);
Save.data.last = Date.now() - 100 * 36e5; Save.data.offline = 0; Save.write(); Save.load(); assert.equal(Save.data.offline, 8, 'capped at 8 h');
Save.data.last = Date.now() + 9e8; Save.data.offline = 0; Save.write(); Save.load(); assert.equal(Save.data.offline, 0, 'clock set back');
const set = box.localStorage.setItem; box.localStorage.setItem = () => { throw new Error('quota'); }; Save.write(); box.localStorage.setItem = set;
console.log('ALL PASS: 60 levels, special parcels, revive, helper, daily seed, save recovery');
