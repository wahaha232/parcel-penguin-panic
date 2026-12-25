'use strict';
const Sound = (() => {
  let ac = null, master, music, noiseBuf, step = 0, nextT = 0, world = 0, muted = false, halted = false;
  // 8 bars, semitones from C. Each bar is a triad; the tune has one slot per eighth note.
  const CHORDS = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14], [0, 4, 7], [4, 7, 11], [5, 9, 12], [7, 11, 14]];
  const TUNE = '7.4.0.4.|9.7.4...|c.9.5.9.|b.7.2...|7.4.7.c.|b.7.4...|9.c.9.5.|7.2.b...'.replace(/\|/g, '');
  const NOTE = { 0: 12, 2: 14, 4: 16, 5: 17, 7: 19, 9: 21, b: 23, c: 24 };
  const KEYSHIFT = [0, 2, -3, -5, 3, -2], BPM = [116, 108, 112, 100, 124, 96];
  const hz = n => 261.63 * Math.pow(2, n / 12);

  function tone(f, t, dur, type, vol, out, slide) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + .008);
    g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g).connect(out || master); o.start(t); o.stop(t + dur + .02);
  }
  function noise(t, dur, freq, vol, out) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f).connect(g).connect(out || master); s.start(t, Math.random() * .4, dur);
  }
  function schedule() {
    if (!ac || ac.state !== 'running') return;
    if (nextT < ac.currentTime) nextT = ac.currentTime + .05;
    while (nextT < ac.currentTime + .25) {
      const i = step % 64, bar = i >> 3, b = i & 7, k = KEYSHIFT[world], ch = CHORDS[bar], n = NOTE[TUNE[i]];
      if (b % 4 === 0) tone(hz(ch[0] - 24 + k), nextT, .5, 'triangle', .3, music);
      if (b % 2 === 1) tone(hz(ch[(b >> 1) % 3] + k), nextT, .22, 'triangle', .11, music);
      if (n !== undefined) tone(hz(n + k), nextT, .5, 'sine', .17, music);
      if (b % 2 === 0) noise(nextT, .06, 7500, b % 4 ? .1 : .05, music);
      step++; nextT += 30 / BPM[world];
    }
  }
  const SFX = {
    ui: t => tone(660, t, .08, 'triangle', .25),
    pick: t => tone(420, t, .09, 'sine', .3, null, 620),
    ok: (t, n) => { const k = Math.min(n, 15); tone(hz(12 + k), t, .14, 'triangle', .32); tone(hz(19 + k), t + .06, .2, 'sine', .28); },
    wrong: t => { tone(190, t, .28, 'sawtooth', .18, null, 90); tone(140, t + .05, .28, 'square', .1, null, 70); },
    miss: t => { noise(t, .35, 700, .7); tone(320, t, .3, 'sine', .25, null, 80); },
    tap: t => { noise(t, .08, 4200, .5); tone(1400, t, .1, 'sine', .15); },
    combo: t => [0, 4, 7, 12].forEach((n, i) => tone(hz(12 + n), t + i * .055, .2, 'square', .09)),
    gift: t => [7, 12, 16, 19].forEach((n, i) => tone(hz(12 + n), t + i * .07, .25, 'sine', .25)),
    coin: t => { tone(988, t, .07, 'square', .1); tone(1319, t + .07, .25, 'square', .1); },
    win: t => [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone(hz(12 + n), t + i * .1, .3, 'triangle', .3)),
    lose: t => [7, 4, 0, -5].forEach((n, i) => tone(hz(n), t + i * .16, .35, 'triangle', .3))
  };
  function apply() {
    if (!ac) return;
    master.gain.value = muted ? 0 : .8;
    if (halted) { if (ac.state === 'running') ac.suspend().catch(() => {}); }
    else if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  return {
    // Call from a real user gesture only. Also revives audio that iOS interrupted.
    unlock() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!ac && AC) {
        ac = new AC();
        const comp = ac.createDynamicsCompressor();
        master = ac.createGain(); music = ac.createGain(); music.gain.value = .5;
        music.connect(master); master.connect(comp).connect(ac.destination);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        setInterval(schedule, 60);
      }
      apply();
    },
    play(name, arg) { if (ac && ac.state === 'running' && !muted) SFX[name](ac.currentTime + .005, arg || 0); },
    setMuted(v) { muted = v; apply(); },
    halt(v) { if (v !== halted) { halted = v; apply(); } },
    setWorld(w) { world = w; },
    get state() { return { ac: ac ? ac.state : 'none', muted, halted, gain: master ? master.gain.value : 0 }; }
  };
})();
