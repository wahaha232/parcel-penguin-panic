'use strict';
const Save = (() => {
  const KEY = 'parcel-penguin-panic', BAK = KEY + '-backup', VERSION = 1;
  const MAX_UP = { slow: 5, heart: 2, magnet: 3, helper: 5 };
  const OUTFITS = 8, OFFLINE_CAP = 8;
  const obj = v => v && typeof v === 'object' ? v : {};
  const num = (v, max = 1e9) => Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0;

  // Rebuilds a valid save from anything; every field is checked on its own so one bad value costs only itself.
  function clean(raw) {
    const r = obj(raw), stars = Array.isArray(r.stars) ? r.stars : [], owned = Array.isArray(r.owned) ? r.owned : [];
    const d = {
      v: VERSION,
      stars: Array.from({ length: LEVELS }, (_, i) => num(stars[i], 3)),
      coins: num(r.coins), gems: num(r.gems), up: {},
      owned: Array.from({ length: OUTFITS }, (_, i) => i === 0 || owned[i] === true),
      outfit: num(r.outfit, OUTFITS - 1), mute: r.mute === true,
      last: num(r.last, 1e14), offline: Number.isFinite(r.offline) ? clamp(r.offline, 0, OFFLINE_CAP) : 0,
      login: { day: num(obj(r.login).day), streak: num(obj(r.login).streak) },
      freeGem: { day: num(obj(r.freeGem).day), n: num(obj(r.freeGem).n) },
      daily: { day: num(obj(r.daily).day), best: num(obj(r.daily).best) }
    };
    for (const k in MAX_UP) d.up[k] = num(obj(r.up)[k], MAX_UP[k]);
    if (!d.owned[d.outfit]) d.outfit = 0;
    return d;
  }
  function read(key) {
    try {
      const r = JSON.parse(localStorage.getItem(key));
      return r && typeof r === 'object' && Array.isArray(r.stars) ? r : null;
    } catch (e) { return null; }
  }
  const S = {
    data: null, isNew: false, MAX_UP,
    load() {
      const main = read(KEY), raw = main || read(BAK);
      S.isNew = !raw;
      S.data = clean(raw);
      if (main) try { localStorage.setItem(BAK, JSON.stringify(S.data)); } catch (e) { /* storage blocked or full */ }
      S.touch();
    },
    write() {
      try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { /* storage blocked: play on in memory */ }
    },
    // Adds time away to the offline chest, in hours. Unclaimed hours survive a restart.
    touch() {
      const d = S.data, now = Date.now();
      const away = d.last ? (now - d.last) / 36e5 : 0;
      if (away > 1 / 12) d.offline = Math.min(OFFLINE_CAP, d.offline + away);
      d.last = now;
      S.write();
    },
    day: () => { const n = new Date(); return Math.floor((n.getTime() - n.getTimezoneOffset() * 6e4) / 864e5); }
  };
  return S;
})();
