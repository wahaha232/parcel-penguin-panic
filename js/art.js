'use strict';
// All artwork is drawn by code. Functions take a 2D context `g` first.
const COLORS = ['#e23d4b', '#2f78e0', '#f5b81c', '#35a853', '#8c4fd8', '#f07818'];
const DARK = ['#a82433', '#1f57ad', '#bf8708', '#23783a', '#6533a6', '#b35408'];
const LIGHT = ['#ffb3b8', '#aecdff', '#ffe597', '#ace3b8', '#d9bffb', '#ffcc9e'];
const INK = '#243352', TAU = Math.PI * 2;

function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function fill(g, c) { g.fillStyle = c; g.fill(); }
function stroke(g, c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
function circ(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, TAU); if (c) fill(g, c); }
function oval(g, x, y, a, b, c, rot) { g.beginPath(); g.ellipse(x, y, a, b, rot || 0, 0, TAU); if (c) fill(g, c); }
function poly(g, pts, c) { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); if (c) fill(g, c); }
function line(g, pts, c, w) { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.lineCap = g.lineJoin = 'round'; stroke(g, c, w); }
function grad(g, y0, y1, ...cs) { const l = g.createLinearGradient(0, y0, 0, y1); cs.forEach((c, i) => l.addColorStop(i / (cs.length - 1), c)); return l; }
function starPath(g, x, y, r, n = 5, k = .48) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
}
function heartPath(g, x, y, r) {
  g.beginPath(); g.moveTo(x, y + r * .9);
  g.bezierCurveTo(x - r * 1.5, y - r * .1, x - r * .8, y - r * 1.15, x, y - r * .4);
  g.bezierCurveTo(x + r * .8, y - r * 1.15, x + r * 1.5, y - r * .1, x, y + r * .9); g.closePath();
}

// 0 heart, 1 star, 2 ring, 3 triangle, 4 diamond, 5 moon
function symbol(g, s, x, y, r, c) {
  g.lineJoin = 'round';
  if (s === 0) { heartPath(g, x, y, r * .95); fill(g, c); }
  else if (s === 1) { starPath(g, x, y + r * .05, r * 1.08, 5, .5); fill(g, c); }
  else if (s === 2) { g.beginPath(); g.arc(x, y, r * .62, 0, TAU); stroke(g, c, r * .46); }
  else if (s === 3) { poly(g, [x, y - r * .8, x + r * .85, y + r * .65, x - r * .85, y + r * .65], c); stroke(g, c, r * .22); }
  else if (s === 4) { poly(g, [x, y - r, x + r * .72, y, x, y + r, x - r * .72, y], c); }
  else { g.beginPath(); g.arc(x, y, r * .92, .333, 4.71); g.arc(x + r * .42, y - r * .3, r * .75, -2.168, .928, true); g.closePath(); fill(g, c); }
}
function badge(g, x, y, r, c, s) {
  circ(g, x, y + r * .1, r * 1.14, 'rgba(20,40,80,.22)'); circ(g, x, y, r * 1.14, '#fff'); circ(g, x, y, r, COLORS[c]);
  symbol(g, s, x, y, r * .62, '#fff');
}

