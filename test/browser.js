'use strict';
// node test/browser.js  - real input, pause, persistence, layouts, audio, frame rate, portal modes (SDK mocked).
const { serve, launch, sleep } = require('./cdp'), assert = require('assert');
const SDK = 'html5.api.gamedistribution.com';
const MOCK = `(() => { const ev = n => GD_OPTIONS.onEvent({ name: n }); window.ads = []; window.mode = 'complete';
  window.gdsdk = { preloadAd: () => Promise.resolve(), showAd: type => new Promise((ok, no) => {
    ads.push(type || 'interstitial'); const m = window.mode;
    if (m === 'hang') return; if (m === 'reject') return no('no fill');
    setTimeout(() => ev('SDK_GAME_PAUSE'), 30);
    setTimeout(() => { if (type && m === 'complete') ev('SDK_REWARDED_WATCH_COMPLETE'); ev('SDK_GAME_START'); ok(); if (type && m === 'late') setTimeout(() => ev('SDK_REWARDED_WATCH_COMPLETE'), 200); }, 400); }) };
  setTimeout(() => ev('SDK_READY'), 20); })()`;
const btn = id => `(()=>{const b=btns.find(b=>b.id==='${id}');return b&&{x:(b.x+b.w/2)*u,y:(b.y+b.h/2)*u}})()`;
const first = `(()=>{const p=eng.parcels[0];if(!p||p.t<.12)return null;const a=posOf(p),b=targetPos(p.dest);return{a:{x:a.x*u,y:a.y*u},b:{x:b.x*u,y:b.y*u}}})()`;
const until = async (p, js, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { const v = await p.ev(js); if (v) return v; await sleep(40); } throw new Error('timeout: ' + js); };
const click = async (p, id, touch) => p.tap(await until(p, btn(id)), touch);

