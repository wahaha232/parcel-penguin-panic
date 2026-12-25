'use strict';
const canvas = document.getElementById('c'), ctx = canvas.getContext('2d', { alpha: false });
// Virtual units: landscape is at least 800x450, portrait at least 375x667. `u` = CSS px per unit.
let W, H, u, dpr, portrait, sa = { t: 0, r: 0, b: 0, l: 0 };
let screen = 'home', overlay = null, eng = null, world = 0, page = 0, albumPage = 0, shopTab = 0, D;
let result = null, adBusy = false, sdkPaused = false, prerolled = false, playing = false;
let clock = 0, shake = 0, flash = 0, banner = 0, lastFrame = 0, saveT = 0;
let btns = [], pressed = null, drag = null, selected = null, pointer = { x: 0, y: 0 };
let flyers = [], bits = [], texts = [], moods = [], helperHop = 0, beltShift = 0;
const L = { targets: [], path: [], len: 0, q: 0, bin: { x: 0, y: 0, r: 0 } };

// ---------- sprites ----------
const cache = new Map();
function sprite(key, w, h, draw) {
  let c = cache.get(key);
  if (!c) {
    if (cache.size > 260) cache.clear();
    c = document.createElement('canvas');
    const k = u * dpr; c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    const g = c.getContext('2d'); g.scale(c.width / w, c.height / h); draw(g); cache.set(key, c);
  }
  return c;
}
let bg = null, bgKey = '';
function drawBg(w) {
  const key = [w, canvas.width, canvas.height].join();
  if (key !== bgKey) {
    bgKey = key; bg = bg || document.createElement('canvas'); bg.width = canvas.width; bg.height = canvas.height;
    const g = bg.getContext('2d', { alpha: false }); g.scale(bg.width / W, bg.height / H); background(g, w, W, H);
  }
  ctx.drawImage(bg, 0, 0, W, H);
}
function drawHouse(d, x, y, q) {
  ctx.drawImage(sprite(['h', world, d.c, d.s, Math.round(q)].join(), q, q, g => { g.scale(q / 100, q / 100); house(g, world, d.c, d.s); }), x - q / 2, y - q / 2, q, q);
}
// Penguin with feet at x,y and height s.
function drawPenguin(x, y, s, mood, outfit, sx = 1, sy = 1) {
  const c = sprite(['p', outfit, mood, Math.round(s)].join(), s * 1.1, s * 1.45, g => { g.translate(s * .55, s * 1.35); g.scale(s / 100, s / 100); penguin(g, outfit, mood); });
  ctx.drawImage(c, x - s * .55 * sx, y - s * 1.35 * sy, s * 1.1 * sx, s * 1.45 * sy);
}
function drawParcel(p, x, y, size) {
  const c = sprite(['b', p.kind, p.c, p.s, p.taps].join(), 64, 64, g => parcel(g, p));
  ctx.drawImage(c, x - size / 2, y - size / 2, size, size);
}

// ---------- layout ----------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  if (!w || !h) return;
  portrait = w < h;
  u = portrait ? Math.min(w / 375, h / 667) : Math.min(w / 800, h / 450);
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = w / u; H = h / u;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const s = getComputedStyle(document.getElementById('safe'));
  sa = { t: parseFloat(s.paddingTop) / u || 0, r: parseFloat(s.paddingRight) / u || 0, b: parseFloat(s.paddingBottom) / u || 0, l: parseFloat(s.paddingLeft) / u || 0 };
  cache.clear(); layout();
}
function layout() {
  const n = eng ? eng.lv.dests.length : 3, top = sa.t + (portrait ? 98 : 60), left = sa.l, right = W - sa.r, mid = (left + right) / 2;
  let cols = n, rows = 1, y1, y2;
  if (portrait) { cols = n === 4 ? 2 : Math.min(3, n); rows = Math.ceil(n / cols); y2 = H - sa.b - 132; y1 = y2 - 94; }
  else y1 = y2 = H - sa.b - 126;
  const areaH = y1 - 44 - top, cw = Math.min((right - left - 12) / cols, 270);
  L.q = Math.min(cw - 4, areaH / rows - 4, portrait ? 180 : 250);
  const rh = Math.min(areaH / rows, L.q * 1.25), y0 = top + (areaH - rh * rows) / 2;
  L.targets = Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols);
    return { x: mid + (i - r * cols - (inRow - 1) / 2) * Math.min(cw, L.q * 1.3), y: y0 + rh * (r + .5) };
  });
  const pts = [];
  if (portrait) {
    pts.push([-40, y1], [right - 84, y1]);
    for (let i = 1; i < 16; i++) { const a = -Math.PI / 2 + Math.PI * i / 16; pts.push([right - 84 + Math.cos(a) * 47, (y1 + y2) / 2 + Math.sin(a) * 47]); }
    pts.push([right - 84, y2], [left + 50, y2]);
  } else pts.push([-40, y1], [right - 62, y1]);
  L.len = 0;
  L.path = pts.map((p, i) => { if (i) L.len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return { x: p[0], y: p[1], d: L.len }; });
  L.bin = { x: mid, y: H - sa.b - 42, r: 62 };
}
function pathAt(t) {
  const d = clamp(t, 0, 1) * L.len, a = L.path;
  let i = 1; while (i < a.length - 1 && a[i].d < d) i++;
  const k = (d - a[i - 1].d) / (a[i].d - a[i - 1].d);
  return { x: lerp(a[i - 1].x, a[i].x, k), y: lerp(a[i - 1].y, a[i].y, k) };
}
const posOf = p => p.held ? { x: p.x, y: p.y } : (() => { const q = pathAt(p.t), k = p.back || 0; return { x: q.x + (p.ox || 0) * k, y: q.y + (p.oy || 0) * k }; })();
const targetPos = i => i === BIN ? L.bin : L.targets[i];

// ---------- game flow ----------
const nextLevel = () => { const i = D.stars.indexOf(0); if (i >= 0) return i + 1; const j = D.stars.findIndex(s => s < 3); return j >= 0 ? j + 1 : LEVELS; };
const unlocked = n => n === 1 || D.stars[n - 2] > 0;
const stampCount = w => D.stars.slice(w * 10, w * 10 + 10).filter(s => s === 3).length;
const DAILY_FROM = 5;

