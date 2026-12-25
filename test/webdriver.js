'use strict';
// node test/webdriver.js firefox|safari  - smoke test through geckodriver / safaridriver (used in CI).
const { serve, sleep } = require('./cdp'), { spawn } = require('child_process'), assert = require('assert');
const name = process.argv[2], PORT = 4455, base = `http://127.0.0.1:${PORT}`;
(async () => {
  const s = await serve(), d = spawn(name === 'safari' ? 'safaridriver' : 'geckodriver', ['--port', String(PORT)], { stdio: 'inherit' });
  const call = async (method, url, body) => { const r = await (await fetch(base + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json(); if (r.value && r.value.error) throw new Error(r.value.error + ': ' + r.value.message); return r.value; };
  let sid;
  try {
    await sleep(2500);
    sid = '/session/' + (await call('POST', '/session', { capabilities: { alwaysMatch: name === 'safari' ? { browserName: 'safari' } : { browserName: 'firefox', 'moz:firefoxOptions': { args: ['-headless'] } } } })).sessionId;
    // geckodriver runs scripts in a sandbox that cannot see the page's let/const, so evaluate inside the page.
    const ev = async js => JSON.parse(await call('POST', sid + '/execute/sync', { script: 'return window.eval(arguments[0])', args: [`JSON.stringify((${js})??null)`] }));
    const until = async js => { for (let i = 0; i < 200; i++) { const v = await ev(js); if (v) return v; await sleep(50); } throw new Error('timeout: ' + js); };
    await call('POST', sid + '/url', { url: s.url });
    await until('window.__e||(window.__e=[],addEventListener("error",e=>__e.push(e.message)),1)');
    assert.equal(await ev('screen+eng.lv.n'), 'play1');
    for (let n = 1; n <= 2; n++) {
      const m = await until('(()=>{const p=eng.parcels[0];if(!p||p.t<.15)return null;const a=posOf(p),b=targetPos(p.dest);return[a.x*u,a.y*u,b.x*u,b.y*u].map(Math.round)})()');
      await call('POST', sid + '/actions', { actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [
        { type: 'pointerMove', x: m[0], y: m[1], duration: 0 }, { type: 'pointerDown', button: 0 }, { type: 'pointerMove', x: m[2], y: m[3], duration: 150 }, { type: 'pointerUp', button: 0 }] }] });
      await until(`eng.delivered>=${n}`);
    }
    // Draw every world, panel and stamp once in this engine.
    const err = await ev(`(()=>{try{for(let i=1;i<=60;i+=5){begin(makeLevel(i));for(let k=0;k<200;k++)eng.update(.05);overlay=null;frame(performance.now())}
      D.stars.fill(3);goHome();for(const o of['login','offline','album','shop'])for(albumPage=0;albumPage<6;albumPage++){overlay=o;shopTab=albumPage%2;frame(performance.now())}return __e.join('|')}catch(e){return String(e.stack||e)}})()`);
    assert.equal(err, '');
    await ev('(D.coins=321,D.stars.fill(0),D.stars[0]=3,Save.write(),1)'); await call('POST', sid + '/refresh', {});
    assert.equal(await until('typeof D==="object"&&screen+D.coins'), 'home321');
    console.log('PASS', name, await ev('navigator.userAgent'), 'audio:', await ev('Sound.state.ac'));
  } catch (e) { console.error('FAIL', name, e.message); process.exitCode = 1; }
  if (sid) await call('DELETE', sid).catch(() => {});
  d.kill(); s.close();
})();
