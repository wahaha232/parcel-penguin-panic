'use strict';
// node test/campaign.js [from] [to]  - plays levels through the real page with pointer events, clicking NEXT between them.
// Time is stepped by hand so 45 s of play takes a moment. Odd levels run landscape, even ones portrait.
const { serve, launch } = require('./cdp'), assert = require('assert');
const from = +process.argv[2] || 1, to = +process.argv[3] || 60;
const BOT = `(() => {
  let now = performance.now(); const timers = [];
  window.requestAnimationFrame = () => 0;
  window.setTimeout = (f, ms) => { timers.push({ f, at: now + ms }); return 0; };
  const step = ms => { now += ms; for (const t of timers.filter(t => t.at <= now)) { timers.splice(timers.indexOf(t), 1); t.f(); } frame(now); };
  const ev = (type, p) => canvas.dispatchEvent(new PointerEvent(type, { clientX: p.x * u, clientY: p.y * u, pointerId: 1, isPrimary: true, button: 0, bubbles: true, pointerType: portrait ? 'touch' : 'mouse' }));
  const click = id => { frame(now); const b = btns.find(b => b.id === id); if (!b) throw new Error('no button ' + id + ' at L' + (eng && eng.lv.n) + ' overlay ' + overlay); const p = { x: b.x + b.w / 2, y: b.y + b.h / 2 }; ev('pointerdown', p); ev('pointerup', p); };
  window.bot = n => {
    if (eng.lv.n !== n) throw new Error('expected level ' + n + ', got ' + eng.lv.n);
    if (overlay === 'intro') click('go');
    let wait = 0, how = 0;
    for (let i = 0; i < 4000 && eng.status === 'play'; i++) {
      step(40); if ((wait -= .04) > 0 || eng.status !== 'play') continue;
      const p = eng.parcels.filter(p => posOf(p).x > 25).sort((a, b) => b.t - a.t)[0]; if (!p) continue;
      const a = posOf(p), t = targetPos(p.dest);
      if (p.taps) { ev('pointerdown', a); ev('pointerup', a); wait = .25; continue; }
      if (how++ % 3) { ev('pointerdown', a); ev('pointermove', { x: (a.x + t.x) / 2, y: (a.y + t.y) / 2 }); step(16); ev('pointermove', t); ev('pointerup', t); }
      else { ev('pointerdown', a); ev('pointerup', a); step(16); ev('pointerdown', t); ev('pointerup', t); }
      wait = .45;
    }
    const st = eng.status, stars = eng.stars, miss = eng.mistakes;
    for (let i = 0; i < 40; i++) step(50);
    const saved = JSON.parse(localStorage.getItem('parcel-penguin-panic')).stars[n - 1];
    return { n, st, stars, miss, saved, overlay };
  };
  window.goNext = () => click('next');
})()`;
(async () => {
  const t0 = Date.now(), s = await serve(), b = await launch('chrome', '--autoplay-policy=no-user-gesture-required'), p = await b.page(), res = [];
  await p.size(800, 450); await p.go(s.url);
  if (from > 1) { await p.ev(`D.stars.fill(3, 0, ${from - 1}); Save.write()`); await p.go(s.url + '?2'); }
  await p.ev(BOT); if (from > 1) await p.ev(`play(makeLevel(${from}))`);
  for (let n = from; n <= to; n++) {
    await (n % 2 ? p.size(800, 450) : p.size(375, 667, true)); await p.ev('resize()');
    const r = await p.ev(`bot(${n})`); res.push(r);
    assert(r.st === 'won' && r.saved === r.stars && r.overlay === 'win', JSON.stringify(r));
    if (n < to) await p.ev('goNext()');
  }
  await p.go(s.url + '?3');
  const after = await p.ev(`D.stars.slice(${from - 1}, ${to}).join('')`);
  assert.equal(after, res.map(r => r.stars).join(''), 'progress survives reload');
  assert.deepEqual(p.problems, []);
  console.log(`CAMPAIGN ${from}-${to} PASS stars ${after} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  await b.close(); s.close();
})().catch(e => { console.error('CAMPAIGN FAIL', e.message); process.exit(1); });