function isRunning() { return screen === 'play' && !overlay && !adBusy && !sdkPaused && !document.hidden && eng.status === 'play'; }
function sync() {
  const run = isRunning();
  if (run !== playing) { playing = run; run ? Platform.gameplayStart() : Platform.gameplayStop(); }
  Sound.halt(document.hidden || adBusy || sdkPaused);
}
function runAd(show, cb) {
  if (adBusy) return;
  adBusy = true; sync();
  show(ok => { adBusy = false; sdkPaused = false; cb(ok); sync(); });
}
const midroll = cb => runAd(Platform.showMidroll, cb);
const rewarded = cb => runAd(Platform.showRewarded, ok => { if (ok) { cb(); Save.write(); } });

function play(lv) {
  const go = () => begin(lv);
  if (Platform.preroll && !prerolled) { prerolled = true; midroll(go); } else go();
}
function begin(lv, waitForPlay) {
  eng = new Engine(lv, D.up, lv.daily || Math.floor(Math.random() * 1e9));
  world = lv.world; Sound.setWorld(world);
  screen = 'play'; result = null; drag = selected = null; flyers = []; bits = []; texts = []; banner = 2.6; shake = flash = 0;
  moods = lv.dests.map(() => ({ t: 0, m: 0 }));
  overlay = waitForPlay ? 'start' : lv.intro && D.stars[lv.n - 1] === 0 ? 'intro' : null;
  layout(); sync();
}
function goHome() { screen = 'home'; overlay = null; eng = null; page = Math.floor((nextLevel() - 1) / 10); world = page; Sound.setWorld(world); layout(); }
function leave() { midroll(goHome); }

function finish() {
  const lv = eng.lv, stars = eng.stars;
  const r = result = { stars, coins: Math.round(eng.score / 15) + stars * 10 + eng.coins, gems: eng.gems, stamp: -1, t: 0, doubled: false, best: false };
  if (lv.daily) {
    if (D.daily.day !== lv.daily) { D.daily = { day: lv.daily, best: 0 }; r.coins += 100; r.gems += 3; }
    if (eng.score > D.daily.best) { D.daily.best = eng.score; r.best = true; }
  } else {
    const i = lv.n - 1;
    if (stars === 3 && D.stars[i] < 3) { r.stamp = i; r.gems += 1; if (stampCount(lv.world) === 9) r.gems += 10; }
    D.stars[i] = Math.max(D.stars[i], stars);
  }
  D.coins += r.coins; D.gems += r.gems; Save.write();
  overlay = 'win'; Sound.play('win'); confetti(60);
}

// ---------- effects ----------
function burst(x, y, colors, n, speed, up = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (.4 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g: 420, r: 2.5 + Math.random() * 4, c: colors[i % colors.length], t: .5 + Math.random() * .5 }); } }
function confetti(n) { for (let i = 0; i < n; i++) bits.push({ x: Math.random() * W, y: -20 - Math.random() * 140, vx: (Math.random() - .5) * 60, vy: 90 + Math.random() * 130, g: 40, r: 3 + Math.random() * 4, c: COLORS[i % 6], t: 3.5 }); }
function say(str, x, y, c, size = 20) { texts.push({ str, x: clamp(x, 60, W - 60), y, c, size, t: 1 }); }

const HOLE = ['#dff5ff', '#8fd3f4', '#ffffff'];
function drainEvents() {
  for (const ev of eng.events.splice(0)) {
    const p = ev.p;
    if (ev.e === 'ok' || ev.e === 'wrong') {
      const from = p.view || posOf(p), to = targetPos(ev.dest);
      flyers.push({ p, x: from.x, y: from.y, to, t: 0, ok: ev.e === 'ok', dest: ev.dest, gain: ev.gain, n: eng.combo });
      if (selected === p) selected = null;
      if (drag && drag.p === p) drag = null;
    } else if (ev.e === 'miss') {
      const e = pathAt(1); burst(e.x, e.y, HOLE, 16, 90, 130); Sound.play('miss'); shake = .3; flash = .35;
      if (selected === p) selected = null;
    } else if (ev.e === 'tap') { const q = posOf(p); burst(q.x, q.y, HOLE, 9, 90); Sound.play('tap'); }
    else if (ev.e === 'combo') { Sound.play('combo'); say('COMBO ' + ev.n + '!', W / 2, L.path[0].y - 52, '#ff7a1f', 28); }
    else if (ev.e === 'helper') helperHop = 1;
    else if (ev.e === 'surprise') { Sound.play('gift'); texts.push({ icon: { coin: 'coin', gem: 'gem', heart: 'heart', slow: 'snail' }[ev.what], x: W / 2, y: L.path[0].y - 70, t: 1.3 }); }
    else if (ev.e === 'lost') { drag = selected = null; setTimeout(() => { if (eng && eng.status === 'lost') { overlay = 'lose'; Sound.play('lose'); } }, 500); }
    else if (ev.e === 'won') { drag = selected = null; const mine = eng; setTimeout(() => { if (eng === mine && !result) finish(); }, 650); }
  }
}
function land(f) {
  const { x, y } = f.to;
  if (f.ok) {
    Sound.play('ok', f.n); burst(x, y, [COLORS[f.p.c], '#fff', '#ffd34d'], f.p.kind === 'golden' ? 26 : 12, 120, 60);
    say('+' + f.gain, x, y - 30, '#fff', f.gain > 20 ? 26 : 20);
  } else { Sound.play('wrong'); burst(x, y, ['#8a93a8', '#e23d4b'], 10, 100); shake = .35; flash = .35; }
  if (f.dest !== BIN && moods[f.dest]) moods[f.dest] = { t: .9, m: f.ok ? 1 : 2 };
}