// ---------- characters ----------
const OUTFIT_NAMES = ['Classic', 'Scarf', 'Beanie', 'Postcap', 'Shades', 'Phones', 'Top Hat', 'Crown'];
const OUTFIT_COST = [0, 5, 8, 12, 15, 20, 25, 40];
// Feet at (0,0), about 100 tall. mood: 0 calm, 1 happy, 2 sad
function penguin(g, outfit, mood) {
  oval(g, 0, 0, 30, 6, 'rgba(20,40,80,.2)');
  oval(g, -13, -3, 13, 6, '#f79a1f'); oval(g, 13, -3, 13, 6, '#f79a1f');
  const up = mood === 1 ? -1 : 0;
  g.save(); g.translate(-29, -48); g.rotate(up ? 2.3 : .3); oval(g, 0, 14, 8, 20, '#1d2b49'); g.restore();
  g.save(); g.translate(29, -48); g.rotate(up ? -2.3 : -.3); oval(g, 0, 14, 8, 20, '#1d2b49'); g.restore();
  g.beginPath(); g.moveTo(-34, -30); g.bezierCurveTo(-36, -70, -30, -96, 0, -96); g.bezierCurveTo(30, -96, 36, -70, 34, -30);
  g.bezierCurveTo(33, -4, 18, -2, 0, -2); g.bezierCurveTo(-18, -2, -33, -4, -34, -30); fill(g, grad(g, -96, 0, '#36486f', '#22304f'));
  oval(g, 0, -28, 24, 25, '#fff'); oval(g, -10, -65, 13, 15, '#fff'); oval(g, 10, -65, 13, 15, '#fff');
  oval(g, -20, -55, 5, 3.5, '#ffb0b8'); oval(g, 20, -55, 5, 3.5, '#ffb0b8');
  if (mood === 1) { [-10, 10].forEach(x => { g.beginPath(); g.arc(x, -65, 5, Math.PI, 0); g.lineCap = 'round'; stroke(g, INK, 3); }); }
  else {
    oval(g, -9, -66, 4.4, 5.6, INK); oval(g, 9, -66, 4.4, 5.6, INK); circ(g, -7.6, -68.4, 1.7, '#fff'); circ(g, 10.4, -68.4, 1.7, '#fff');
    if (mood === 2) { line(g, [-17, -76, -6, -73], INK, 2.5); line(g, [17, -76, 6, -73], INK, 2.5); }
  }
  poly(g, [-8, -58, 8, -58, 0, mood === 1 ? -44 : -49], '#f79a1f'); poly(g, [-8, -58, 0, -61, 8, -58], '#ffc04d');
  hat(g, outfit);
}
function hat(g, o) {
  if (o === 1) { rr(g, -30, -48, 60, 11, 5); fill(g, '#e23d4b'); rr(g, 8, -44, 12, 26, 4); fill(g, '#c22c3b'); line(g, [10, -26, 18, -26], '#fff', 2.5); }
  if (o === 2) { g.beginPath(); g.arc(0, -84, 25, Math.PI, 0); g.closePath(); fill(g, '#35a853'); rr(g, -28, -88, 56, 11, 5); fill(g, '#fff'); circ(g, 0, -112, 7, '#fff'); }
  if (o === 3) { rr(g, -25, -106, 50, 20, 8); fill(g, '#2f78e0'); rr(g, -27, -91, 54, 7, 2); fill(g, '#1f57ad'); oval(g, 6, -83, 26, 5, INK); rr(g, -8, -103, 16, 10, 2); fill(g, '#ffd34d'); }
  if (o === 4) { rr(g, -23, -73, 20, 14, 5); fill(g, '#111a2e'); rr(g, 3, -73, 20, 14, 5); fill(g, '#111a2e'); line(g, [-30, -70, 30, -70], '#111a2e', 3); line(g, [-18, -70, -13, -65], '#7fa7e8', 2); line(g, [8, -70, 13, -65], '#7fa7e8', 2); }
  if (o === 5) { g.beginPath(); g.arc(0, -72, 32, Math.PI, 0); stroke(g, '#f07818', 5); rr(g, -39, -76, 13, 22, 6); fill(g, '#f07818'); rr(g, 26, -76, 13, 22, 6); fill(g, '#f07818'); }
  if (o === 6) { oval(g, 0, -90, 32, 5, '#1b1f33'); rr(g, -19, -126, 38, 36, 3); fill(g, '#2a2f4a'); rr(g, -19, -101, 38, 8, 1); fill(g, '#8c4fd8'); }
  if (o === 7) { poly(g, [-22, -88, -26, -114, -12, -101, 0, -119, 12, -101, 26, -114, 22, -88], '#ffcb2e'); line(g, [-21, -90, 21, -90], '#e09d0b', 4); circ(g, 0, -96, 4, '#e23d4b'); circ(g, -13, -94, 2.6, '#2f78e0'); circ(g, 13, -94, 2.6, '#2f78e0'); }
}

