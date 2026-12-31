// Test helpers: serves the app and runs the real Drive script against an in-memory fake Drive.
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const { chromium } = require(process.env.PW || 'playwright');
const APP = path.join(__dirname, '../app');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
function fakeDrive(key) {
  const files = new Map(), props = {}; let n = 0;
  const mkFile = (name, text, folder) => { const f = { id: 'f' + ++n, name, text, folder, trashed: false }; files.set(f.id, f); return api(f); };
  const api = f => ({ getId: () => f.id, getName: () => f.name, isTrashed: () => f.trashed || (f.folder && files.get(f.folder).trashed), setContent: t => { f.text = t; }, getBlob: () => ({ getDataAsString: () => f.text }),
    createFile: (name, text) => mkFile(name, text, f.id), getFiles: () => { const l = [...files.values()].filter(x => x.folder === f.id && !x.trashed); return { hasNext: () => l.length > 0, next: () => api(l.shift()) }; } });
  const by = id => { if (!files.has(id)) throw Error('not found'); return api(files.get(id)); };
  const ctx = vm.createContext({ DriveApp: { createFolder: name => mkFile(name), getFolderById: by, getFileById: by }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => props[k] = v, deleteProperty: k => delete props[k] }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, Utilities: { getUuid: () => 'e' + Math.random() }, ContentService: { MimeType: { JSON: 1 }, createTextOutput: s => ({ setMimeType: () => s }) } });
  vm.runInContext(fs.readFileSync(path.join(APP, 'Code.gs.txt'), 'utf8').replace('__KEY__', key), ctx);
  return { files, props, post: body => ctx.doPost({ postData: { contents: body } }) };
}
async function start() {
  const srv = { drive: null, posts: 0 };
  const s = http.createServer((q, r) => {
    if (q.url === '/exec') { let b = ''; q.on('data', d => b += d); q.on('end', () => { srv.posts++; r.setHeader('Access-Control-Allow-Origin', '*'); r.end(srv.drive.post(b)); }); return; }
    const f = path.join(APP, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(f)] || 'text/plain'); r.end(fs.readFileSync(f));
  });
  await new Promise(k => s.listen(0, '127.0.0.1', k)); srv.url = `http://localhost:${s.address().port}`; srv.close = () => { s.closeAllConnections(); return new Promise(k => s.close(k)); };
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream'] }); srv.browser = browser; srv.errors = [];
  srv.device = async (o = {}) => { const c = await browser.newContext({ viewport: { width: 1024, height: 1366 }, hasTouch: true, ...o }), p = await c.newPage(); if (!o.tour) await c.addInitScript(() => localStorage.setItem('tour', 1)); p.setDefaultTimeout(8000); p.on('pageerror', e => srv.errors.push(String(e))); p.on('console', m => m.type() === 'error' && srv.errors.push(m.text())); await open(p, srv.url); return p; };
  srv.end = async () => { await browser.close(); await srv.close(); };
  return srv;
}
const open = async (p, url) => { await p.goto(url + '/'); await p.waitForSelector('body[data-ready]'); };
// waitForFunction does not wait for async checks, so poll by hand until the editor really has a page.
async function pageOpen(p) { for (let i = 0; i < 160; i++) { if (await p.evaluate(async () => document.body.dataset.view === 'ed' && !!(await import('./editor.js')).page)) return p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.waitForTimeout(50); } throw Error('no page opened'); }
async function journal(p, name = 'Trip', kit) { await p.click('.cover.new'); await p.fill('[aria-label="Journal name"]', name); if (kit) await p.selectOption('.form select', kit); await p.click('text=Create journal'); await p.waitForSelector('body[data-view=ed]'); await pageOpen(p); await p.waitForTimeout(150); }
// Sends pointer events in page coordinates (0-1000 x 0-1400).
const ptr = (p, evs) => p.evaluate(async evs => {
  const st = document.querySelector('#stage'), r = st.getBoundingClientRect(), s = Math.min((r.width - 20) / 1000, (r.height - 20) / 1400), ox = r.left + (r.width - 1000 * s) / 2, oy = r.top + (r.height - 1400 * s) / 2;
  for (const [t, type, id, x, y, o = {}] of evs) { if (t === 'wait') { await new Promise(k => setTimeout(k, type)); continue; } st.dispatchEvent(new PointerEvent('pointer' + t, { pointerType: type, pointerId: id, clientX: ox + x * s, clientY: oy + y * s, pressure: o.p ?? .5, width: o.w || 1, height: o.w || 1, bubbles: true, cancelable: true })); }
}, evs);
const line = (type, id, pts) => [['down', type, id, ...pts[0]], ...pts.slice(1).map(q => ['move', type, id, ...q]), ['up', type, id, ...pts.at(-1)]];
const items = p => p.evaluate(async () => { const e = await import('./editor.js'); await e.flush(); return Object.values(e.page.items).filter(i => !i.d); });
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' :: ' + JSON.stringify(x))); if (!c) fails++; };
const run = async (name, fn) => { const s = await start(); try { await fn(s); ok(!s.errors.length, 'no page errors', s.errors); } catch (e) { ok(false, name + ' crashed: ' + e.stack.slice(0, 700)); } await s.end(); console.log(name + (fails ? ': FAILED' : ': passed')); process.exit(fails ? 1 : 0); };
module.exports = { pageOpen, run, ok, open, journal, ptr, line, items, fakeDrive };