// ---------- input ----------
const toV = e => ({ x: e.clientX / u, y: e.clientY / u });
function hitBtn(p) {
  for (let i = btns.length - 1; i >= 0; i--) {
    const b = btns[i], min = 44 / u, px = Math.max(0, (min - b.w) / 2), py = Math.max(0, (min - b.h) / 2);
    if (p.x >= b.x - px && p.x <= b.x + b.w + px && p.y >= b.y - py && p.y <= b.y + b.h + py) return b;
  }
  return null;
}
function parcelAt(p) {
  let best = null, bd = Math.max(38, 24 / u);
  for (const o of eng.parcels) { const q = posOf(o), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
// The magnet widens the catch area, and favours the right box.
function targetAt(p, parcelToPlace) {
  const mag = D.up.magnet, R = L.q * .62, near = [];
  L.targets.forEach((t, i) => near.push({ i, d: Math.hypot(t.x - p.x, t.y - p.y) / R }));
  if (hasBin()) near.push({ i: BIN, d: Math.hypot(L.bin.x - p.x, L.bin.y - p.y) / L.bin.r });
  const right = near.find(n => n.i === parcelToPlace.dest);
  if (mag && right && right.d < 1 + .3 * mag) return right.i;
  near.sort((a, b) => a.d - b.d);
  return near[0].d < 1 ? near[0].i : null;
}
const hasBin = () => eng && 'stinky' in eng.lv.specials;
function letGo(p) { const q = pathAt(p.t); p.ox = p.x - q.x; p.oy = p.y - q.y; p.back = 1; p.held = false; }
function sendTo(p, dest) {
  p.view = posOf(p);
  if (eng.deliver(p, dest) === 'back' && p.held) letGo(p);
}
canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button > 0) return;
  const p = pointer = toV(e);
  pressed = hitBtn(p);
  if (pressed || adBusy || !isRunning()) return;
  const o = parcelAt(p);
  if (o) {
    if (eng.tap(o)) return;
    const q = posOf(o);
    drag = { p: o, sx: p.x, sy: p.y, dx: q.x - p.x, dy: q.y - p.y, moved: false };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    Sound.play('pick');
  } else if (selected && eng.parcels.includes(selected)) {
    const t = targetAt(p, selected);
    if (t !== null) sendTo(selected, t);
    selected = null;
  }
});
canvas.addEventListener('pointermove', e => {
  if (!e.isPrimary) return;
  pointer = toV(e);
  if (!drag) return;
  if (!drag.moved && Math.hypot(pointer.x - drag.sx, pointer.y - drag.sy) * u > 8) { drag.moved = true; selected = null; if (eng.parcels.includes(drag.p)) drag.p.held = true; else drag = null; }
  if (drag && drag.moved) { drag.p.x = pointer.x + drag.dx; drag.p.y = pointer.y + drag.dy; }
});
function up(e, cancelled) {
  if (!e.isPrimary) return;
  Sound.unlock();
  const p = pointer = toV(e), b = pressed, d = drag;
  pressed = drag = null;
  if (b) { const now = hitBtn(p); if (!cancelled && !adBusy && now && now.id === b.id) { btns = [];   // buttons are one-shot until the next frame redraws them, so a reward cannot be claimed twice
    Sound.play('ui'); now.cb(); sync(); } return; }
  if (!d || !eng || !eng.parcels.includes(d.p)) return;
  if (!d.moved) { if (!cancelled) selected = selected === d.p ? null : d.p; return; }
  const t = cancelled || !isRunning() ? null : targetAt(p, d.p);
  if (t === null) letGo(d.p); else sendTo(d.p, t);
}
canvas.addEventListener('pointerup', e => up(e, false));
canvas.addEventListener('pointercancel', e => up(e, true));
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (['Escape', 'p', 'P'].includes(e.key)) { if (overlay === 'pause') overlay = null; else if (isRunning()) pause(); sync(); }
  if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();   // stop the portal page scrolling
});
function pause() { if (drag && drag.p.held) letGo(drag.p); drag = null; overlay = 'pause'; }
function onHide() {
  if (document.hidden) { if (isPlayScreen()) pause(); Save.touch(); } else { Save.touch(); lastFrame = 0; }
  sync();
}
const isPlayScreen = () => screen === 'play' && !overlay && eng.status === 'play';
document.addEventListener('visibilitychange', onHide);
window.addEventListener('pagehide', () => Save.touch());
window.addEventListener('resize', resize);
Platform.onPause = () => { sdkPaused = true; sync(); };
Platform.onResume = () => { sdkPaused = false; sync(); };

// ---------- widgets ----------
const GREEN = ['#4cc46a', '#2f9a4b'], BLUE = ['#4c97f0', '#2c6cc0'], ORANGE = ['#ff9a2e', '#d86f0a'], PURPLE = ['#a06be6', '#7443b8'], GREY = ['#b6c1d4', '#8f9db5'];
function button(id, x, y, w, h, col, cb, draw) {
  const on = pressed && pressed.id === id, dy = on ? 3 : 0;
  rr(ctx, x, y + 4, w, h, Math.min(16, h / 2.6)); fill(ctx, col[1]);
  rr(ctx, x, y + dy, w, h, Math.min(16, h / 2.6)); fill(ctx, col[0]);
  rr(ctx, x + 5, y + dy + 4, w - 10, h * .3, 8); fill(ctx, 'rgba(255,255,255,.22)');
  ctx.save(); ctx.translate(x + w / 2, y + h / 2 + dy); draw(ctx); ctx.restore();
  if (cb) btns.push({ id, x, y, w, h, cb });
}
const iconBtn = (id, x, y, s, col, cb, name) => button(id, x - s / 2, y - s / 2, s, s, col, cb, g => icon(g, name, 0, 0, s * .56));
function chip(name, val, x, y) {
  const w = 34 + String(val).length * 11;
  rr(ctx, x, y - 15, w + 6, 30, 15); fill(ctx, 'rgba(20,34,66,.62)');
  icon(ctx, name, x + 16, y, 24); label(ctx, String(val), x + 31, y, 17, '#fff', 'left'); return x + w + 14;
}
function panel(w, h, title, onClose) {
  btns.length = 0;
  ctx.fillStyle = 'rgba(14,26,56,.6)'; ctx.fillRect(0, 0, W, H);
  const x = (W - w) / 2, y = (H - h) / 2 + (title ? 8 : 0);
  rr(ctx, x, y + 5, w, h, 24); fill(ctx, '#a9c3e2'); rr(ctx, x, y, w, h, 24); fill(ctx, '#f4f9ff');
  if (title) { const tw = Math.min(w - 110, 60 + title.length * 13); rr(ctx, W / 2 - tw / 2, y - 16, tw, 38, 14); fill(ctx, '#2f78e0'); label(ctx, title, W / 2, y + 3, 20, '#fff', 'center', tw - 20); }
  if (onClose) iconBtn('close', x + w - 20, y + 14, 44, ['#ff6470', '#c8323f'], onClose, 'close');
  return { x, y };
}
function starRow(x, y, s, n, t) {
  for (let i = 0; i < 3; i++) {
    const k = t === undefined ? 1 : clamp((t - .25 - i * .3) * 4, 0, 1), px = x + (i - 1) * s * 1.12, py = y - (i === 1 ? s * .18 : 0);
    icon(ctx, 'star', px, py, s, '#ccd8ea');
    if (i < n && k > 0) icon(ctx, 'star', px, py, s * (k < 1 ? 1.5 - k * .5 : 1), '#ffc21f');
  }
}
const soundBtn = (x, y, s) => iconBtn('mute', x, y, s, BLUE, () => { D.mute = !D.mute; Sound.setMuted(D.mute); Save.write(); }, D.mute ? 'mute' : 'sound');
const adBtn = (id, x, y, w, h, cb, draw) => button(id, x, y, w, h, PURPLE, () => rewarded(cb), g => { icon(g, 'video', -w / 2 + 24, 0, 25); g.translate(14, 0); draw(g); });

