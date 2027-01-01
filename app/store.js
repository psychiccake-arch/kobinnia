// On-device storage (IndexedDB). Everything is saved here first; Drive is second.
import { merge } from './merge.js';
let dbp;
const open = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open('kobinnia', 1);
  r.onupgradeneeded = () => {
    const s = r.result.createObjectStore('docs', { keyPath: 'name' });
    s.createIndex('jid', 'jid'); s.createIndex('dirty', 'dirty'); s.createIndex('kind', 'kind');
    r.result.createObjectStore('kv');
  };
  r.onsuccess = () => { r.result.onclose = () => dbp = null; ok(r.result); }; r.onerror = () => no(r.error);
});
// iPads close the connection while the app is in the background, and every use of it fails from then on. So open a new one and try again.
// A failed try saves nothing, so doing it twice is safe.
async function tx(store, mode, fn) {
  for (let n = 0; ; n++) {
    const used = open();
    try { return await once(await used, store, mode, fn); } catch (e) {
      if (n > 2 || !['InvalidStateError', 'UnknownError', 'AbortError', 'Error'].includes(e?.name)) { if (dbp === used) used.catch(() => dbp = null); throw e; }
      if (dbp === used) { dbp = null; used.then(d => d.close(), () => {}); } await new Promise(r => setTimeout(r, n * 150));
    }
  }
}
function once(db, store, mode, fn) {
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode); let out;
    t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('storage'));
    fn(t.objectStore(store), v => out = v);
  });
}
const all = (index, q, n) => tx('docs', 'readonly', (s, ret) => { s.index(index).getAll(q, n).onsuccess = e => ret(e.target.result); });

export const bus = new EventTarget();
const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));

export const get = name => tx('docs', 'readonly', (s, ret) => { s.get(name).onsuccess = e => ret(e.target.result?.data); });
export const journals = async () => (await all('kind', 'j')).map(r => r.data).filter(j => !j.del);
export const allJournals = async () => (await all('kind', 'j')).map(r => r.data);
export const allPages = async () => (await all('kind', 'p')).map(r => r.data).filter(p => p.meta);
export const pages = async jid => (await all('jid', jid)).map(r => r.data).filter(p => !p.meta.del)
  .sort((a, b) => a.meta.order - b.meta.order || (a.id < b.id ? -1 : 1));
export const fonts = async () => (await all('jid', 'fonts')).map(r => r.data);
export const stickers = async () => (await all('jid', 'stickers')).map(r => r.data);
export const layouts = async () => (await all('jid', 'layouts')).map(r => r.data).filter(l => !l.del).sort((a, b) => b.at - a.at);
export const kvGet = k => tx('kv', 'readonly', (s, ret) => { s.get(k).onsuccess = e => ret(e.target.result); });
export const kvSet = (k, v) => tx('kv', 'readwrite', s => { s.put(v, k); });

export async function saveMany(docs) {
  await tx('docs', 'readwrite', s => {
    for (const [name, data] of docs) s.get(name).onsuccess = e => {
      const r = e.target.result;
      s.put({ name, kind: name[0], jid: data.jid || '-', data: merge(name, r?.data, data), rev: r?.rev || 0, ver: (r?.ver || 0) + 1, dirty: 1 });
    };
  });
  emit('local');
}
export const save = (name, data) => saveMany([[name, data]]);

export async function dirty() {
  // Pictures first, so a page never reaches the other device before its photos.
  const rows = (await all('dirty', 1, 40)).sort((a, b) => a.name < b.name ? -1 : 1);
  const out = []; let size = 0;
  for (const r of rows) {
    const n = JSON.stringify(r.data).length;
    if (out.length && (size + n > 3e6 || out.length >= 10)) break;
    out.push(r); size += n;
  }
  return { batch: out, more: rows.length > out.length };
}
export const pushed = (name, rev, ver) => tx('docs', 'readwrite', s => {
  s.get(name).onsuccess = e => { const r = e.target.result; r.rev = rev; if (r.ver === ver) r.dirty = 0; s.put(r); };
});
export async function applyRemote(name, data, rev) {
  await tx('docs', 'readwrite', s => {
    s.get(name).onsuccess = e => {
      const r = e.target.result;
      s.put({ name, kind: name[0], jid: data.jid || '-', data: merge(name, r?.data, data), rev, ver: (r?.ver || 0) + 1, dirty: r?.dirty || 0 });
    };
  });
  emit('remote', { name, data });
}
// The Drive folder was replaced: forget what was sent and offer everything again.
export const resetRevs = () => tx('docs', 'readwrite', s => {
  s.openCursor().onsuccess = e => { const c = e.target.result; if (c) { c.update({ ...c.value, rev: 0, dirty: 1 }); c.continue(); } };
});
