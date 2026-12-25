'use strict';
// Pure game rules: no DOM, no coordinates. A parcel's place on the belt is t (0..1).
const BIN = -1;
const EXPRESS_TIME = 6;
class Engine {
  constructor(lv, up, seed) {
    this.lv = lv;
    this.rng = mulberry32(seed);
    this.luck = mulberry32(seed ^ 0x5bd1e995);   // separate stream keeps daily spawns identical for everyone
    this.travel = lv.travel * (1 + .08 * up.slow);
    this.hearts = this.maxHearts = lv.goal === 'perfect' ? 1 : 3 + up.heart;
    this.helperEvery = up.helper ? 23 - 3 * up.helper : 0;
    this.helperT = this.helperEvery;
    this.limit = lv.limit;
    this.time = this.score = this.combo = this.bestCombo = this.delivered = this.mistakes = this.coins = this.gems = this.slow = 0;
    this.spawnT = .4; this.spawned = 0; this.lastDest = -1; this.repeat = 0;
    this.parcels = []; this.events = []; this.did = {};
    this.status = 'play'; this.why = ''; this.revived = false; this.timeUp = false;
  }
  get progress() { return this.lv.goal === 'combo' ? this.combo : this.delivered; }
  get mult() { return Math.min(5, 1 + Math.floor(this.combo / 5)); }
  get stars() {
    if (this.timeUp) return 1;
    return this.mistakes === 0 && !this.revived ? 3 : this.mistakes <= 1 ? 2 : 1;
  }
  // The very first parcel waits for the player.
  get waiting() { return this.lv.n === 1 && this.delivered === 0 && this.parcels.length > 0 && this.parcels[0].t >= .4; }
  emit(e, data) { this.events.push(Object.assign({ e }, data)); }

  spawn() {
    const lv = this.lv;
    let kind = 'normal', r = this.rng();
    for (const k in lv.specials) { if (r < lv.specials[k]) { kind = k; break; } r -= lv.specials[k]; }
    if (lv.intro && this.spawned === 1) kind = lv.intro;
    let dest = Math.floor(this.rng() * lv.dests.length);
    if (dest === this.lastDest && ++this.repeat > 2) dest = (dest + 1) % lv.dests.length;
    if (dest !== this.lastDest) { this.repeat = 0; this.lastDest = dest; }
    this.parcels.push({
      id: this.spawned++, kind, dest: kind === 'stinky' ? BIN : dest, c: lv.dests[dest].c, s: lv.dests[dest].s,
      t: 0, held: false, taps: kind === 'fragile' ? 2 : kind === 'frozen' ? 1 : 0,
      express: kind === 'express' ? EXPRESS_TIME : 0
    });
  }

  update(dt) {
    if (this.status !== 'play' || this.waiting) return;
    const f = this.slow > 0 ? .5 : 1;
    this.slow = Math.max(0, this.slow - dt);
    this.time += dt;
    this.spawnT -= dt * f;
    if (this.spawnT <= 0) { this.spawn(); this.spawnT += this.lv.gap; }
    for (const p of this.parcels.slice()) {
      if (p.express > 0) p.express = Math.max(0, p.express - dt);
      if (p.held) continue;
      p.t += dt * f / this.travel;
      if (p.t >= 1) { this.remove(p); this.emit('miss', { p }); this.mistake(); if (this.status !== 'play') return; }
    }
    if (this.helperEvery && (this.helperT -= dt) <= 0) {
      const p = this.parcels.filter(p => p.kind === 'normal' && !p.held && p.t > .15).sort((a, b) => b.t - a.t)[0];
      if (p) { this.helperT = this.helperEvery; this.emit('helper', {}); this.deliver(p, p.dest); if (this.status !== 'play') return; }
    }
    if (this.time >= this.limit) {
      // Delivery levels are also cleared by surviving the full 90 seconds.
      if (this.lv.goal === 'deliver') { this.timeUp = true; this.end('won', 'time'); } else this.end('lost', 'time');
    }
  }
  remove(p) { this.parcels = this.parcels.filter(o => o !== p); }
  end(status, why) { this.status = status; this.why = why; this.emit(status, {}); }
  mistake() {
    this.combo = 0; this.mistakes++; this.hearts--;
    if (this.hearts <= 0) this.end('lost', 'hearts');
  }
  tap(p) {               // returns true when the tap was spent on opening the parcel
    if (p.taps <= 0) return false;
    p.taps--; this.emit('tap', { p });
    return true;
  }
  deliver(p, dest) {     // 'ok' | 'wrong' | 'back'
    if (this.status !== 'play' || p.taps > 0 || !this.parcels.includes(p)) return 'back';
    if (dest !== p.dest) {
      if (this.lv.n === 1 && this.delivered === 0) return 'back';
      this.remove(p); this.emit('wrong', { p, dest }); this.mistake();
      return 'wrong';
    }
    this.remove(p);
    this.combo++; this.delivered++; this.bestCombo = Math.max(this.bestCombo, this.combo);
    const gain = 10 * this.mult * (p.kind === 'golden' ? 5 : p.express > 0 ? 2 : 1);
    this.score += gain; this.did[p.kind] = true;
    if (p.kind === 'golden') this.coins += 15;
    this.emit('ok', { p, dest, gain });
    if (this.combo % 5 === 0) this.emit('combo', { n: this.combo });
    if (p.kind === 'mystery') this.surprise();
    if (this.progress >= this.lv.target) this.end('won', 'goal');
    return 'ok';
  }
  surprise() {
    const r = this.luck();
    let what = 'coin';
    if (r < .1) { what = 'gem'; this.gems++; }
    else if (r < .35 && this.hearts < this.maxHearts) { what = 'heart'; this.hearts++; }
    else if (r < .65) { what = 'slow'; this.slow = 5; }
    else this.coins += 20;
    this.emit('surprise', { what });
  }
  revive() {
    if (this.status !== 'lost' || this.revived) return;
    this.revived = true; this.status = 'play';
    this.hearts = Math.max(0, this.hearts) + 1;
    if (this.why === 'time') this.limit = this.time + 20;
    this.parcels = []; this.spawnT = .8;
  }
}