// ---------- home ----------
const LOGIN = [['coin', 50], ['gem', 2], ['coin', 100], ['gem', 3], ['coin', 200], ['gem', 5], ['coin', 500]];
const loginDay = () => D.login.day === Save.day() - 1 ? D.login.streak % 7 : 0;
const loginReady = () => D.login.day !== Save.day();
const offlineRate = () => 20 + 2 * D.stars.filter(Boolean).length;
const offlineCoins = () => Math.floor(D.offline * offlineRate());

function drawHome(dt) {
  world = page; drawBg(page); snow(dt);
  const top = sa.t + 28, mid = W / 2;
  let x = chip('coin', D.coins, sa.l + 10, top); chip('gem', D.gems, x, top);
  soundBtn(W - sa.r - 32, top + 4, 46);
  const ty = portrait ? top + 64 : top + 40, gap = portrait ? 68 : 84, ny = ty + (portrait ? 74 : 58), rowH = portrait ? 88 : 72;
  label(ctx, WORLDS[page].name, mid, ty, 27, '#fff', 'center', 260, INK);
  if (page > 0) iconBtn('prev', mid - (portrait ? 158 : 190), ty, 48, BLUE, () => page--, 'left');
  if (page < 5) iconBtn('nextw', mid + (portrait ? 158 : 190), ty, 48, BLUE, () => page++, 'right');
  const cur = nextLevel();
  for (let i = 0; i < 10; i++) {
    const n = page * 10 + i + 1, nx = mid + (i % 5 - 2) * gap, yy = ny + Math.floor(i / 5) * rowH, st = D.stars[n - 1], open = unlocked(n);
    button('lv' + n, nx - 26, yy - 26, 52, 48, !open ? GREY : n === cur ? ORANGE : BLUE, open ? () => play(makeLevel(n)) : null, g => open ? label(g, String(n), 0, 0, 21, '#fff') : icon(g, 'lock', 0, 0, 24, '#eef3fb'));
    if (st) for (let k = 0; k < 3; k++) icon(ctx, 'star', nx + (k - 1) * 16, yy + 30, 15, k < st ? '#ffc21f' : 'rgba(30,45,85,.45)');
  }
  const py = portrait ? (ny + rowH + 40 + H - sa.b - 100) / 2 : ny + rowH + 82, s = 1 + Math.sin(clock * 4) * .025;
  const pen = portrait ? Math.min(130, (H - ny - rowH - 200) * .5) : 88;
  if (portrait) { drawPenguin(mid, py - 38, pen, 1, D.outfit); } else { drawPenguin(mid - 150, py + 38, pen, 1, D.outfit); drawPenguin(mid + 150, py + 38, pen, 0, D.outfit); }
  const pw = 176 * s, ph = 70 * s;
  button('play', mid - pw / 2, py - ph / 2 + (portrait ? 14 : 0), pw, ph, GREEN, () => play(makeLevel(cur)), g => { icon(g, 'play', -34, 0, 42); label(g, String(cur), 34, 0, 34, '#fff'); });
  const by = H - sa.b - 38, items = [
    ['gift', 'gift', () => { overlay = 'login'; }, loginReady()],
    ['chest', 'chest', () => { overlay = 'offline'; }, offlineCoins() >= 10],
    ['daily', cur > DAILY_FROM ? 'calendar' : 'lock', cur > DAILY_FROM ? () => play(makeDaily(Save.day())) : null, cur > DAILY_FROM && D.daily.day !== Save.day()],
    ['album', 'album', () => { overlay = 'album'; albumPage = page; }, false],
    ['shop', 'shop', () => { overlay = 'shop'; }, false]];
  items.forEach(([id, ic, cb, dot], i) => {
    const bx = mid + (i - 2) * (portrait ? 70 : 78);
    button(id, bx - 29, by - 28, 58, 56, cb ? BLUE : GREY, cb, g => icon(g, ic, 0, 0, 36));
    if (dot) { const r = 9 + Math.sin(clock * 6) * 1.2; circ(ctx, bx + 24, by - 24, r + 2, '#fff'); circ(ctx, bx + 24, by - 24, r, '#e23d4b'); label(ctx, '!', bx + 24, by - 24, 14, '#fff'); }
  });
}

