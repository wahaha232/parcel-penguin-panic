'use strict';
// One interface for every portal: showRewarded(cb), showMidroll(cb), gameplayStart/Stop, loadingFinished.
// showRewarded calls cb(true) only when the reward was earned; showMidroll always calls cb().
const Platform = (() => {
  const MODES = ['none', 'crazygames', 'gamedistribution'];
  const cfg = window.PPP_CONFIG || {}, q = new URLSearchParams(location.search);
  let mode = MODES.includes(cfg.platform) ? cfg.platform : 'none';
  let gameId = cfg.gdGameId || '';
  // URL override is for local testing only: a build configured for a portal ignores it.
  if (mode === 'none' && MODES.includes(q.get('platform'))) { mode = q.get('platform'); gameId = q.get('gameId') || gameId; }

  const P = {
    mode, preroll: false,
    onPause() {}, onResume() {},          // set by main.js
    hasRewarded: () => mode === 'none',
    showRewarded: cb => cb(mode === 'none'),
    showMidroll: cb => cb(),
    // CrazyGames Full Launch: call SDK.game.gameplayStart()/gameplayStop()/loadingStop() from these.
    gameplayStart() {}, gameplayStop() {}, loadingFinished() {}
  };
  if (mode !== 'gamedistribution') return P;

  let ready = false, preloaded = false, busy = null;
  const sdk = () => window.gdsdk && typeof window.gdsdk.showAd === 'function' ? window.gdsdk : null;

  function preload() {
    if (!ready || preloaded || !sdk()) return;
    const retry = () => setTimeout(preload, 30000);
    try { sdk().preloadAd('rewarded').then(() => { preloaded = true; }, retry); } catch (e) { retry(); }
  }

  function show(type, cb) {
    if (busy || !sdk()) return cb(false);
    const ad = busy = { earned: false, settled: false, started: false, done: false };
    ad.finish = () => {
      if (ad.done) return;
      ad.done = true; busy = null; clearTimeout(ad.watchdog);
      P.onResume(); cb(ad.earned);
      if (type) { preloaded = false; preload(); }
    };
    const settle = () => {
      ad.settled = true;
      // WATCH_COMPLETE may land just after the promise settles.
      if (type && !ad.earned) setTimeout(ad.finish, 600); else ad.finish();
    };
    // A blocked ad request may never settle; do not strand the player.
    ad.watchdog = setTimeout(() => { if (!ad.started) ad.finish(); }, 12000);
    try { (type ? sdk().showAd(type) : sdk().showAd()).then(settle, settle); } catch (e) { settle(); }
  }

  P.preroll = true;
  P.hasRewarded = () => preloaded && !!sdk();
  P.showRewarded = cb => show('rewarded', cb);
  P.showMidroll = cb => show('', () => cb());

  window.GD_OPTIONS = {
    gameId,
    onEvent(event) {
      switch (event.name) {
        case 'SDK_READY': ready = true; preload(); break;
        case 'SDK_GAME_PAUSE': if (busy) busy.started = true; P.onPause(); break;
        case 'SDK_GAME_START': P.onResume(); break;
        case 'SDK_REWARDED_WATCH_COMPLETE':
          if (busy) { busy.earned = true; if (busy.settled) busy.finish(); }
          break;
      }
    }
  };
  if (gameId) {
    const s = document.createElement('script');
    s.id = 'gamedistribution-jssdk'; s.async = true;
    s.src = 'https://html5.api.gamedistribution.com/main.min.js';
    document.head.appendChild(s);
  } else console.warn('GameDistribution: set gdGameId in config.js. Ads are off until then.');
  return P;
})();