// ---------- mailboxes: one building per world, in a 100x100 box ----------
function snowCap(g, x, y, w) { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 4; i++) g.quadraticCurveTo(x + w * (i + .5) / 4, y + 9 + i % 2 * 4, x + w * (i + 1) / 4, y); g.quadraticCurveTo(x + w / 2, y - 12, x, y); fill(g, '#fff'); }
function house(g, w, c, s) {
  const col = COLORS[c], dk = DARK[c], lt = LIGHT[c];
  oval(g, 50, 93, 46, 6, 'rgba(20,40,80,.2)');
  if (w === 0) {
    g.beginPath(); g.moveTo(5, 93); g.bezierCurveTo(4, 28, 28, 16, 50, 16); g.bezierCurveTo(72, 16, 96, 28, 95, 93); g.closePath(); fill(g, grad(g, 16, 93, '#ffffff', lt));
    g.save(); g.clip(); g.strokeStyle = 'rgba(90,130,190,.35)'; g.lineWidth = 1.6;
    for (let y = 30; y < 93; y += 16) { g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(50, y - 7, 100, y); g.stroke(); for (let x = (y / 16 | 0) % 2 * 11; x < 100; x += 22) { g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x, y + 13); g.stroke(); } }
    g.restore();
    g.beginPath(); g.moveTo(28, 93); g.lineTo(28, 78); g.arc(50, 78, 22, Math.PI, 0); g.lineTo(72, 93); g.closePath(); fill(g, col);
    g.beginPath(); g.moveTo(34, 93); g.lineTo(34, 80); g.arc(50, 80, 16, Math.PI, 0); g.lineTo(66, 93); g.closePath(); fill(g, dk);
    badge(g, 50, 38, 21, c, s);
  } else if (w === 1) {
    line(g, [50, 4, 50, 70], '#7a5234', 4); poly(g, [54, 6, 74, 11, 54, 17], col);
    g.beginPath(); g.moveTo(47, 12); g.quadraticCurveTo(4, 34, 10, 66); g.lineTo(90, 66); g.quadraticCurveTo(94, 30, 53, 12); g.closePath(); fill(g, grad(g, 12, 66, '#fff', lt));
    g.beginPath(); g.moveTo(2, 68); g.lineTo(98, 68); g.quadraticCurveTo(92, 93, 76, 93); g.lineTo(24, 93); g.quadraticCurveTo(8, 93, 2, 68); fill(g, grad(g, 68, 93, col, dk));
    line(g, [3, 70, 97, 70], '#fff', 4); [28, 50, 72].forEach(x => circ(g, x, 82, 4, '#fff'));
    badge(g, 50, 42, 20, c, s);
  } else if (w === 2) {
    rr(g, 14, 46, 72, 47, 4); fill(g, '#a9713f');
    for (let y = 55; y < 92; y += 10) line(g, [16, y, 84, y], '#8a5730', 2);
    rr(g, 36, 66, 28, 27, 4); fill(g, dk); rr(g, 40, 72, 20, 5, 2); fill(g, '#fff');
    rr(g, 70, 14, 11, 24, 2); fill(g, '#8d5a4a');
    poly(g, [50, 4, 98, 52, 2, 52], col); snowCap(g, 0, 54, 100); g.beginPath(); g.moveTo(50, 2); g.lineTo(72, 24); g.quadraticCurveTo(60, 20, 50, 25); g.quadraticCurveTo(38, 19, 28, 24); g.closePath(); fill(g, '#fff');
    badge(g, 50, 41, 20, c, s);
  } else if (w === 3) {
    const cr = (x, w2, top, a, b) => { poly(g, [x, top, x + w2, top + 16, x + w2 * .8, 93, x - w2 * .8, 93, x - w2, top + 16], a); poly(g, [x, top, x + w2, top + 16, x + w2 * .8, 93, x + 2, 93], b); line(g, [x, top, x, 90], 'rgba(255,255,255,.55)', 1.5); };
    cr(17, 14, 40, lt, col); cr(84, 14, 34, lt, col); cr(50, 31, 6, lt, col);
    rr(g, 34, 72, 32, 21, 6); fill(g, dk); rr(g, 39, 77, 22, 5, 2); fill(g, '#fff');
    badge(g, 50, 45, 21, c, s);
  } else if (w === 4) {
    [12, 82].forEach(x => { rr(g, x, 26, 7, 50, 2); fill(g, '#7b4a2e'); });
    poly(g, [0, 28, 12, 10, 88, 10, 100, 28], '#5b3a35'); line(g, [2, 28, 98, 28], '#8f5f4c', 4);
    rr(g, 18, 30, 64, 38, 3); fill(g, col); [34, 50, 66].forEach(x => line(g, [x, 60, x, 68], dk, 2));
    g.beginPath(); g.moveTo(4, 70); g.lineTo(96, 70); g.quadraticCurveTo(92, 94, 76, 94); g.lineTo(24, 94); g.quadraticCurveTo(8, 94, 4, 70); fill(g, '#6f6a78');
    oval(g, 50, 71, 46, 7, '#8f8a99'); oval(g, 50, 71, 39, 4.6, '#7be0e6');
    badge(g, 50, 42, 21, c, s);
  } else {
    poly(g, [12, 93, 4, 93, 18, 58, 26, 60], dk); poly(g, [88, 93, 96, 93, 82, 58, 74, 60], dk);
    g.beginPath(); g.moveTo(18, 88); g.bezierCurveTo(12, 40, 30, 14, 50, 3); g.bezierCurveTo(70, 14, 88, 40, 82, 88); g.closePath(); fill(g, grad(g, 0, 90, '#fff', '#cdd6ea'));
    g.save(); g.clip(); g.fillStyle = col; g.fillRect(0, 0, 100, 20); g.fillRect(0, 72, 100, 8); g.restore();
    rr(g, 24, 86, 52, 7, 3); fill(g, '#596785');
    badge(g, 50, 46, 21, c, s);
  }
}