// ---------- play screen ----------
let flakes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: .4 + Math.random() }));
function snow(dt) {
  const rise = world === 4, still = world === 5;
  ctx.fillStyle = ['#fff', '#d8fff2', '#fff', '#e3c8ff', '#ffc27a', '#fff'][world];
  for (const f of flakes) {
    f.y += dt * f.s * (still ? .004 : rise ? -.05 : .055); f.x += Math.sin(clock * .7 + f.s * 9) * dt * .012;
    if (f.y > 1.02) f.y = -.02; if (f.y < -.03) f.y = 1.02;
    ctx.globalAlpha = still ? .3 + .5 * Math.abs(Math.sin(clock + f.x * 30)) : .75;
    const r = f.s * (still ? 1.2 : 2.6), y = still ? f.y * .5 : f.y;
    ctx.beginPath(); ctx.arc(f.x * W, y * H, r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function tracePath() { ctx.beginPath(); for (const p of L.path) ctx.lineTo(p.x, p.y); }
function drawBelt() {
  ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  const e = L.path[L.path.length - 1];
  oval(ctx, e.x, e.y + 6, 50, 36, '#eaf7ff'); oval(ctx, e.x, e.y + 8, 43, 29, '#1d5f96'); oval(ctx, e.x, e.y + 13, 37, 21, '#2f86c4');
  ctx.save(); ctx.translate(0, 7); tracePath(); stroke(ctx, '#7fa9cd', 70); ctx.restore();
  tracePath(); stroke(ctx, '#f2fbff', 70); tracePath(); stroke(ctx, '#a9dcf6', 58);
  ctx.setLineDash([5, 41]); ctx.lineDashOffset = -beltShift; tracePath(); stroke(ctx, 'rgba(255,255,255,.6)', 56); ctx.setLineDash([]);
  tracePath(); stroke(ctx, 'rgba(255,255,255,.25)', 14);
  // hole rim over the belt end
  oval(ctx, e.x, e.y + 8, 40, 26, '#1d5f96'); oval(ctx, e.x, e.y + 12, 34, 19, '#3b95d2');
  ctx.beginPath(); ctx.ellipse(e.x, e.y + 13, 20 + Math.sin(clock * 2) * 4, 9, 0, 0, TAU); stroke(ctx, 'rgba(255,255,255,.4)', 2);
}
const GOAL_ICON = { deliver: 'box', combo: 'flame', rush: 'clock', perfect: 'shield' };
function drawHud() {
  const lv = eng.lv, y = sa.t + 28, x0 = sa.l + 12, x1 = W - sa.r - 12;
  iconBtn('pause', x1 - 24, y + 2, 48, BLUE, pause, 'pause');
  const n = Math.max(eng.maxHearts, eng.hearts), hs = n > 4 ? 23 : 28;
  rr(ctx, x0 - 4, y - 18, n * hs + 10, 36, 18); fill(ctx, 'rgba(20,34,66,.55)');
  for (let i = 0; i < n; i++) icon(ctx, 'heart', x0 + 1 + hs * (i + .5), y + 1, hs - 3, i < eng.hearts ? '#ff4d5e' : 'rgba(255,255,255,.25)');
  // timer
  const left = Math.max(0, Math.ceil(eng.limit - eng.time)), low = left <= 10, tx = portrait ? W / 2 + 28 : x1 - 100;
  rr(ctx, tx - 40, y - 18, 80, 36, 18); fill(ctx, low ? '#e23d4b' : 'rgba(20,34,66,.55)');
  icon(ctx, 'clock', tx - 22, y, 25, low ? '#e23d4b' : '#2f78e0'); label(ctx, String(left), tx + 13, y, 21, '#fff');
  // goal bar
  const bw = portrait ? W - sa.l - sa.r - 48 : Math.min(330, W - 560), bx = W / 2 - bw / 2 + (portrait ? 0 : -10), by = portrait ? y + 44 : y, k = clamp(eng.progress / lv.target, 0, 1);
  rr(ctx, bx, by - 14, bw, 28, 14); fill(ctx, 'rgba(20,34,66,.62)');
  if (k > 0) { rr(ctx, bx + 3, by - 11, Math.max(22, (bw - 6) * k), 22, 11); fill(ctx, grad(ctx, by - 11, by + 11, '#8af07d', '#35b653')); }
  icon(ctx, GOAL_ICON[lv.goal], bx + 3, by, 38, '#e23d4b');
  label(ctx, eng.progress + ' / ' + lv.target, bx + bw / 2 + 8, by, 18, '#fff', 'center', 0, INK);
  if (eng.mult > 1) label(ctx, 'x' + eng.mult, bx + bw - 6, by + 1, 24, '#ffd34d', 'right', 0, INK);
}
function drawPlay(dt) {
  drawBg(world);
  ctx.save();
  if (shake > 0) ctx.translate(Math.sin(clock * 70) * shake * 14, Math.cos(clock * 57) * shake * 9);
  snow(dt);
  const active = drag && drag.moved ? drag.p : selected && eng.parcels.includes(selected) ? selected : null;
  const hover = active && drag && drag.moved ? targetAt(pointer, active) : null;
  L.targets.forEach((t, i) => {
    const m = moods[i]; m.t = Math.max(0, m.t - dt); if (!m.t) m.m = 0;
    const jig = m.m === 2 ? Math.sin(m.t * 45) * 5 : 0, big = hover === i ? 1.09 : 1 + (m.m === 1 ? Math.sin(m.t * 10) * .035 : 0), q = L.q;
    if (hover === i) circ(ctx, t.x, t.y, q * .56, 'rgba(255,255,255,.5)');
    else if (active) { circ(ctx, t.x, t.y, q * .5); ctx.setLineDash([9, 9]); stroke(ctx, 'rgba(255,255,255,.75)', 3); ctx.setLineDash([]); }
    ctx.save(); ctx.translate(t.x + jig, t.y); ctx.scale(big, big); drawHouse(eng.lv.dests[i], 0, 0, q);
    const hop = m.m === 1 ? Math.abs(Math.sin(m.t * 9)) * q * .1 : 0, sq = 1 + Math.sin(clock * 3 + i) * .02;
    drawPenguin(q * .33, q * .47 - hop, q * .42, m.m, D.outfit, 2 - sq, sq); ctx.restore();
  });
  drawBelt();
  if (hasBin()) { const s = 80 * (hover === BIN ? 1.15 : 1); ctx.drawImage(sprite('bin', 80, 80, bin), L.bin.x - s / 2, L.bin.y - s / 2, s, s); }
  if (D.up.helper) { helperHop = Math.max(0, helperHop - dt * 2); drawPenguin(sa.l + 42, H - sa.b - 12 - Math.sin(helperHop * Math.PI) * 26, 62, helperHop ? 1 : 0, 3); const k = 1 - eng.helperT / eng.helperEvery; ctx.beginPath(); ctx.arc(sa.l + 88, H - sa.b - 28, 11, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(k, 0, 1)); stroke(ctx, '#2f78e0', 5); }
  for (const p of eng.parcels.slice().sort((a, b) => a.t - b.t)) if (!p.held) paintParcel(p, dt, p === selected);
  if (eng.slow > 0) icon(ctx, 'snail', L.path[0].x + 80, L.path[0].y - 52, 34);
  for (const f of flyers) {
    f.t += dt * 5; const k = Math.min(1, f.t), z = 1 - k * .55;
    drawParcel(f.p, lerp(f.x, f.to.x, k), lerp(f.y, f.to.y, k) - Math.sin(k * Math.PI) * 34, 64 * z);
    if (f.t >= 1) land(f);
  }
  flyers = flyers.filter(f => f.t < 1);
  const held = eng.parcels.find(p => p.held); if (held) paintParcel(held, dt, true);
  if (!overlay) drawHint();
  ctx.restore();
  if (overlay !== 'win') drawBits(dt);
  if (flash > 0) { flash -= dt; ctx.fillStyle = `rgba(226,61,75,${clamp(flash, 0, 1) * .6})`; ctx.fillRect(0, 0, W, H); }
  drawHud();
  if (banner > 0 && !overlay) {
    banner -= dt; const lv = eng.lv, a = clamp(banner * 3, 0, 1), y = L.path[0].y + (portrait ? 47 : 0), str = { deliver: 'Deliver ' + lv.target, combo: 'Combo ' + lv.target, rush: lv.target + ' in ' + lv.limit + 's', perfect: lv.target + ', no miss!' }[lv.goal];
    ctx.globalAlpha = a; rr(ctx, W / 2 - 125, y - 27, 250, 54, 27); fill(ctx, 'rgba(20,34,66,.82)'); icon(ctx, GOAL_ICON[lv.goal], W / 2 - 94, y, 38, '#e23d4b'); label(ctx, str, W / 2 + 18, y, 24, '#fff', 'center', 180); ctx.globalAlpha = 1;
  }
}
function paintParcel(p, dt, lifted) {
  if (p.back) p.back = Math.max(0, p.back - dt * 5);
  const q = posOf(p), s = 64 * (lifted ? 1.18 : 1);
  if (lifted) { circ(ctx, q.x, q.y, 40, 'rgba(255,255,255,.55)'); circ(ctx, q.x, q.y, 40); stroke(ctx, '#ffd34d', 3); }
  const warn = !p.held && p.t > .8 ? Math.sin(clock * 30) * 2 : 0;
  drawParcel(p, q.x + warn, q.y, s);
  if (p.express > 0) { ctx.beginPath(); ctx.arc(q.x, q.y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * p.express / EXPRESS_TIME); ctx.lineCap = 'round'; stroke(ctx, p.express < 2 ? '#ff2d2d' : '#ff8a1f', 5); }
  if (p.taps) for (let i = 0; i < p.taps; i++) { const x = q.x + (i - (p.taps - 1) / 2) * 13; circ(ctx, x, q.y + 32, 5.5, INK); circ(ctx, x, q.y + 32, 3.8, '#fff'); }
  if (p.kind === 'golden') icon(ctx, 'star', q.x + Math.cos(clock * 3) * 26, q.y + Math.sin(clock * 4) * 22, 11 + Math.sin(clock * 8) * 4, '#fff');
}
function drawHint() {
  if (drag || eng.status !== 'play') return;
  const lv = eng.lv, want = lv.n === 1 ? eng.delivered < 2 && 'normal' : lv.intro && !eng.did[lv.intro] && lv.intro;
  const p = want && eng.parcels.find(o => o.kind === want && o.t > .06);
  if (!p) return;
  const a = posOf(p), k = clock * .7 % 1;
  if (p.taps) { const tap = clock * 2 % 1 < .5; hand(ctx, a.x, a.y + (tap ? 4 : 14), 54, tap); return; }
  const b = targetPos(p.dest), m = clamp((k - .15) / .6, 0, 1), e = m * m * (3 - 2 * m);
  ctx.setLineDash([3, 12]); line(ctx, [a.x, a.y, b.x, b.y], '#fff', 5); ctx.setLineDash([]);
  if (k > .12 && k < .85) { ctx.globalAlpha = .6; drawParcel(p, lerp(a.x, b.x, e), lerp(a.y, b.y, e), 56); ctx.globalAlpha = 1; }
  hand(ctx, lerp(a.x, b.x, e), lerp(a.y, b.y, e) + 6, 56, k > .1 && k < .82);
}
function drawBits(dt) {
  for (const b of bits) { b.t -= dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = clamp(b.t * 3, 0, 1); ctx.fillStyle = b.c; ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); }
  bits = bits.filter(b => b.t > 0);
  for (const t of texts) { t.t -= dt; t.y -= dt * 42; ctx.globalAlpha = clamp(t.t * 2.5, 0, 1); if (t.icon) icon(ctx, t.icon, t.x, t.y, 52, '#ff4d5e'); else label(ctx, t.str, t.x, t.y, t.size, t.c, 'center', 0, INK); }
  texts = texts.filter(t => t.t > 0); ctx.globalAlpha = 1;
}

// ---------- overlays ----------
const OVERLAYS = {
  start() {
    btns.length = 0; ctx.fillStyle = 'rgba(14,26,56,.35)'; ctx.fillRect(0, 0, W, H);
    label(ctx, 'Parcel Penguin Panic', W / 2, H * .3, 40, '#fff', 'center', W - 40, INK);
    const s = 116 + Math.sin(clock * 4) * 6;
    button('start', W / 2 - s / 2, H * .55 - s / 2, s, s, GREEN, () => play(eng.lv), g => icon(g, 'play', 4, 0, 70));
  },
  intro() {
    const k = KINDS[eng.lv.intro], o = panel(320, 300, 'NEW!');
    drawParcel({ kind: eng.lv.intro, c: 1, s: 1, taps: eng.lv.intro === 'fragile' ? 2 : 1 }, W / 2, o.y + 92, 108);
    label(ctx, k.name, W / 2, o.y + 168, 27, INK); label(ctx, k.tip, W / 2, o.y + 198, 18, '#5b6c8f', 'center', 290);
    button('go', W / 2 - 70, o.y + 224, 140, 58, GREEN, () => { overlay = null; }, g => icon(g, 'play', 2, 0, 34));
  },
  pause() {
    const o = panel(310, 210, 'PAUSED'), y = o.y + 82;
    button('resume', W / 2 - 80, y - 36, 160, 64, GREEN, () => { overlay = null; }, g => icon(g, 'play', 2, 0, 40));
    const b = y + 78; iconBtn('home', W / 2 - 82, b, 60, BLUE, leave, 'home'); iconBtn('retry', W / 2, b, 60, ORANGE, () => begin(eng.lv), 'retry'); soundBtn(W / 2 + 82, b, 60);
  },
  win(dt) {
    const r = result, lv = eng.lv; r.t += dt;
    const o = panel(340, 390, lv.daily ? 'DAILY CLEAR!' : 'LEVEL ' + lv.n + ' CLEAR!');
    starRow(W / 2, o.y + 82, 66, r.stars, r.t);
    label(ctx, 'Score ' + eng.score + (r.best ? '  BEST!' : ''), W / 2, o.y + 138, 20, '#5b6c8f');
    const k = clamp((r.t - .5) * 1.6, 0, 1), cy = o.y + 180, cx = W / 2 - (r.gems ? 62 : 0);
    icon(ctx, 'coin', cx - 30, cy, 36); label(ctx, '+' + Math.round(r.coins * k), cx - 6, cy, 27, INK, 'left');
    if (r.gems) { icon(ctx, 'gem', W / 2 + 44, cy, 34); label(ctx, '+' + r.gems, W / 2 + 68, cy, 27, INK, 'left'); }
    const ad = Platform.hasRewarded() && !r.doubled;
    if (r.stamp >= 0) { const s = clamp((r.t - 1.1) * 4, 0, 1); if (s > 0) { const z = 1.6 - s * .6, sx = ad ? W / 2 - 104 : W / 2; ctx.globalAlpha = s; drawStamp(r.stamp, sx, o.y + 252, 72 * z); ctx.globalAlpha = 1; } }
    if (ad) adBtn('x2', r.stamp >= 0 ? W / 2 - 50 : W / 2 - 88, o.y + 222, 176, 58, () => { r.doubled = true; D.coins += r.coins; r.coins *= 2; Sound.play('coin'); }, g => { icon(g, 'coin', -18, 0, 32); label(g, 'x2', 22, 0, 26, '#fff'); });
    const b = o.y + 336; iconBtn('home', W / 2 - 122, b, 60, BLUE, leave, 'home'); iconBtn('retry', W / 2 - 48, b, 60, ORANGE, () => midroll(() => begin(lv)), 'retry');
    if (!lv.daily && lv.n < LEVELS) button('next', W / 2 + 6, b - 32, 146, 64, GREEN, () => midroll(() => begin(makeLevel(lv.n + 1))), g => icon(g, 'play', 2, 0, 40));
  },
  lose() {
    const o = panel(320, 320, eng.why === 'time' ? "TIME'S UP!" : 'OH NO!');
    drawPenguin(W / 2, o.y + 132, 88, 2, D.outfit);
    label(ctx, eng.progress + ' / ' + eng.lv.target, W / 2, o.y + 154, 22, '#5b6c8f');
    if (Platform.hasRewarded() && !eng.revived) adBtn('revive', W / 2 - 95, o.y + 176, 190, 60, () => { eng.revive(); overlay = null; selected = null; Sound.play('gift'); }, g => { label(g, '+1', -20, 0, 27, '#fff'); icon(g, 'heart', 22, 0, 34, '#ff4d5e'); });
    const b = o.y + 278; iconBtn('home', W / 2 - 76, b, 60, BLUE, leave, 'home'); button('again', W / 2 - 30, b - 32, 140, 64, ORANGE, () => begin(eng.lv), g => icon(g, 'retry', 0, 0, 38));
  },
  login() {
    const o = panel(350, 330, 'DAILY GIFT', () => { overlay = null; }), ready = loginReady(), at = ready ? loginDay() : (D.login.streak - 1) % 7;
    LOGIN.forEach(([ic, n], i) => {
      const last = i === 6, r = Math.floor(i / 4), w = last ? 153 : 74, x = o.x + 20 + (i % 4) * 79, y = o.y + 38 + r * 104, done = i < at || (i === at && !ready), now = i === at && ready;
      rr(ctx, x, y, w, 96, 12); fill(ctx, now ? '#ffe08a' : done ? '#cdebd3' : '#e0eaf7'); if (now) { rr(ctx, x, y, w, 96, 12); stroke(ctx, '#ff9a2e', 3); }
      label(ctx, 'Day ' + (i + 1), x + w / 2, y + 15, 14, '#5b6c8f'); icon(ctx, ic, x + w / 2, y + 46, 38); label(ctx, String(n), x + w / 2, y + 80, 18, INK);
      if (done) { circ(ctx, x + w - 14, y + 28, 12, '#35a853'); icon(ctx, 'check', x + w - 14, y + 28, 15); }
    });
    button('claim', W / 2 - 80, o.y + 256, 160, 58, ready ? GREEN : GREY, ready ? () => {
      const [ic, n] = LOGIN[at]; D.login = { day: Save.day(), streak: D.login.day === Save.day() - 1 ? D.login.streak + 1 : 1 };
      D[ic === 'coin' ? 'coins' : 'gems'] += n; Save.write(); Sound.play('gift'); confetti(30);
    } : null, g => icon(g, ready ? 'gift' : 'check', 0, 0, 38));
  },
  offline() {
    const o = panel(320, 290, 'WHILE AWAY', () => { overlay = null; }), n = offlineCoins();
    const take = k => () => { D.coins += offlineCoins() * k; D.offline = 0; Save.write(); Sound.play('coin'); overlay = null; };
    icon(ctx, 'chest', W / 2, o.y + 78, 92); label(ctx, '+' + n, W / 2, o.y + 144, 32, INK);
    rr(ctx, W / 2 - 110, o.y + 170, 220, 16, 8); fill(ctx, '#d3e0f0'); if (D.offline > .1) { rr(ctx, W / 2 - 110, o.y + 170, 220 * D.offline / 8, 16, 8); fill(ctx, '#ff9a2e'); }
    label(ctx, D.offline.toFixed(1) + ' / 8 h', W / 2, o.y + 198, 14, '#5b6c8f');
    const ad = n > 0 && Platform.hasRewarded();
    button('take', W / 2 - (ad ? 140 : 65), o.y + 216, 130, 56, n ? GREEN : GREY, n ? take(1) : null, g => icon(g, n ? 'check' : 'clock', 0, 0, 34, n ? '#fff' : '#8f9db5'));
    if (ad) adBtn('take2', W / 2, o.y + 216, 140, 56, take(2), g => { icon(g, 'coin', -14, 0, 28); label(g, 'x2', 20, 0, 23, '#fff'); });
  },
  album() {
    const o = panel(356, 330, 'STAMPS ' + D.stars.filter(s => s === 3).length + ' / 60', () => { overlay = null; }), w = albumPage;
    label(ctx, WORLDS[w].name, W / 2, o.y + 50, 20, INK);
    if (w > 0) iconBtn('ap', o.x + 34, o.y + 52, 46, BLUE, () => albumPage--, 'left');
    if (w < 5) iconBtn('an', o.x + 322, o.y + 52, 46, BLUE, () => albumPage++, 'right');
    for (let i = 0; i < 10; i++) drawStamp(w * 10 + i, o.x + 44 + (i % 5) * 67, o.y + 126 + Math.floor(i / 5) * 86, 76);
    const n = stampCount(w); starRow(o.x + 92, o.y + 308, 20, 3); label(ctx, '= 1 stamp', o.x + 130, o.y + 306, 14, '#5b6c8f', 'left');
    label(ctx, n + '/10 = +10', o.x + 290, o.y + 306, 15, n === 10 ? '#2f9a4b' : '#5b6c8f', 'right'); icon(ctx, 'gem', o.x + 306, o.y + 305, 22);
  },
  shop() {
    const o = panel(356, 418, 'SHOP', () => { overlay = null; });
    chip('coin', D.coins, o.x + 14, o.y + 46); chip('gem', D.gems, o.x + 128, o.y + 46);
    [['magnet', 0], ['heart', 1]].forEach(([, t]) => button('tab' + t, o.x + 14 + t * 166, o.y + 70, 160, 46, shopTab === t ? ORANGE : GREY, () => { shopTab = t; }, g => t ? (g.save(), g.translate(0, 20), g.scale(.38, .38), penguin(g, 7, 1), g.restore()) : icon(g, 'magnet', 0, 0, 32)));
    shopTab ? outfits(o) : upgrades(o);
    if (!Platform.hasRewarded()) return;
    const today = Save.day(), left = 3 - (D.freeGem.day === today ? D.freeGem.n : 0);
    if (left > 0) adBtn('free', W / 2 - 90, o.y + 356, 180, 48, () => { D.freeGem = { day: today, n: 4 - left }; D.gems += 2; Sound.play('gift'); }, g => { label(g, '+2', -30, 0, 21, '#fff'); icon(g, 'gem', 2, 0, 27); label(g, left + '/3', 42, 0, 15, '#e6d6ff'); });
  }
};
function drawStamp(i, x, y, h) {
  const own = D.stars[i] === 3, w = h * 60 / 74;
  ctx.drawImage(sprite('s' + i + own, 60, 74, g => stamp(g, i, own)), x - w / 2, y - h / 2, w, h);
}
const UP = { slow: ['snail', 'Slow Belt', 90], heart: ['heart', '+1 Heart', 400], magnet: ['magnet', 'Magnet', 150], helper: ['helper', 'Helper', 250] };
function upgrades(o) {
  Object.keys(UP).forEach((k, i) => {
    const [ic, name, base] = UP[k], lv = D.up[k], max = Save.MAX_UP[k], cost = Math.round(base * Math.pow(1.9, lv) / 10) * 10, y = o.y + 128 + i * 57, can = D.coins >= cost;
    rr(ctx, o.x + 14, y, 328, 52, 12); fill(ctx, '#e0eaf7');
    if (ic === 'helper') drawPenguin(o.x + 42, y + 48, 38, 1, 3); else icon(ctx, ic, o.x + 42, y + 26, 36, '#ff4d5e');
    label(ctx, name, o.x + 72, y + 17, 17, INK, 'left');
    for (let j = 0; j < max; j++) { rr(ctx, o.x + 72 + j * 21, y + 32, 17, 9, 4); fill(ctx, j < lv ? '#35b653' : '#b9c8de'); }
    if (lv >= max) icon(ctx, 'check', o.x + 290, y + 26, 28, '#35a853');
    else button('up' + k, o.x + 238, y + 3, 98, 44, can ? GREEN : GREY, can ? () => { D.coins -= cost; D.up[k]++; Save.write(); Sound.play('coin'); } : null, g => { icon(g, 'coin', -28, 0, 24); label(g, String(cost), 14, 0, 18, '#fff', 'center', 56); });
  });
}
function outfits(o) {
  OUTFIT_NAMES.forEach((name, i) => {
    const x = o.x + 14 + (i % 4) * 83, y = o.y + 126 + Math.floor(i / 4) * 114, own = D.owned[i], on = D.outfit === i, cost = OUTFIT_COST[i], can = own || D.gems >= cost;
    rr(ctx, x, y, 79, 108, 12); fill(ctx, on ? '#ffe08a' : '#e0eaf7'); if (on) { rr(ctx, x, y, 79, 108, 12); stroke(ctx, '#ff9a2e', 3); }
    drawPenguin(x + 40, y + 76, 54, on ? 1 : 0, i);
    if (on) icon(ctx, 'check', x + 40, y + 92, 20, '#35a853'); else if (own) label(ctx, name, x + 40, y + 93, 14, INK, 'center', 70);
    else { icon(ctx, 'gem', x + 26, y + 92, 20); label(ctx, String(cost), x + 40, y + 93, 17, can ? INK : '#c03a46', 'left'); }
    if (can && !on) btns.push({ id: 'o' + i, x, y, w: 79, h: 108, cb() { if (!own) { D.gems -= cost; D.owned[i] = true; Sound.play('gift'); } D.outfit = i; Save.write(); } });
  });
}

// ---------- loop ----------
function frame(now) {
  requestAnimationFrame(frame);
  const dt = lastFrame ? Math.min(.05, (now - lastFrame) / 1000) : 0; lastFrame = now; clock += dt;
  if ((saveT += dt) > 15) { saveT = 0; Save.touch(); }
  sync();
  if (playing) { eng.update(dt); if (!eng.waiting) beltShift = (beltShift + dt * L.len / eng.travel * (eng.slow > 0 ? .5 : 1)) % 46; }
  shake = Math.max(0, shake - dt);
  btns = [];
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  if (screen === 'play') { drainEvents(); drawPlay(dt); } else drawHome(dt);
  if (overlay) { OVERLAYS[overlay](dt); if (overlay === 'win' || overlay === 'login') drawBits(dt); }
  if (adBusy) {
    btns.length = 0; ctx.fillStyle = 'rgba(14,26,56,.75)'; ctx.fillRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 26, clock * 5, clock * 5 + 4); ctx.lineCap = 'round'; stroke(ctx, '#fff', 7);
  }
}

Save.load(); D = Save.data; Sound.setMuted(D.mute); resize();
if (D.stars[0] === 0) begin(makeLevel(1), Platform.preroll); else goHome();   // new players land straight in level 1
Platform.loadingFinished();
requestAnimationFrame(frame);
