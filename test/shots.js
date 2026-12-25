'use strict';
// node test/shots.js  - screenshots of every screen into scratch/ for eyeballing.
const { serve, launch, sleep } = require('./cdp');
(async () => {
  const s = await serve(), b = await launch(), p = await b.page();
  const rich = `Object.assign(D,{coins:2350,gems:64,offline:5.5});D.stars=D.stars.map((_,i)=>i<33?(i%4?3:2):0);D.up.helper=2;D.outfit=2;D.owned[2]=true;`;
  for (const [n, w, h, touch, dpr] of [['land', 800, 450], ['port', 375, 667, true, 2]]) {
    await p.size(w, h, touch, dpr); await p.go(s.url); await p.ev('localStorage.clear()'); await p.ev(`Save.write=()=>{}`); await p.go(s.url + '?a');
    const snap = async (name, js, ms = 300) => { if (js) await p.ev(js); await sleep(ms); await p.shot(`scratch/${n}-${name}.png`); };
    await snap('01-first', '', 6500);
    await snap('02-home', rich + 'goHome()');
    for (const o of ['login', 'offline', 'album', 'shop']) await snap('03-' + o, `overlay='${o}'`);
    await snap('04-outfits', 'shopTab=1');
    for (const [i, l] of [3, 15, 28, 36, 45, 60].entries()) await snap('1' + i + '-world' + i, `begin(makeLevel(${l}));overlay=null;for(let i=0;i<620;i++){eng.update(1/60);if(eng.parcels[0]&&eng.parcels[0].t>.86)eng.parcels.shift()}`, 1300);
    await snap('20-intro', 'begin(makeLevel(51));overlay="intro"');
    await snap('21-pause', 'overlay="pause"');
    await snap('22-win', 'begin(makeLevel(41));eng.score=640;finish()', 2300);
    await snap('23-lose', 'begin(makeLevel(41));eng.status="lost";overlay="lose"');
  }
  console.log('problems:', p.problems); await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
