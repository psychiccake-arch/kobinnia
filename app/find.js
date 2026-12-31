// Finding things: search, deleted pages and journals, and the page for a date.
import * as db from './store.js';
import { now } from './merge.js';
import { TEMPLATES, MONTHS, pageLabel, weekStart } from './templates.js';
import { thumb } from './draw.js';
import { wordOf } from './stickers.js';
import { locked } from './lock.js';
import { el, btn, sheet, toast } from './ui.js';

const named = j => j.title || 'Untitled journal';
// Draws page pictures only when they scroll into view.
export function lazyThumbs() {
  const jobs = new Map(), io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); thumb(e.target, jobs.get(e.target), 150); } }), { rootMargin: '300px' });
  return { add(p) { const c = el('canvas'); c.style.aspectRatio = p.meta.land ? '7/5' : '5/7'; jobs.set(c, p); io.observe(c); return c; }, stop: () => io.disconnect() };
}

export function words(p) { // everything on a page that can be searched
  const out = [pageLabel(p.meta)]; if (p.meta.mark?.n) out.push(p.meta.mark.n);
  for (const i of Object.values(p.items)) { if (i.d) continue; if (i.t === 't') out.push(i.text); else if (i.t === 'v' && i.name) out.push(i.name); else if (i.t === 'k') { const w = wordOf(i.name)?.[0]; if (w) out.push(w); } } return out;
}
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export async function search(openAt) {
  const js = await db.journals(), by = new Map(js.map(j => [j.id, j])), all = (await db.allPages()).filter(p => !p.meta.del && by.has(p.jid) && !locked(by.get(p.jid))).map(p => ({ p, w: words(p) }));
  const thumbs = lazyThumbs(), out = el('div', { 'aria-live': 'polite' }), box = el('input', { type: 'text', class: 'wide', placeholder: 'Search', 'aria-label': 'Search', autocapitalize: 'off', oninput: () => show() });
  const hint = 'Finds words you typed, labels, bookmarks, page names and journal names. It cannot read handwriting.';
  const show = () => {
    const q = plain(box.value.trim()); if (!q) return out.replaceChildren(el('p', { class: 'hint' }, hint));
    const hits = all.map(({ p, w }) => { const at = w.findIndex(s => plain(s).includes(q)); return at < 0 ? null : { p, at, s: w[at] }; }).filter(Boolean).sort((a, b) => !a.at - !b.at || by.get(a.p.jid).made - by.get(b.p.jid).made || a.p.meta.order - b.p.meta.order), books = js.filter(j => plain(named(j)).includes(q));
    if (!hits.length && !books.length) return out.replaceChildren(el('p', {}, 'Nothing found.'), el('p', { class: 'hint' }, hint));
    const cut = s => { const k = plain(s).indexOf(q), a = Math.max(0, k - 24); return (a ? '…' : '') + s.slice(a, k + 60).replace(/\s+/g, ' ') + (s.length > k + 60 ? '…' : ''); };
    out.replaceChildren(...[books.length && el('h3', {}, 'Journals'), books.length && el('div', { class: 'menu' }, books.map(j => btn(named(j), () => { d.close(); openAt(j); }))),
      hits.length && el('h3', {}, hits.length === 1 ? '1 page' : hits.length + ' pages'), hits.length && el('div', { class: 'thumbs' }, hits.slice(0, 80).map(({ p, at, s }) => el('button', { type: 'button', onclick: () => { d.close(); openAt(by.get(p.jid), p.id); } }, thumbs.add(p), el('b', {}, named(by.get(p.jid))), el('span', {}, at ? cut(s) : s)))), hits.length > 80 && el('p', { class: 'hint' }, 'Showing the first 80. Type more to narrow it down.')].filter(Boolean));
  };
  const d = sheet('Find', box, out); d.addEventListener('close', thumbs.stop); show(); box.focus();
}

export async function bin(done) {
  const thumbs = lazyThumbs(), out = el('div'); let changed = false;
  const show = async () => {
    const js = await db.allJournals(), by = new Map(js.map(j => [j.id, j])), books = js.filter(j => j.del).sort((a, b) => b.u - a.u), pages = (await db.allPages()).filter(p => p.meta.del && by.get(p.jid) && !by.get(p.jid).del && !locked(by.get(p.jid))).sort((a, b) => b.meta.u - a.meta.u), on = u => new Date(u).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    if (!books.length && !pages.length) return out.replaceChildren(el('p', {}, 'Nothing deleted.'));
    out.replaceChildren(...[el('p', { class: 'hint' }, 'Tap something to bring it back.'), books.length && el('h3', {}, 'Journals'), books.length && el('div', { class: 'menu' }, books.map(j => btn(`${named(j)}, deleted ${on(j.u)}`, async () => { await db.save('j_' + j.id, { ...j, del: false, u: now(j.u) }); changed = true; toast(`${named(j)} is back`); show(); }))),
      pages.length && el('h3', {}, 'Pages'), pages.length && el('div', { class: 'thumbs' }, pages.slice(0, 200).map(p => el('button', { type: 'button', 'aria-label': `Bring back ${pageLabel(p.meta)} from ${named(by.get(p.jid))}`, onclick: async () => { await db.save('p_' + p.id, { ...p, meta: { ...p.meta, del: false, u: now(p.meta.u) } }); toast(`Page is back in ${named(by.get(p.jid))}`); show(); } }, thumbs.add(p), el('b', {}, named(by.get(p.jid))), el('span', {}, `${pageLabel(p.meta)}, deleted ${on(p.meta.u)}`))))].filter(Boolean));
  };
  const d = sheet('Recently deleted', out); d.addEventListener('close', () => { thumbs.stop(); if (changed) done(); }); await show();
}

// ---------- the page for a date ----------
const unit = p => TEMPLATES[p.meta.tpl]?.[3], stamp = o => new Date(o.y, o.m, o.d).getTime();
export const starts = p => { const o = p.meta.opt, u = unit(p); if (!u || o?.y == null) return null; return u === 'week' ? weekStart(o).getTime() : u === 'year' ? stamp({ y: o.y, m: 0, d: 1 }) : u === 'month' ? stamp({ y: o.y, m: o.m, d: 1 }) : stamp(o); };
const MONTHLY = ['month', 'monthnotes', 'monthfocus'], WEEKLY = ['week', 'weekrows', 'weekhours'], YEARLY = ['year', 'yearplan'];
export function pageFor(list, t, from) { // t: { to: 'day' | 'month' | 'year', y, m, d }
  const has = (tpls, f) => list.find(p => p !== from && tpls.includes(p.meta.tpl) && p.meta.opt?.y != null && f(p.meta.opt, p)), day = stamp(t);
  const month = () => has(MONTHLY, o => o.y === t.y && o.m === t.m); if (t.to === 'year') return has(YEARLY, o => o.y === t.y); if (t.to === 'month') return month();
  return has(['day'], o => stamp(o) === day) || has(WEEKLY, (o, p) => { const s = starts(p), e = new Date(s); e.setDate(e.getDate() + 7); return day >= s && day < e.getTime(); }) || (from && [...MONTHLY, ...WEEKLY].includes(from.meta.tpl) ? null : month());
}
// Where a new page for a date belongs: after the last page that starts on or before it.
export const slotFor = (list, t) => { let at = -1; const day = stamp(t); list.forEach((p, i) => { const s = starts(p); if (s != null && s <= day && unit(p) !== 'year') at = i; }); return at; };
export const dateName = t => t.to === 'year' ? String(t.y) : t.to === 'month' ? `${MONTHS[t.m]} ${t.y}` : `${MONTHS[t.m]} ${t.d}`;
