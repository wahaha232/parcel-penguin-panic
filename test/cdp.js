'use strict';
// Minimal static server + Chrome DevTools driver. No dependencies (Node 22+).
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
exports.serve = () => new Promise(res => {
  const s = http.createServer((q, r) => {
    const f = path.normalize(path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
  }).listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
});
const BIN = {
  chrome: ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'],
  edge: ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/microsoft-edge']
};
exports.launch = async (name = 'chrome', ...flags) => {
  const exe = BIN[name].find(fs.existsSync);
  if (!exe) throw new Error(name + ' not installed');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppp-'));
  const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--no-sandbox', '--mute-audio', ...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise((res, rej) => { let b = ''; proc.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) res(m[0]); }); proc.on('exit', () => rej(new Error('browser exited: ' + b))); });
  const base = ws.replace(/^ws/, 'http').replace(/\/devtools.*/, '');
  return {
    async page() {
      const t = await (await fetch(base + '/json/new?about:blank', { method: 'PUT' })).json(), sock = new WebSocket(t.webSocketDebuggerUrl);
      await new Promise(r => { sock.onopen = r; });
      let id = 0; const wait = new Map(), problems = [], hooks = [];
      sock.onmessage = m => {
        const d = JSON.parse(m.data);
        if (d.id) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w[1](new Error(d.error.message)) : w[0](d.result); return; }
        if (d.method === 'Runtime.exceptionThrown') problems.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
        if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(d.params.type)) problems.push(d.params.type + ': ' + d.params.args.map(a => a.value ?? a.description).join(' '));
        if (d.method === 'Log.entryAdded' && ['error', 'warning'].includes(d.params.entry.level)) problems.push('log ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
        hooks.forEach(h => h(d));
      };
      const send = (method, params = {}) => new Promise((a, b) => { wait.set(++id, [a, b]); sock.send(JSON.stringify({ id, method, params })); });
      for (const d of ['Page', 'Runtime', 'Log', 'Network']) await send(d + '.enable');
      const P = {
        send, problems, hooks,
        size: (w, h, touch, dpr = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: !!touch }).then(() => send('Emulation.setTouchEmulationEnabled', { enabled: !!touch })),
        go: url => new Promise(r => { const h = d => { if (d.method === 'Page.loadEventFired') { hooks.splice(hooks.indexOf(h), 1); setTimeout(r, 250); } }; hooks.push(h); send('Page.navigate', { url }); }),
        async ev(js) { const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true, userGesture: false }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
        async shot(f) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); },
        async drag(a, b, touch) {
          const mid = k => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }), T = (type, p) => send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] }), M = (type, p) => send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
          await (touch ? T('touchStart', a) : M('mousePressed', a));
          for (const k of [.3, .7, 1]) await (touch ? T('touchMove', mid(k)) : M('mouseMoved', mid(k)));
          await (touch ? T('touchEnd') : M('mouseReleased', b));
        },
        async tap(a, touch) {
          if (touch) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
          else for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: a.x, y: a.y, button: 'left', clickCount: 1 });
        }
      };
      return P;
    },
    close: () => new Promise(r => { proc.on('exit', r); proc.kill(); })
  };
};
exports.sleep = ms => new Promise(r => setTimeout(r, ms));