// ---------- parcels: 64x64 box, centre at 32,32 ----------
function parcel(g, p) {
  const col = COLORS[p.c], dk = DARK[p.c], lt = LIGHT[p.c];
  oval(g, 32, 57, 25, 5, 'rgba(20,40,80,.25)');
  if (p.kind === 'stinky') {
    g.save(); g.translate(32, 35); g.rotate(-.12);
    poly(g, [17, 0, 29, -11, 26, 0, 29, 11], '#6f9a36'); oval(g, -2, 0, 23, 14, '#8fbd45'); oval(g, -4, 4, 17, 8, '#c9df8a'); poly(g, [-4, -13, 8, -19, 9, -11], '#6f9a36');
    line(g, [-17, -6, -11, 0], INK, 2.6); line(g, [-11, -6, -17, 0], INK, 2.6); line(g, [-24, 6, -17, 5], INK, 2); g.restore();
    [14, 30, 46].forEach((x, i) => { g.beginPath(); g.moveTo(x, 17 - i % 2 * 3); g.bezierCurveTo(x - 6, 12, x + 6, 8, x, 2); g.lineCap = 'round'; stroke(g, '#a5cf3f', 3); });
    return;
  }
  const gold = p.kind === 'golden', myst = p.kind === 'mystery';
  rr(g, 5, 9, 54, 47, 9); fill(g, gold ? '#c98a00' : dk);
  rr(g, 5, 7, 54, 44, 9); fill(g, gold ? grad(g, 7, 51, '#fff0a0', '#ffc21f') : myst ? '#4b3a86' : col);
  if (myst) { g.save(); g.clip(); ['#ff6fa5', '#ffd34d', '#5fd6e8'].forEach((c, i) => { g.fillStyle = c; g.fillRect(8 + i * 18, 7, 9, 46); }); g.restore(); }
  else { g.fillStyle = gold ? '#fff6c9' : lt; g.fillRect(27, 7, 10, 44); }
  rr(g, 9, 9.5, 46, 5, 3); fill(g, 'rgba(255,255,255,.35)');
  circ(g, 32, 30, 17, '#fff'); symbol(g, p.s, 32, 30, 12, col);
  if (gold) { circ(g, 32, 30, 17); stroke(g, '#e09d0b', 2.5); }
  if (myst) { circ(g, 51, 13, 10, '#fff'); circ(g, 51, 13, 8.5, '#8c4fd8'); label(g, '?', 51, 13.5, 14, '#fff'); }
  if (p.kind === 'express') { circ(g, 51, 13, 10, '#fff'); circ(g, 51, 13, 8.5, '#ff5a1f'); poly(g, [53, 6, 46, 14.5, 50.5, 14.5, 49, 20.5, 56, 11.5, 51.5, 11.5], '#fff'); }
  if (p.kind === 'fragile') {
    circ(g, 51, 13, 10, '#fff'); circ(g, 51, 13, 8.5, '#e23d4b');
    g.beginPath(); g.moveTo(46.5, 7.5); g.lineTo(55.5, 7.5); g.quadraticCurveTo(55.5, 14, 51, 14.4); g.quadraticCurveTo(46.5, 14, 46.5, 7.5); fill(g, '#fff'); line(g, [51, 14, 51, 18, 48, 18.5, 54, 18.5], '#fff', 1.6);
    if (p.taps) {
      rr(g, 3, 5, 58, 50, 11); fill(g, 'rgba(214,240,255,.22)');
      for (let y = 12; y < 54; y += 10) for (let x = 10; x < 60; x += 11) { circ(g, x, y, 4); stroke(g, 'rgba(255,255,255,.75)', 1.2); }
    }
  }
  if (p.kind === 'frozen' && p.taps) {
    rr(g, 0, 1, 64, 58, 8); fill(g, 'rgba(150,220,255,.4)'); stroke(g, '#e9faff', 3);
    line(g, [9, 20, 20, 8], '#fff', 4); line(g, [9, 32, 32, 8], 'rgba(255,255,255,.7)', 2.5); line(g, [44, 58, 50, 46, 60, 42], 'rgba(255,255,255,.8)', 2);
  }
}
function bin(g) {   // 80x80
  oval(g, 40, 75, 28, 5, 'rgba(20,40,80,.25)');
  poly(g, [14, 24, 66, 24, 60, 75, 20, 75], '#3fa564'); poly(g, [50, 24, 66, 24, 60, 75, 48, 75], '#318a51');
  rr(g, 9, 15, 62, 11, 5); fill(g, '#55c27d'); rr(g, 30, 8, 20, 9, 4); fill(g, '#318a51');
  g.save(); g.translate(40, 50); for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); line(g, [-9, 9, 6, 9], '#fff', 4); poly(g, [4, 3, 13, 9, 4, 15], '#fff'); } g.restore();
}

