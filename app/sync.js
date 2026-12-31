import * as db from './store.js';
export const state = { status: 'off', at: 0, error: '' };
let conf = null, running = null, again = false, timer = 0, backoff = 0;

const set = (status, error = '') => {
  state.status = status; state.error = error; if (status === 'ok') state.at = Date.now();
  db.bus.dispatchEvent(new Event('sync'));
};
export const config = () => conf;
export async function init() { conf = await db.kvGet('sync') || null; set(conf ? 'wait' : 'off'); if (conf) now(); }

export const codeFor = c => 'KB1.' + btoa(JSON.stringify([c.url, c.key])).replace(/=+$/, '');
export function parseCode(s) {
  try {
    const [url, key] = JSON.parse(atob(s.trim().replace(/^KB1\./, '')));
    return goodUrl(url) && key ? { url, key } : null;
  } catch { return null; }
}
export const goodUrl = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u) || /^http:\/\/(localhost|127\.0\.0\.1):\d+\/exec$/.test(u);

async function call(c, body) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 90000);
  try {
    // A plain-text body keeps this a "simple" request, which Apps Script needs.
    const r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ ...body, key: c.key }), signal: stop.signal });
    const j = await r.json();
    if (j.error === 'key') throw new Error('The script has a different key. Copy the script again and redeploy it.');
    if (j.error) throw new Error('Google Drive said: ' + j.error);
    return j;
  } finally { clearTimeout(t); }
}

export async function connect(c) {
  const r = await call(c, { since: 1e15 });
  if (!r.epoch) throw new Error('That address did not answer like the Kobinnia script.');
  await db.resetRevs();
  conf = { ...c, epoch: r.epoch, cursor: 0 };
  await db.kvSet('sync', conf); backoff = 0; now();
}
export async function disconnect() { conf = null; await db.kvSet('sync', null); set('off'); }

export function soon(ms = 3000) { if (!conf) return; clearTimeout(timer); timer = setTimeout(now, ms); }
export function now() {
  if (!conf) return Promise.resolve();
  if (running) { again = true; return running; }
  clearTimeout(timer);
  return running = loop().finally(() => { running = null; if (again) { again = false; soon(500); } });
}
async function loop() {
  if (!navigator.onLine) return set('offline');
  set('busy');
  try {
    for (let i = 0; i < 500 && conf; i++) {
      const c = conf, { batch, more } = await db.dirty();
      const r = await call(c, { epoch: c.epoch, since: c.cursor, puts: batch.map(b => ({ name: b.name, base: b.rev, data: b.data })) });
      if (conf !== c) return;
      if (r.reset) { await db.resetRevs(); c.epoch = r.epoch; c.cursor = 0; await db.kvSet('sync', c); continue; }
      let retry = false;
      for (const x of r.results) {
        if (x.conflict) { await db.applyRemote(x.name, x.data, x.rev); retry = true; }
        else if (x.rev) await db.pushed(x.name, x.rev, batch.find(b => b.name === x.name).ver);
      }
      for (const x of r.changes) await db.applyRemote(x.name, x.data, x.rev);
      c.cursor = r.cursor; await db.kvSet('sync', c);
      if (!more && !r.more && !retry) break;
    }
    backoff = 0; set('ok');
  } catch (e) {
    const net = e.name === 'AbortError' || e instanceof TypeError || e instanceof SyntaxError;
    set(navigator.onLine ? 'error' : 'offline', net ? "Couldn't reach Google Drive. Trying again shortly." : e.message);
    backoff = Math.min(300000, (backoff || 5000) * 2); soon(backoff);
  }
}
db.bus.addEventListener('local', () => soon());
addEventListener('online', () => soon(200));
document.addEventListener('visibilitychange', () => { if (!document.hidden || state.status === 'wait') now(); else soon(0); });
setInterval(() => { if (!document.hidden && conf && state.status === 'ok') now(); }, 30000);