const tests = {
  async input(p, url) {
    for (const [w, h, touch] of [[800, 450, false], [375, 667, true], [812, 375, true]]) {
      await p.size(w, h, touch); await p.go(url + '?' + w); await p.ev('localStorage.clear();Save.write=()=>{}'); await p.go(url + '?x' + w);
      assert.equal(await p.ev('screen+eng.lv.n+overlay'), 'play1null', 'lands in level 1');
      assert.equal(await p.ev('Sound.state.ac'), 'none', 'no audio before input');
      let m = await until(p, first); await p.drag(m.a, m.b, touch); await until(p, 'eng.delivered===1');
      await until(p, `Sound.state.ac==='running'`);
      m = await until(p, first); await p.tap(m.a, touch); assert(await p.ev('!!selected'), 'tap selects');
      await p.tap(m.b, touch); await until(p, 'eng.delivered===2');
      m = await until(p, first); await p.drag(m.a, { x: m.a.x, y: m.a.y - 45 }, touch); assert.equal(await p.ev('eng.hearts+","+eng.parcels.some(p=>p.held)'), '3,false', 'dropping on nothing is safe');
      await click(p, 'pause', touch); await until(p, `overlay==='pause'`);
      const t = await p.ev('eng.time'); await sleep(300); assert.equal(await p.ev('eng.time'), t, 'paused');
      await click(p, 'mute', touch); await until(p, 'Sound.state.gain===0&&D.mute'); await click(p, 'resume', touch); await until(p, 'overlay===null');
    }
  },
  async layouts(p, url) {
    const bad = `(()=>{const out=[];for(const n of [1,7,15,28,36,60]){begin(makeLevel(n));overlay=null;
      L.targets.forEach((t,i)=>{const r=L.q/2;if(t.x-r<-1||t.x+r>W+1||t.y-r<50||t.y+r>L.path[0].y-30)out.push(n+' box '+i);if(L.q*u<44)out.push('small '+L.q*u)});
      if(64*u<44*.98)out.push('parcel '+64*u)}
      const chk=()=>{lastFrame=0;frame(performance.now());for(const b of btns)if(b.x<-1||b.y<-1||b.x+b.w>W+1||b.y+b.h>H+3)out.push((overlay||screen)+' '+b.id)};
      const raf=requestAnimationFrame;window.requestAnimationFrame=()=>0;chk();for(overlay of['pause','lose','start'])chk();begin(makeLevel(51));overlay='intro';chk();finish();chk();goHome();for(overlay of[null,'login','offline','album','shop'])chk();shopTab=1;chk();shopTab=0;overlay=null;window.requestAnimationFrame=raf;return out})()`;
    for (const [w, h] of [[800, 450], [821, 462], [907, 510], [1216, 684], [1920, 1080], [800, 600], [667, 375], [932, 430], [2560, 1080], [320, 568], [375, 667], [414, 896], [768, 1024], [600, 600]]) {
      await p.size(w, h); await p.go(url + `?${w}x${h}`);
      assert.deepEqual(await p.ev(bad), [], `${w}x${h}`);
    }
  },
  async persist(p, url) {
    await p.size(800, 450); await p.go(url);
    await p.ev(`D.stars[0]=3;D.stars[1]=2;D.coins=777;D.offline=0;D.last=Date.now()-3*36e5;localStorage.setItem('parcel-penguin-panic',JSON.stringify(D));Save.touch=()=>{};Save.write=()=>{}`);
    await p.go(url + '?2'); assert.equal(await p.ev('[screen,overlay,D.coins,nextLevel(),D.offline.toFixed(1)].join()'), 'home,,777,3,3.0');
    await click(p, 'chest'); await click(p, 'take'); await until(p, 'D.coins===777+72&&D.offline===0');
    await click(p, 'gift'); await click(p, 'claim'); await until(p, 'D.coins===777+72+50&&D.login.streak===1');
    await p.go(url + '?3'); assert.equal(await p.ev('D.coins'), 899);
    await click(p, 'shop'); await click(p, 'upslow'); await until(p, 'D.up.slow===1&&D.coins===809');
    await click(p, 'free'); await until(p, 'D.gems===2'); await click(p, 'free'); await until(p, 'D.gems===4'); await click(p, 'free'); await until(p, 'D.gems===6');
    await sleep(60); assert.equal(await p.ev(btn('free')), null, 'free gems capped at 3 a day');
    await click(p, 'close'); await click(p, 'play'); await until(p, `screen==='play'&&eng.lv.n===3`);
    await p.ev(`Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))`);
    assert.equal(await p.ev('overlay==="pause"||overlay==="intro"'), true); await until(p, `Sound.state.ac!=='running'`);
    await p.ev(`delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));localStorage.setItem('parcel-penguin-panic','{broken')`);
    await p.ev('Save.write=()=>{};Save.touch=()=>{}'); await p.go(url + '?4'); assert.equal(await p.ev('D.stars.slice(0,2).join()+screen'), '3,2home', 'corrupt save restored from backup');
  },
  async crazygames(p, url, urls) {
    await p.size(800, 450); await p.go(url + '?platform=crazygames');
    assert.equal(await p.ev('Platform.mode+Platform.hasRewarded()+overlay'), 'crazygamesfalsenull');
    await p.ev(`eng.status='lost';overlay='lose'`); await sleep(80); assert.equal(await p.ev(btn('revive')), null);
    await p.ev(`eng.status='won';finish()`); await sleep(80); assert.equal(await p.ev(btn('x2')), null);
    await p.ev(`goHome();overlay='shop'`); await sleep(80); assert.equal(await p.ev(btn('free')), null);
    assert(urls.every(u => u.startsWith(url) || u.startsWith('data:') || u === 'about:blank'), 'no outside requests: ' + urls);
  },
  async gd(p, url) {
    await p.size(800, 450); await p.go(url + '?platform=gamedistribution&gameId=test'); await until(p, 'Platform.hasRewarded()');
    assert.equal(await p.ev('overlay'), 'start'); assert.equal(await p.ev('ads.length'), 0);
    await click(p, 'start'); await until(p, 'adBusy&&sdkPaused'); assert.equal(await p.ev('ads.join()+isRunning()'), 'interstitialfalse');
    await until(p, '!adBusy&&isRunning()'); await until(p, `Sound.state.ac==='running'`);
    await p.ev(`eng.status='lost';eng.why='hearts';eng.hearts=0;overlay='lose'`); await click(p, 'revive'); await until(p, 'adBusy&&sdkPaused');
    const t = await p.ev('eng.time'); assert(await p.ev(`Sound.state.halted`)); await until(p, '!adBusy'); assert.equal(await p.ev('eng.time') - t < .2, true);
    assert.equal(await p.ev('eng.hearts+eng.status+ads.at(-1)'), '1playrewarded');
    await p.ev(`eng.status='won';finish();mode='skip'`); const c = await p.ev('D.coins');
    await click(p, 'x2'); await until(p, 'adBusy'); await until(p, '!adBusy'); assert.equal(await p.ev('D.coins'), c, 'skipped ad pays nothing');
    await p.ev(`mode='late'`); await click(p, 'x2'); await until(p, 'adBusy'); await until(p, '!adBusy'); assert.equal(await p.ev('D.coins'), 2 * c, 'late completion event still pays, once');
    await p.ev(`mode='complete'`); await click(p, 'next'); await until(p, 'eng.lv.n===2&&!adBusy'); assert.equal(await p.ev('ads.at(-1)'), 'interstitial');
    await p.ev(`eng.status='won';finish();mode='reject'`); await click(p, 'next'); await until(p, 'eng.lv.n===3&&!adBusy');
    await p.ev(`overlay=null;eng.status='won';finish();mode='hang'`); await click(p, 'home'); await until(p, `screen==='home'&&!adBusy`, 16000);
  },
  async gdblocked(p, url) {
    await p.size(800, 450); await p.go(url + '?platform=gamedistribution&gameId=test'); await click(p, 'start'); await until(p, 'isRunning()');
    assert.equal(await p.ev('Platform.hasRewarded()'), false); p.problems.length = 0;   // the blocked request itself is logged by the browser
  },
  async perf(p, url) {
    await p.size(1280, 720); await p.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 1e6 / 8 * 5, uploadThroughput: 1e6 }); await p.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t = Date.now(); await p.go(url); await until(p, 'playing'); console.log('  cold start (5 Mbps, CPU 4x slower): ' + (Date.now() - t) + ' ms incl. 250 ms test wait');
    await p.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await p.ev('D.up.helper=3;begin(makeLevel(60));eng.hearts=99'); await sleep(1500);
    const r = await p.ev(`new Promise(r=>{let n=0,c=0,t0=performance.now();const f=frame;const k=()=>{if(performance.now()-t0>4000)return r([n/4,c/n]);n++;requestAnimationFrame(k)};const o=window.drawPlay;window.drawPlay=d=>{const a=performance.now();o(d);c+=performance.now()-a};k()})`);
    console.log(`  level 60: ${r[0].toFixed(0)} fps, ${r[1].toFixed(2)} ms script per frame`); assert(r[0] > 50, 'fps ' + r[0]);
  }
};
(async () => {
  const only = process.argv[2], browser = process.argv[3] || 'chrome', s = await serve(), b = await launch(browser); let fail = 0;
  const run = async name => {
    const p = await b.page(), urls = [];
    await p.send('Fetch.enable', { patterns: [{ urlPattern: `*${SDK}*` }] });
    p.hooks.push(d => {
      if (d.method === 'Network.requestWillBeSent') urls.push(d.params.request.url);
      if (d.method === 'Fetch.requestPaused') p.send(...(name === 'gdblocked' ? ['Fetch.failRequest', { requestId: d.params.requestId, errorReason: 'BlockedByClient' }] : ['Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 200, body: Buffer.from(MOCK).toString('base64') }]));
    });
    await p.go(s.url + 'config.js'); await p.ev('localStorage.clear()'); urls.length = p.problems.length = 0;
    try { await tests[name](p, s.url, urls); assert.deepEqual(p.problems, []); console.log('PASS', browser, name); } catch (e) { fail++; console.log('FAIL', browser, name, e.message, p.problems.join('\n')); }
  };
  // One at a time: tabs share localStorage.
  for (const n of only && only !== 'all' ? only.split(',') : Object.keys(tests)) await run(n);
  await b.close(); s.close(); process.exit(fail ? 1 : 0);
})();