// ---------- text and icons ----------
const FONT = '"Trebuchet MS","Segoe UI",system-ui,sans-serif';
function label(g, str, x, y, size, c, align, max, outline) {
  g.font = `900 ${size}px ${FONT}`; g.textAlign = align || 'center'; g.textBaseline = 'middle';
  if (max) { const w = g.measureText(str).width; if (w > max) { size *= max / w; g.font = `900 ${size}px ${FONT}`; } }
  if (outline) { g.lineJoin = 'round'; g.lineWidth = size * .24; g.strokeStyle = outline; g.strokeText(str, x, y + size * .04); }
  g.fillStyle = c; g.fillText(str, x, y + size * .04);
}
// Icons live in a 24x24 box centred on x,y and are scaled to size s.
const ICONS = {
  play: (g, c) => { poly(g, [-6, -9, 10, 0, -6, 9], c); g.lineJoin = 'round'; stroke(g, c, 3); },
  next: (g, c) => { poly(g, [-9, -7, 1, 0, -9, 7], c); poly(g, [1, -7, 11, 0, 1, 7], c); },
  pause: (g, c) => { rr(g, -8, -9, 6, 18, 2); fill(g, c); rr(g, 2, -9, 6, 18, 2); fill(g, c); },
  left: (g, c) => line(g, [4, -8, -5, 0, 4, 8], c, 4.5),
  right: (g, c) => line(g, [-4, -8, 5, 0, -4, 8], c, 4.5),
  close: (g, c) => { line(g, [-7, -7, 7, 7], c, 4.5); line(g, [7, -7, -7, 7], c, 4.5); },
  check: (g, c) => line(g, [-8, 0, -2, 7, 9, -7], c, 4.5),
  retry: (g, c) => { g.beginPath(); g.arc(0, 1, 7.5, -.6, 4.2); g.lineCap = 'round'; stroke(g, c, 3.8); poly(g, [1, -11, 11, -9, 7, 1], c); },
  home: (g, c) => { poly(g, [0, -11, 12, 0, -12, 0], c); rr(g, -8, -2, 16, 12, 2); fill(g, c); rr(g, -2.5, 3, 5, 7, 1); fill(g, 'rgba(0,0,0,.35)'); },
  sound: (g, c) => { poly(g, [-11, -4, -6, -4, 0, -10, 0, 10, -6, 4, -11, 4], c); g.lineCap = 'round'; g.beginPath(); g.arc(1, 0, 5, -.9, .9); stroke(g, c, 2.6); g.beginPath(); g.arc(1, 0, 9.5, -.9, .9); stroke(g, c, 2.6); },
  mute: (g, c) => { poly(g, [-11, -4, -6, -4, 0, -10, 0, 10, -6, 4, -11, 4], c); line(g, [4, -4, 11, 4], c, 2.8); line(g, [11, -4, 4, 4], c, 2.8); },
  lock: (g, c) => { g.beginPath(); g.arc(0, -3, 5, Math.PI, 0); stroke(g, c, 3); rr(g, -8, -3, 16, 12, 3); fill(g, c); },
  video: (g, c) => { rr(g, -12, -8, 24, 16, 4); fill(g, c); poly(g, [-3, -5, 6, 0, -3, 5], '#7443b8'); },
  heart: (g, c) => { heartPath(g, 0, 0, 10); fill(g, c); oval(g, -4.5, -4, 2.6, 1.7, 'rgba(255,255,255,.75)', -.6); },
  star: (g, c) => { starPath(g, 0, 1, 11); g.lineJoin = 'round'; fill(g, c); stroke(g, c, 2); },
  coin: g => { circ(g, 0, 0, 11, '#d98e04'); circ(g, 0, -.8, 10, '#ffcb2e'); circ(g, 0, -.8, 7); stroke(g, '#e6a412', 1.8); starPath(g, 0, -.4, 4.6); fill(g, '#fff3b8'); },
  gem: g => { poly(g, [-11, -4, -6, -10, 6, -10, 11, -4, 0, 11], '#22b7e6'); poly(g, [-5, -4, 0, -10, 5, -4, 0, 11], '#8be9ff'); line(g, [-11, -4, 11, -4], 'rgba(255,255,255,.8)', 1.4); },
  gift: g => { rr(g, -10, -3, 20, 13, 2); fill(g, '#e23d4b'); rr(g, -12, -7, 24, 6, 2); fill(g, '#ff6470'); g.fillStyle = '#ffd34d'; g.fillRect(-2.5, -7, 5, 17); oval(g, -4.5, -9, 4.5, 2.6, '#ffd34d', .5); oval(g, 4.5, -9, 4.5, 2.6, '#ffd34d', -.5); },
  chest: g => { rr(g, -11, -8, 22, 17, 5); fill(g, '#8a5328'); rr(g, -11, 0, 22, 9, 2); fill(g, '#b06f38'); line(g, [-11, 0, 11, 0], '#ffcb2e', 2.4); rr(g, -3, -3, 6, 7, 1.5); fill(g, '#ffcb2e'); },
  album: g => { rr(g, -10, -11, 20, 22, 3); fill(g, '#2f78e0'); rr(g, -6, -11, 16, 22, 2); fill(g, '#5f9df5'); rr(g, -2, -7, 9, 11, 1); fill(g, '#fff'); heartPath(g, 2.5, -1.5, 3); fill(g, '#e23d4b'); },
  shop: g => { rr(g, -10, -3, 20, 13, 2); fill(g, '#fff0d2'); rr(g, -3, 2, 6, 8, 1); fill(g, '#8a5328'); for (let i = 0; i < 4; i++) { rr(g, -12 + i * 6, -10, 6, 9, 2.5); fill(g, i % 2 ? '#fff' : '#e23d4b'); } },
  calendar: g => { rr(g, -10, -9, 20, 19, 3); fill(g, '#fff'); rr(g, -10, -9, 20, 7, 3); fill(g, '#e23d4b'); line(g, [-5, -11, -5, -7], INK, 2.4); line(g, [5, -11, 5, -7], INK, 2.4); starPath(g, 0, 4, 5.2); fill(g, '#f5b81c'); },
  clock: (g, c) => { circ(g, 0, 0, 10, '#fff'); circ(g, 0, 0, 10); stroke(g, c, 3); line(g, [0, -5, 0, 0, 4, 2.5], c, 2.6); },
  flame: g => { g.beginPath(); g.moveTo(0, -12); g.bezierCurveTo(10, -3, 10, 10, 0, 11); g.bezierCurveTo(-10, 10, -9, 0, -4, -3); g.bezierCurveTo(-3, 0, 1, -4, 0, -12); fill(g, '#ff6a1f'); g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(6, 4, 5, 10, 0, 10); g.bezierCurveTo(-5, 10, -5, 5, 0, -1); fill(g, '#ffd34d'); },
  shield: g => { g.beginPath(); g.moveTo(0, -11); g.lineTo(10, -7); g.quadraticCurveTo(10, 7, 0, 11); g.quadraticCurveTo(-10, 7, -10, -7); g.closePath(); fill(g, '#35a853'); line(g, [-4.5, 0, -1, 4, 5, -4], '#fff', 3); },
  box: g => { rr(g, -10, -9, 20, 18, 3); fill(g, '#c98b4e'); g.fillStyle = '#f3d6a8'; g.fillRect(-2.5, -9, 5, 18); line(g, [-9, -3.5, 9, -3.5], '#a56c35', 1.5); },
  snail: g => { rr(g, -11, 4, 22, 5, 2.5); fill(g, '#f3b27a'); line(g, [9, 5, 10, -5], '#f3b27a', 3); circ(g, -2, -1, 8, '#8c4fd8'); circ(g, -2, -1, 4); stroke(g, '#d9bffb', 2.2); },
  magnet: g => { g.beginPath(); g.arc(0, -1, 7.5, Math.PI, 0, true); g.lineCap = 'butt'; stroke(g, '#e23d4b', 6); g.fillStyle = '#e23d4b'; g.fillRect(-10.5, -6, 6, 6); g.fillRect(4.5, -6, 6, 6); g.fillStyle = '#dfe6f2'; g.fillRect(-10.5, -11, 6, 5); g.fillRect(4.5, -11, 6, 5); },
  fish: g => { poly(g, [6, 0, 12, -6, 12, 6], '#2f78e0'); oval(g, -1, 0, 10, 6, '#5f9df5'); circ(g, -6, -1, 1.5, INK); }
};
function icon(g, name, x, y, s, c) { g.save(); g.translate(x, y); g.scale(s / 24, s / 24); ICONS[name](g, c || '#fff'); g.restore(); }
function hand(g, x, y, s, press) {
  g.save(); g.translate(x, y); g.scale(s / 60, s / 60); g.rotate(-.25);
  if (press) { circ(g, 0, 0, 16); stroke(g, 'rgba(255,255,255,.9)', 4); }
  const shape = () => { rr(g, -7, -2, 14, 42, 7); }, palm = () => { rr(g, -9, 24, 38, 34, 13); };
  g.lineJoin = 'round'; shape(); stroke(g, INK, 6); palm(); stroke(g, INK, 6); rr(g, -21, 28, 22, 12, 6); stroke(g, INK, 6);
  shape(); fill(g, '#fff'); palm(); fill(g, '#fff'); rr(g, -21, 28, 22, 12, 6); fill(g, '#fff'); line(g, [9, 27, 9, 36], '#c5d0e2', 2); line(g, [18, 28, 18, 36], '#c5d0e2', 2);
  g.restore();
}

// ---------- backgrounds ----------
const SKY = [['#5db8f0', '#bfe6fb', '#eef9ff'], ['#10214f', '#1f5077', '#4ba39b'], ['#7fb2dd', '#cfe3f0', '#f8f3ea'], ['#24184f', '#4a3490', '#7a63c4'], ['#4b2145', '#b04a4a', '#f5a262'], ['#070b22', '#141b42', '#2c376f']];
const GROUND = [['#ffffff', '#cfe9f8'], ['#c5e6ef', '#8fc3d6'], ['#ffffff', '#d5e6ef'], ['#a08ee0', '#6d58b8'], ['#8a5a57', '#5e3a40'], ['#c3cbdf', '#8d97b5']];
function hills(g, W, y, amp, n, seed, c, H) {
  g.beginPath(); g.moveTo(0, H); g.lineTo(0, y);
  for (let i = 0; i < n; i++) g.quadraticCurveTo(W * (i + .5) / n, y - amp * (.5 + Math.abs(Math.sin(seed + i * 2.3))), W * (i + 1) / n, y);
  g.lineTo(W, H); g.closePath(); fill(g, c);
}
function pine(g, x, y, s, c) { rr(g, x - s * .05, y - s * .12, s * .1, s * .14, 1); fill(g, '#6d4a33'); for (let i = 0; i < 3; i++) { const w = s * (.34 - i * .08), t = y - s * (.12 + i * .24); poly(g, [x, t - s * .38, x + w, t, x - w, t], c); poly(g, [x, t - s * .38, x + w * .42, t - s * .22, x, t - s * .26, x - w * .42, t - s * .22], '#fff'); } }
function background(g, w, W, H) {
  const r = mulberry32(w * 97 + 5), hz = H * .5;
  g.fillStyle = grad(g, 0, H * .65, ...SKY[w]); g.fillRect(0, 0, W, H);
  if (w === 1 || w === 5) for (let i = 0; i < 90; i++) circ(g, r() * W, r() * hz * 1.1, .5 + r() * 1.3, `rgba(255,255,255,${.3 + r() * .6})`);
  if (w === 0) {
    circ(g, W * .84, H * .15, H * .16, 'rgba(255,255,255,.25)'); circ(g, W * .84, H * .15, H * .075, '#fff6cf');
    for (let i = 0; i < 4; i++) { const x = W * (.1 + i * .25), y = H * (.1 + r() * .12); oval(g, x, y, 46, 11, 'rgba(255,255,255,.75)'); oval(g, x - 8, y - 8, 22, 13, 'rgba(255,255,255,.75)'); }
    for (let i = 0; i < 6; i++) { const x = W * i / 5, h = H * (.14 + r() * .16), b = H * .16; poly(g, [x - b, hz + 20, x, hz - h, x + b, hz + 20], '#9ccdec'); poly(g, [x, hz - h, x + b * .34, hz - h * .62, x + 3, hz - h * .7, x - b * .34, hz - h * .62], '#fff'); }
  } else if (w === 1) {
    ['rgba(90,255,190,.30)', 'rgba(120,200,255,.26)', 'rgba(200,130,255,.24)'].forEach((c, k) => {
      const y = H * (.12 + k * .09); g.beginPath(); g.moveTo(0, y);
      for (let i = 0; i <= 20; i++) g.lineTo(W * i / 20, y + Math.sin(i * .7 + k * 2) * H * .05);
      for (let i = 20; i >= 0; i--) g.lineTo(W * i / 20, y + H * .15 + Math.sin(i * .7 + k * 2 + .5) * H * .05);
      g.closePath(); fill(g, c);
    });
    hills(g, W, hz - 6, H * .1, 5, 2, '#16375c', H); g.fillStyle = grad(g, hz - 8, H * .66, '#2c7391', '#59a9b8'); g.fillRect(0, hz - 8, W, H * .2);
    for (let i = 0; i < 9; i++) { const x = r() * W, y = hz + 4 + r() * H * .07; poly(g, [x - 24, y, x + 24, y, x + 15, y + 5, x - 17, y + 5], '#d9f3f8'); }
  } else if (w === 2) {
    hills(g, W, hz - 5, H * .16, 4, 1, '#b4cfe0', H);
    for (let i = 0; i < 16; i++) pine(g, W * (i + r() * .6) / 15, hz + 12, H * (.18 + r() * .12), '#7ba79a');
    for (let i = 0; i < 9; i++) pine(g, W * (i + r() * .7) / 8, hz + 36, H * (.24 + r() * .16), '#3f7d68');
  } else if (w === 3) {
    hills(g, W, hz, H * .22, 5, 4, '#35256f', H);
    for (let i = 0; i < 12; i++) { const x = W * i / 11, h = H * (.06 + r() * .13); poly(g, [x - W * .05, 0, x + W * .05, 0, x, h], '#1b113f'); }
    for (let i = 0; i < 15; i++) { const x = r() * W, h = H * (.08 + r() * .2), b = 7 + r() * 13, c = ['#79e5f7', '#e08cf5', '#9a8bff'][i % 3]; poly(g, [x, hz - h + 30, x + b, hz - h + 44, x + b * .7, hz + 34, x - b * .7, hz + 34, x - b, hz - h + 44], c); poly(g, [x, hz - h + 30, x + b, hz - h + 44, x + b * .7, hz + 34, x, hz + 34], 'rgba(30,10,80,.28)'); }
  } else if (w === 4) {
    const v = (x, b, h) => { poly(g, [x - b, hz + 30, x - b * .2, hz - h, x + b * .2, hz - h, x + b, hz + 30], '#5a3040'); g.beginPath(); g.moveTo(x - b * .2, hz - h); g.lineTo(x + b * .2, hz - h); g.lineTo(x + b * .28, hz - h * .5); g.lineTo(x + b * .1, hz - h * .7); g.lineTo(x, hz - h * .28); g.lineTo(x - b * .1, hz - h * .68); g.lineTo(x - b * .25, hz - h * .58); g.closePath(); fill(g, '#ff8a2a'); oval(g, x, hz - h, b * .2, 4, '#ffd76b'); };
    circ(g, W * .5, hz - H * .3, H * .15, 'rgba(255,190,90,.25)'); const m = Math.min(H, W * 1.1); v(W * .5, m * .42, m * .3); v(W * .1, m * .24, m * .15); v(W * .92, m * .28, m * .18);
    hills(g, W, hz + 14, H * .04, 7, 2, '#74424a', H);
  } else {
    const ex = W * .82, ey = H * .19, er = H * .1; circ(g, ex, ey, er * 1.2, 'rgba(110,180,255,.18)'); circ(g, ex, ey, er, '#3f8fe8');
    g.save(); circ(g, ex, ey, er); g.clip(); oval(g, ex - er * .4, ey - er * .3, er * .5, er * .35, '#5cc97b', .4); oval(g, ex + er * .4, ey + er * .4, er * .45, er * .3, '#5cc97b', -.5); oval(g, ex, ey - er * .95, er * .6, er * .22, '#fff'); circ(g, ex + er * .5, ey + er * .2, er * 1.25); g.globalCompositeOperation = 'source-over'; g.restore();
    hills(g, W, hz + 10, H * .1, 4, 3, '#6c769b', H);
  }
  hills(g, W, hz + H * .05, H * .035, 3, w, GROUND[w][0], H);
  g.fillStyle = grad(g, hz + H * .05, H, ...GROUND[w]); g.fillRect(0, hz + H * .05, W, H);
  if (w === 5) for (let i = 0; i < 16; i++) { const x = r() * W, y = hz + H * (.1 + r() * .4), a = 10 + r() * 24; oval(g, x, y, a, a * .32, '#8f99b8'); oval(g, x, y + 2, a * .86, a * .24, '#a9b2cc'); }
  else if (w === 4) for (let i = 0; i < 18; i++) oval(g, r() * W, hz + H * (.1 + r() * .4), 6 + r() * 16, 3 + r() * 5, 'rgba(50,25,35,.3)');
  else for (let i = 0; i < 26; i++) oval(g, r() * W, hz + H * (.09 + r() * .41), 10 + r() * 34, 1.5 + r() * 2, 'rgba(255,255,255,.55)');
}

// ---------- stamps: 60x74 ----------
const MOTIFS = ['penguin', 'house', 'parcel', 'fish', 'flake', 'star', 'tree', 'gem', 'heart', 'moon'];
function stamp(g, i, owned) {
  const w = Math.floor(i / 10), k = i % 10, c = (w + k) % 6;
  g.fillStyle = owned ? '#fff' : 'rgba(36,51,82,.12)'; g.fillRect(2, 2, 56, 70);
  if (!owned) { label(g, String(i + 1), 30, 32, 17, 'rgba(36,51,82,.45)'); [18, 30, 42].forEach(x => icon(g, 'star', x, 54, 10, 'rgba(36,51,82,.3)')); return; }
  g.save(); g.globalCompositeOperation = 'destination-out';
  for (let x = 2; x <= 58; x += 7) { circ(g, x, 2, 2.1, '#000'); circ(g, x, 72, 2.1, '#000'); }
  for (let y = 2; y <= 72; y += 7) { circ(g, 2, y, 2.1, '#000'); circ(g, 58, y, 2.1, '#000'); }
  g.restore();
  g.save(); rr(g, 7, 7, 46, 60, 2); g.clip(); g.fillStyle = grad(g, 7, 67, ...SKY[w]); g.fillRect(7, 7, 46, 60); oval(g, 30, 66, 34, 14, GROUND[w][0]);
  g.translate(30, 36);
  switch (MOTIFS[k]) {
    case 'penguin': g.translate(0, 22); g.scale(.42, .42); penguin(g, w + 1, 1); break;
    case 'house': g.scale(.42, .42); g.translate(-50, -46); house(g, w, c, c); break;
    case 'parcel': g.scale(.62, .62); g.translate(-32, -28); parcel(g, { c, s: c, kind: ['express', 'fragile', 'frozen', 'golden', 'normal', 'mystery'][w], taps: 0 }); break;
    case 'fish': icon(g, 'fish', 0, 0, 38); break;
    case 'flake': for (let a = 0; a < 6; a++) { g.rotate(TAU / 6); line(g, [0, 0, 0, -17], '#fff', 3); line(g, [-5, -15, 0, -10, 5, -15], '#fff', 2.4); } break;
    case 'star': icon(g, 'star', 0, 0, 36, '#ffcb2e'); break;
    case 'tree': pine(g, 0, 21, 44, COLORS[3]); break;
    case 'gem': icon(g, 'gem', 0, 0, 34); break;
    case 'heart': icon(g, 'heart', 0, 0, 36, COLORS[c === 1 ? 0 : c]); break;
    default: symbol(g, 5, 0, 0, 16, '#fff3b8');
  }
  g.restore();
  label(g, (i + 1) + 'c', 47, 60, 11, '#fff', 'right', 0, INK);
}
