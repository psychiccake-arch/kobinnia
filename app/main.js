import * as db from './store.js';
import * as sync from './sync.js';
import { now, uid } from './merge.js';
import { canBeFun, TEMPLATES, GROUPS, PAPERS, ACCENTS, pageLabel, weekStart } from './templates.js';
import { cover, darkCover, COLORS, PATTERNS } from './covers.js';
import { thumb, reshape, textHeight } from './draw.js';
import { el, btn, icon, sheet, toast, swatches } from './ui.js';
import * as ed from './editor.js';
import * as fonts from './fonts.js';
import { tour, seen } from './tour.js';
import * as dates from './dates.js';
import { holidaySheet } from './holidays.js';
import { locked, unlock, setLock, forget } from './lock.js';
import * as daily from './daily.js';
import { makePdf, SHEETS, isPoster } from './pdf.js';
import { lazyThumbs, search, bin, pageFor, slotFor, dateName } from './find.js';

const $ = s => document.querySelector(s), today = () => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() }; };
let journal = null, list = [], at = 0;

// ---------- library ----------
const called = j => j.title || 'untitled journal';
const coverName = id => 'p_c' + id;
async function library() {
  await ed.close(); journal = null; document.body.dataset.view = 'lib'; delete document.body.dataset.cover;
  const js = (await db.journals()).sort((a, b) => a.made - b.made);
  const arts = new Map(await Promise.all(js.filter(j => j.art).map(async j => [j.id, await db.get(coverName(j.id))])));
  const face = j => { const p = arts.get(j.id); if (!p) return j.title ? el('span', {}, j.title) : ''; const c = el('canvas'); thumb(c, p, 260); return c; };
  const book = j => el('article', {}, el('button', { type: 'button', class: 'cover' + (j.land ? ' land' : ''), style: `background-image:${cover(j.color, j.pat, j.land)}`, onclick: () => openJournal(j), 'aria-label': 'Open ' + called(j) }, face(j)), j.lock && el('span', { class: 'fav shut', title: 'Has a passcode' }, icon('lock')), j.fav && el('span', { class: 'fav', title: 'Favorite' }, icon('star')), btn('Edit ' + called(j), () => editJournal(j), { icon: 'more', class: 'flat' }));
  const names = [...new Set(js.map(j => j.shelf).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), first = l => [...l.filter(j => j.fav), ...l.filter(j => !j.fav)], loose = js.filter(j => !j.shelf);
  showToday(); $('#shelf').replaceChildren(...names.flatMap(n => [el('h2', {}, n), ...first(js.filter(j => j.shelf === n)).map(book)]), ...(names.length ? [el('h2', {}, 'Other journals')] : []), ...first(loose).map(book),
    el('article', {}, el('button', { type: 'button', class: 'cover new', onclick: () => editJournal() }, icon('plus'), 'New journal')));
}
// The strip above the journals: today's question, and pages from this day in the past.
const strip = el('div', { id: 'today' }); $('#shelf').before(strip); let past = { day: 0, l: [] };
const openAt = async (j, id) => { if (id) localStorage.setItem('at_' + j.id, id); await openJournal(j); };
async function showToday() {
  const day = new Date().toDateString(), draw = () => { const l = past.l.filter(x => !locked(x.j)); strip.replaceChildren(...[daily.showing() && el('button', { type: 'button', class: 'ask', onclick: () => ask() }, el('small', {}, "Today's question"), el('span', {}, daily.question())), l.length && el('button', { type: 'button', class: 'ask', onclick: () => daily.backSheet(l, openAt) }, el('small', {}, 'On this day'), el('span', {}, `${l.length === 1 ? 'A page' : l.length + ' pages'} from ${l[0].name}`))].filter(Boolean)); strip.hidden = !strip.children.length; };
  draw(); if (past.day === day && Date.now() - past.at < 6e5) return; const l = await daily.lookBack(); past = { day, at: Date.now(), l }; if (!journal) draw();
}
function ask() { // a question becomes the heading of a new page
  let skip = 0, q = daily.question(); const words = el('p', { class: 'question' }, q), here = journal && !journal.cover ? journal : null;
  const write = async j => {
    d.close(); if (!(await unlock(j))) return; await ed.flush(); const l = await db.pages(j.id), i = here ? l.findIndex(p => p.id === ed.page.id) : l.length - 1, a = l[i]?.meta.order ?? 0, b = l[i + 1]?.meta.order ?? a + 2, land = !!(here ? ed.page.meta.land : j.land), w = land ? 1260 : 860, p = make(j.id, (a + b) / 2, 'lined', {}, { land, ...(here ? { paper: ed.page.meta.paper } : {}) });
    const t = { id: uid(), t: 't', text: q, c: p.meta.paper === 'Night' ? '#ffffff' : '#3557a8', size: 40, font: 'Caveat', w, x: land ? 700 : 500, rot: 0, z: 1, u: now() }; t.h = textHeight(t); t.y = 132 - t.h / 2; p.items[t.id] = t; await db.save('p_' + p.id, p); here ? reload(p.id) : openAt(j, p.id);
  };
  const pick = async () => { if (here) return write(here); const js = (await db.journals()).sort((a, b) => !!b.fav - !!a.fav || a.made - b.made); if (js.length === 1) return write(js[0]); if (!js.length) return words.textContent = 'Make a journal first, then come back to this question.'; body.replaceChildren(el('p', {}, 'Which journal?'), el('div', { class: 'menu' }, js.map(j => btn(called(j)[0].toUpperCase() + called(j).slice(1), () => write(j))))); };
  const body = el('div', {}, words, el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: daily.showing(), onchange: e => { daily.setShowing(e.target.checked); if (!journal) showToday(); } }), 'Show a question above my journals'), el('footer', {}, btn('Another one', () => { q = daily.question(++skip); words.textContent = q; }), btn('Write about it', pick, { class: 'primary' }))), d = sheet("Today's question", body); d.classList.add('small');
}
const redraw = () => { if (journal) ed.refresh(); }, showDates = () => dates.datesSheet(redraw, () => holidaySheet(redraw));
async function editJournal(j) {
  if (j && !(await unlock(j))) return;
  const drawn = j && await db.get(coverName(j.id));
  const f = { title: j?.title || '', color: j?.color || COLORS[Math.random() * COLORS.length | 0], pat: j?.pat || 'leaves', land: !!j?.land, art: !!j?.art, plate: j?.plate !== false, shelf: j?.shelf || '', fav: !!j?.fav, kit: 'lined', year: today().m > 9 ? today().y + 1 : today().y };
  const name = el('input', { type: 'text', value: f.title, placeholder: 'Name (optional)', maxLength: 60, 'aria-label': 'Journal name', oninput: () => { f.title = name.value; draw(); } });
  const prev = el('div', { class: 'cover small' }, el('span')), cols = el('div'), pats = el('div', { class: 'seg wrap' }), kind = el('div', { class: 'seg wrap' }), own = el('div'), way = el('div', { class: 'seg wrap' }), go = btn('', () => save(f.art && !drawn), { class: 'primary' }), redo = btn('Edit drawing', () => save(true));
  const art = () => drawn && !!drawn.meta.land !== f.land ? reshape(drawn.items, drawn.meta, f.land, now) : { items: drawn?.items || {}, fit: drawn?.meta.fit || 0 };
  const look = () => ({ order: 1, tpl: 'cover', land: f.land, paper: darkCover(f.color) ? 'Night' : 'White', opt: { color: f.color, pat: f.pat, title: f.plate ? f.title.trim() : '' } });
  let soon = 0; const live = () => { soon ||= requestAnimationFrame(() => { soon = 0; draw(true); }); };
  const draw = keepColors => {
    prev.className = 'cover small' + (f.land ? ' land' : ''); prev.style.backgroundImage = cover(f.color, f.pat, f.land);
    way.replaceChildren(...[[false, 'Portrait'], [true, 'Landscape']].map(([v, l]) => btn(l, () => { f.land = v; draw(); }, { on: f.land === v })), ...(j && f.land !== !!j.land ? [el('p', { class: 'hint' }, 'Blank pages and new pages change. Pages with something on them stay as they are. To change one of those, open it and use … then Change layout.')] : []));
    if (f.art) { const c = el('canvas'); thumb(c, { meta: look(), items: art().items }, 150); prev.replaceChildren(c); } else prev.replaceChildren(f.title.trim() ? el('span', {}, f.title) : '');
    kind.replaceChildren(...[[false, 'Ready-made'], [true, 'Draw my own']].map(([v, l]) => btn(l, () => { f.art = v; draw(); }, { on: f.art === v })));
    own.replaceChildren(...(f.art ? [el('p', { class: 'hint' }, 'Pick a background color and pattern, then draw on top with pens, stickers, photos and text.'), el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: f.plate, onchange: e => { f.plate = e.target.checked; draw(); } }), 'Show the name on the cover')] : []));
    go.firstChild.textContent = f.art && !drawn ? (j ? 'Draw cover' : 'Create and draw cover') : j ? 'Save' : 'Create journal'; redo.hidden = !(f.art && drawn);
    if (!keepColors) cols.replaceChildren(swatches(COLORS, f.color, (c, choosing) => { f.color = c; choosing ? live() : draw(); }, true));
    pats.replaceChildren(...PATTERNS.map(p => btn(p[0].toUpperCase() + p.slice(1), () => { f.pat = p; draw(); }, { on: p === f.pat })));
  };
  const kit = el('select', { onchange: e => f.kit = e.target.value }, [['lined', 'Lined notebook'], ['dots', 'Dot grid notebook'], ['blank', 'Blank notebook'], ['paint', 'Paint book: watercolor paper'], ['planner', 'Year planner: year + 12 months'], ['weeks', 'Full planner: year, months + every week']].map(([v, l]) => el('option', { value: v }, l)));
  const year = el('input', { type: 'number', value: f.year, min: 1950, max: 2200, oninput: e => f.year = +e.target.value });
  const others = [...new Set((await db.journals()).map(x => x.shelf).filter(Boolean))].sort(), shelf = el('input', { type: 'text', value: f.shelf, maxLength: 30, placeholder: 'None', list: 'shelves', oninput: () => f.shelf = shelf.value });
  const place = [el('label', {}, 'Shelf', shelf), el('datalist', { id: 'shelves' }, others.map(o => el('option', { value: o }))), el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: f.fav, onchange: e => f.fav = e.target.checked }), 'Favorite: keep it first')];
  const d = sheet(j ? 'Edit journal' : 'New journal', el('div', { class: 'two' }, prev, el('div', { class: 'form' }, name, way, kind, own, cols, pats, ...place, !j && el('label', {}, 'Start with', kit), !j && el('label', {}, 'Planner year', year), !j && el('label', { class: 'chk' }, el('input', { type: 'checkbox', onchange: e => f.fun = e.target.checked ? 1 : 0 }), 'Holiday fun on the calendars'))),
    el('footer', {}, j && btn('Delete journal', async () => { d.close(); await db.save('j_' + j.id, { ...j, del: true, u: now(j.u) }); library(); toast(`Deleted ${j.title ? `"${j.title}"` : 'the journal'}`, 'Undo', async () => { const c = await db.get('j_' + j.id); await db.save('j_' + j.id, { ...c, del: false, u: now(c.u) }); library(); }, 10000); }, { class: 'danger' }),
      j && btn(j.lock ? 'Change passcode' : 'Add a passcode', async () => { d.close(); setLock(await db.get('j_' + j.id), library); }), redo, go));
  async function save(paint) {
        const n = { ...j, shelf: f.shelf.trim(), fav: f.fav, id: j?.id || uid(), made: j?.made || Date.now(), title: f.title.trim(), color: f.color, pat: f.pat, art: f.art, plate: f.plate, land: f.land, u: now(j?.u) };
        const docs = [['j_' + n.id, n]]; if (!j) docs.push(...starter(n.id, f).map(p => ['p_' + p.id, p]));
        if (f.art || drawn) docs.push([coverName(n.id), { id: 'c' + n.id, jid: 'cov-' + n.id, meta: { ...look(), fit: art().fit, u: now(drawn?.meta.u) }, items: art().items }]);
        if (j && f.land !== !!j.land) for (const p of await db.pages(j.id)) if (!!p.meta.land !== f.land && !Object.values(p.items).some(i => !i.d)) docs.push(['p_' + p.id, { ...p, meta: { ...p.meta, land: f.land, fit: 0, u: now(p.meta.u) } }]);
        await db.saveMany(docs); d.close(); if (!j && f.kit === 'paint') ed.setTool('paint'); paint ? openCover(n) : j ? library() : openJournal(n);
  }
  draw();
}
const make = (jid, order, tpl, opt = {}, look = {}) => ({ id: uid(), jid, meta: { order, tpl, paper: 'White', accent: ACCENTS[2], ...look, opt: { ...today(), ...opt }, u: now() }, items: {} });
function starter(jid, f) {
  const mk = (a, b, c, d, look) => make(a, b, c, { ...d, ...(f.fun ? { fun: 1 } : {}) }, { land: f.land, ...look });
  if (f.kit === 'paint') return [...Array(10)].map((_, i) => mk(jid, i + 1, 'watercolor'));
  if (f.kit !== 'planner' && f.kit !== 'weeks') return [mk(jid, 1, f.kit)];
  const y = Math.min(2200, Math.max(1950, f.year || today().y)), out = [mk(jid, 1, 'year', { y, m: 0, d: 1 })]; let w = weekStart({ y, m: 0, d: 1 });
  for (let m = 0; m < 12; m++) {
    out.push(mk(jid, out.length + 1, 'month', { y, m, d: 1 }, { accent: ACCENTS[m % 6] }));
    if (f.kit === 'weeks') while (w.getFullYear() < y || (w.getFullYear() === y && w.getMonth() <= m)) { out.push(mk(jid, out.length + 1, 'week', { y: w.getFullYear(), m: w.getMonth(), d: w.getDate() }, { accent: ACCENTS[m % 6] })); w = new Date(w.getFullYear(), w.getMonth(), w.getDate() + 7); }
  }
  return out;
}

// Covers use the normal page editor, as a journal of their own with a single page.
async function openCover(j) {
  journal = { id: 'cov-' + j.id, title: j.title, cover: true }; document.body.dataset.view = 'ed'; document.body.dataset.cover = 1;
  list = [await db.get(coverName(j.id))]; await go(0);
}

// ---------- pages ----------
async function openJournal(j) {
  if (!(await unlock(j))) return;
  journal = j; document.body.dataset.view = 'ed'; list = await db.pages(j.id);
  if (!list.length) { const p = make(j.id, 1, 'lined', {}, { land: !!j.land }); await db.save('p_' + p.id, p); list = [p]; }
  const last = localStorage.getItem('at_' + j.id); await go(Math.max(0, list.findIndex(p => p.id === last)));
  if (!seen() && !document.querySelector('dialog[open]')) tour(ed);
}
async function go(i) { at = Math.max(0, Math.min(list.length - 1, i)); localStorage.setItem('at_' + journal.id, list[at].id); await ed.open(list[at]); }
ed.setTurner({ jump: goTo, peek: d => list[at + d], more: () => templates(false), commit: async p => { const i = list.findIndex(x => x.id === p.id); if (journal && i >= 0) await go(i); } });
// Opens the page for a date, or offers to add one.
async function goTo(t) {
  if (!journal || journal.cover) return; await ed.flush(); list = await db.pages(journal.id); const from = list.find(p => p.id === ed.page.id), p = pageFor(list, t, from);
  if (p) { await go(list.indexOf(p)); return toast(pageLabel(p.meta), 'Go back', () => { const i = list.findIndex(x => x.id === from?.id); if (i >= 0) go(i); }, 4000); }
  toast(`There is no page for ${dateName(t)} yet.`, 'Add one', async () => {
    const m = from.meta, at = slotFor(list, t), a = at < 0 ? from.meta.order : list[at].meta.order, next = list.find(x => x.meta.order > a), n = make(journal.id, next ? (a + next.meta.order) / 2 : a + 1, t.to, { y: t.y, m: t.m, d: t.d, mon: m.opt?.mon || false, fun: m.opt?.fun || 0 }, { land: !!m.land, paper: m.paper, accent: m.accent }); await db.save('p_' + n.id, n); reload(n.id);
  });
}
function askDate() {
  const n = today(), pad = v => String(v).padStart(2, '0'), box = el('input', { type: 'date', 'aria-label': 'Date', value: `${n.y}-${pad(n.m + 1)}-${pad(n.d)}` }), leave = t => { d.close(); goTo({ to: 'day', ...t }); };
  const d = sheet('Go to a date', el('div', { class: 'row' }, box, btn('Go', () => { const [y, m, da] = box.value.split('-').map(Number); if (y > 1900) leave({ y, m: m - 1, d: da }); }, { class: 'primary' }), btn('Today', () => leave(n)))); d.classList.add('small');
}
// ---------- bookmarks ----------
const MARKS = ['#f3a6b5', '#f7c59f', '#f2dc8c', '#a9d3b5', '#a4cbe6', '#c5b4e6', '#d8d2c4'];
function bookmark() {
  const m = ed.page.meta.mark, f = { c: m?.c || MARKS[list.filter(p => p.meta.mark).length % MARKS.length], n: m?.n || '' }, name = el('input', { type: 'text', class: 'wide', value: f.n, maxLength: 24, placeholder: 'Name (optional)', 'aria-label': 'Bookmark name', oninput: () => f.n = name.value }), cols = el('div'), draw = () => cols.replaceChildren(swatches(MARKS, f.c, c => { f.c = c; draw(); })); draw();
  const d = sheet('Bookmark', name, cols, el('footer', {}, m && btn('Remove bookmark', () => { d.close(); ed.touchMeta({ mark: null }); }, { class: 'danger' }), btn('Save bookmark', () => { d.close(); ed.touchMeta({ mark: { c: f.c, n: f.n.trim() } }); }, { class: 'primary' }))); d.classList.add('small');
}
const marks = el('div', { id: 'marks' }); $('#stage').append(marks);
function showMarks() { const l = journal && !journal.cover ? list.map(p => p.id === ed.page?.id ? ed.page : p).filter(p => p.meta.mark) : []; marks.replaceChildren(...l.map(p => el('button', { type: 'button', style: `--c:${p.meta.mark.c}`, 'aria-current': p.id === ed.page?.id ? 'page' : null, 'aria-label': 'Bookmark: ' + (p.meta.mark.n || pageLabel(p.meta)), onclick: () => go(list.findIndex(x => x.id === p.id)) }, p.meta.mark.n))); }
const reload = async id => { await ed.flush(); list = await db.pages(journal.id); if (!list.length) return openJournal(journal); const i = list.findIndex(p => p.id === id); await go(i < 0 ? at : i); };
ed.setHooks(() => {
  if (!ed.page) return; showMarks(); const c = ed.can(); $('#undo').disabled = !c.undo; $('#redo').disabled = !c.redo; $('#prev').disabled = at < 1; $('#next').disabled = at >= list.length - 1;
  $('#where').replaceChildren(el('b', {}, pageLabel(ed.page.meta)), el('small', {}, journal.cover ? journal.title : `${at + 1} of ${list.length}`));
});
// Every page in the journal. Tap one to open it, or pick several to delete.
async function overview(picking = false) {
  if (journal.cover) return;
  await ed.flush(); list = await db.pages(journal.id); const all = list, here = ed.page.id, pics = lazyThumbs(), picked = new Set(), bar = el('div', { class: 'picks' });
  const tiles = all.map((p, i) => el('button', { type: 'button', 'aria-current': p.id === here ? 'page' : null, onclick: () => { if (picking) { if (!picked.delete(p.id)) picked.add(p.id); return draw(); } d.close(); go(i); } }, pics.add(p), p.meta.mark && el('b', { class: 'tag', style: `--c:${p.meta.mark.c}` }, p.meta.mark.n || 'Bookmark'), el('span', {}, pageLabel(p.meta))));
  const grid = el('div', { class: 'thumbs' }, tiles), mode = on => { picking = on; picked.clear(); draw(); bar.querySelector('button').focus(); };
  const draw = () => {
    grid.classList.toggle('picking', picking); tiles.forEach((t, i) => picking ? t.setAttribute('aria-pressed', String(picked.has(all[i].id))) : t.removeAttribute('aria-pressed')); const n = picked.size, full = n === all.length;
    bar.replaceChildren(...(picking ? [el('span', { role: 'status' }, n ? `${n} selected` : 'Tap the pages to delete'), btn('Cancel', () => mode(false)), btn(full ? 'Select none' : 'Select all', () => { picked.clear(); if (!full) all.forEach(p => picked.add(p.id)); draw(); }), btn(n > 1 ? `Delete ${n} pages` : 'Delete page', () => { d.close(); deletePages(all, picked); }, { class: 'danger', disabled: !n })] : [btn('Select pages to delete', () => mode(true))]));
  };
  const d = sheet(journal.title || 'All pages', grid); d.append(bar); draw();
  d.addEventListener('close', pics.stop); d.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
}
// Deletes pages together, so one Undo brings them all back. Stays on this page, or the nearest one left.
async function deletePages(all, ids) {
  const jid = journal.id, i = all.findIndex(p => p.id === ed.page.id), left = p => !ids.has(p.id), stay = all.slice(i).find(left) || all.slice(0, i).reverse().find(left);
  const mark = async (l, del) => { const docs = (await Promise.all(l.map(id => db.get('p_' + id)))).filter(p => p && !p.meta.del === del); await db.saveMany(docs.map(p => ['p_' + p.id, { ...p, meta: { ...p.meta, del, u: now(p.meta.u) } }])); return docs.map(p => p.id); };
  await ed.flush(); const gone = await mark([...ids], true); await reload(stay?.id);
  toast(gone.length === 1 ? 'Page deleted' : `${gone.length} pages deleted`, 'Undo', async () => { await ed.flush(); await mark(gone, false); if (journal?.id === jid) reload(ids.has(all[i].id) ? all[i].id : ed.page.id); }, 10000);
}
// Turns the holiday look on or off for every calendar in the journal. What she wrote stays as it is.
async function allFun() {
  const jid = journal.id, here = ed.page.id; await ed.flush(); const l = (await db.pages(jid)).filter(p => canBeFun(p.meta.tpl)), fun = l.some(p => !p.meta.opt?.fun) ? 1 : 0, was = new Map(l.map(p => [p.id, p.meta.opt?.fun || 0]));
  const set = async f => { await ed.flush(); const docs = (await Promise.all(l.map(p => db.get('p_' + p.id)))).filter(p => p && (p.meta.opt?.fun || 0) !== f(p.id)); await db.saveMany(docs.map(p => ['p_' + p.id, { ...p, meta: { ...p.meta, opt: { ...p.meta.opt, fun: f(p.id) }, u: now(p.meta.u) } }])); if (journal?.id === jid) await reload(ed.page?.id || here); };
  await set(() => fun); toast(fun ? 'Every calendar has holiday fun now' : 'The calendars are plain again', 'Undo', () => set(id => was.get(id)), 10000);
}
function templates(change) {
  const m = ed.page.meta, o = { ...today(), mon: m.opt?.mon || false, fun: m.opt?.fun || 0, ...(change ? m.opt : {}) }, look = { paper: m.paper, accent: m.accent, land: !!m.land }; let n = 1;
  const pad = v => String(v).padStart(2, '0'), out = el('div'), ctl = el('div', { class: 'ctl' });
  let own = [], tidying = false; if (!change) db.layouts().then(l => { own = l; if (l.length) draw(); });
  const chooseOwn = async l => {
    if (tidying) { await db.save('a_' + l.id, { ...l, del: true }); own = own.filter(x => x !== l); return draw(); } d.close(); await ed.flush(); list = await db.pages(journal.id); const a = list[at]?.meta.order ?? 0, b = list[at + 1]?.meta.order ?? a + n + 1, unit = TEMPLATES[l.meta.tpl]?.[3], made = [];
    for (let k = 0; k < n; k++) { const t = unit === 'year' ? new Date(o.y + k, 0, 1) : unit === 'month' ? new Date(o.y, o.m + k, 1) : unit ? new Date(o.y, o.m, o.d + k * (unit === 'week' ? 7 : 1)) : new Date(o.y, o.m, o.d), ids = new Map(Object.keys(l.items).map(i => [i, uid()])), items = {}; for (const i of Object.values(l.items)) { const c = structuredClone(i); c.id = ids.get(i.id); if (ids.has(c.in)) c.in = ids.get(c.in); c.u = now(); items[c.id] = c; } made.push({ id: uid(), jid: journal.id, items, meta: { ...l.meta, order: a + (b - a) * (k + 1) / (n + 1), opt: { ...l.meta.opt, y: t.getFullYear(), m: t.getMonth(), d: t.getDate() }, u: now() } }); }
    await db.saveMany(made.map(p => ['p_' + p.id, p])); reload(made[0].id);
  };
  const choose = async tpl => {
    d.close(); if (change) return ed.touchMeta({ tpl, ...look, opt: o });
    await ed.flush(); list = await db.pages(journal.id); const a = list[at]?.meta.order ?? 0, b = list[at + 1]?.meta.order ?? a + n + 1, unit = TEMPLATES[tpl][3], made = [];
    for (let k = 0; k < n; k++) { const t = unit === 'year' ? new Date(o.y + k, 0, 1) : unit === 'month' ? new Date(o.y, o.m + k, 1) : unit ? new Date(o.y, o.m, o.d + k * (unit === 'week' ? 7 : 1)) : new Date(o.y, o.m, o.d); made.push(make(journal.id, a + (b - a) * (k + 1) / (n + 1), tpl, { ...o, y: t.getFullYear(), m: t.getMonth(), d: t.getDate() }, look)); }
    await db.saveMany(made.map(p => ['p_' + p.id, p])); reload(made[0].id);
  };
  const draw = () => {
    ctl.replaceChildren(
      el('label', {}, 'Date for calendars', el('input', { type: 'date', value: `${o.y}-${pad(o.m + 1)}-${pad(o.d)}`, onchange: e => { const [y, mo, da] = e.target.value.split('-').map(Number); if (y > 1900) { Object.assign(o, { y, m: mo - 1, d: da }); draw(); } } })),
      el('label', {}, 'Week starts', el('select', { onchange: e => { o.mon = e.target.value === '1'; draw(); } }, el('option', { value: 0 }, 'Sunday'), el('option', { value: 1, selected: o.mon }, 'Monday'))),
      change ? '' : el('label', {}, 'How many', el('input', { type: 'number', min: 1, max: 53, value: n, onchange: e => n = Math.min(53, Math.max(1, e.target.value | 0)) })),
      el('div', { class: 'lab' }, 'Shape', el('div', { class: 'seg' }, [[false, 'Portrait'], [true, 'Landscape']].map(([v, l]) => btn(l, () => { look.land = v; draw(); }, { on: look.land === v })))),
      el('div', { class: 'lab' }, 'Calendars', el('div', { class: 'seg' }, [[0, 'Plain'], [1, 'Holiday fun']].map(([v, l]) => btn(l, () => { o.fun = v; draw(); }, { on: (o.fun || 0) === v })))),
      o.fun ? btn('Choose holidays', () => holidaySheet(() => { redraw(); draw(); })) : '',
      el('div', { class: 'lab' }, 'Paper', swatches(Object.values(PAPERS), PAPERS[look.paper], c => { look.paper = Object.keys(PAPERS).find(k => PAPERS[k] === c); draw(); })),
      el('div', { class: 'lab' }, 'Accent', swatches(ACCENTS, look.accent, c => { look.accent = c; draw(); })));
    out.replaceChildren(...(own.length ? [el('h3', {}, 'My layouts'), el('div', { class: 'thumbs' + (tidying ? ' gone' : '') }, own.map(l => { const c = el('canvas'); thumb(c, l, 150); return el('button', { type: 'button', 'aria-label': (tidying ? 'Remove ' : 'Use ') + l.name, onclick: () => chooseOwn(l) }, c, el('span', {}, l.name)); })), el('footer', {}, btn(tidying ? 'Done' : 'Remove some', () => { tidying = !tidying; draw(); }))] : []), ...GROUPS.flatMap(g => [el('h3', {}, g), el('div', { class: 'thumbs' }, Object.entries(TEMPLATES).filter(([, t]) => t[1] === g).map(([k, t]) => { const c = el('canvas'); thumb(c, { meta: { tpl: k, ...look, opt: o }, items: {} }, 150); return el('button', { type: 'button', onclick: () => choose(k) }, c, el('span', {}, t[0])); }))]));
  };
  const d = sheet(change ? 'Change this page' : 'Add a page', ctl, out); draw();
}
function saveLayout() {
  const p = ed.page, name = el('input', { type: 'text', class: 'wide', value: pageLabel({ ...p.meta, opt: {} }), maxLength: 30, 'aria-label': 'Layout name' }), full = Object.values(p.items).some(i => !i.d);
  const d = sheet('Save as my layout', el('p', {}, full ? 'Everything on this page is saved with it: drawings, stickers, tape, text and photos.' : 'This saves the layout, paper and colors. Decorate the page first if you want that saved too.'), name, el('footer', {}, btn('Save layout', async () => {
    d.close(); await ed.flush(); const { order, mark, del, u, ...meta } = p.meta, items = {}; for (const i of Object.values(p.items)) if (!i.d) { const c = structuredClone(i); delete c.u; items[c.id] = c; }
    const l = { id: uid(), jid: 'layouts', at: Date.now(), name: name.value.trim() || 'My layout', meta, items }; await db.save('a_' + l.id, l); toast('Saved. Tap + and look under My layouts.');
  }, { class: 'primary' }))); d.classList.add('small');
}
async function pdfSheet() {
  await ed.flush(); const j = journal, pages = await db.pages(j.id), drawn = await db.get(coverName(j.id)), used = pages.filter(p => Object.values(p.items).some(i => !i.d)), front = { meta: { order: 0, tpl: 'cover', land: !!j.land, opt: { color: j.color, pat: j.pat, title: j.art && j.plate === false ? '' : j.title } }, items: j.art && drawn ? drawn.items : {} };
  let which = used.length && used.length < pages.length ? 'used' : 'all', paper = 'book', withCover = localStorage.getItem('pdfcover') !== 'no', stop = false, busy = false; const out = el('div'), name = (j.title.replace(/[^\p{L}\p{N} ,-]/gu, '').trim() || 'Journal') + '.pdf', mb = b => (b / 1048576).toFixed(b > 1e7 ? 0 : 1) + ' MB';
  const d = sheet('Save as PDF', out); d.classList.add('small'); d.addEventListener('close', () => stop = true);
  const here = pages.find(p => p.id === ed.page.id), ask = () => { const n = which === 'this' ? 1 : +withCover + (which === 'all' ? pages : used).length; out.replaceChildren(el('div', { class: 'form' }, el('label', {}, 'Paper size', el('select', { onchange: e => { paper = e.target.value; ask(); } }, Object.entries(SHEETS).map(([k, v]) => el('option', { value: k, selected: k === paper }, v[0]))))), el('div', { class: 'menu', style: 'margin-top:14px' }, ...[['this', 'Just this page'], ['all', `Every page (${pages.length})`], ['used', `Only pages with something on them (${used.length})`]].filter(([k]) => k !== 'used' || used.length).map(([k, l]) => btn(l, () => { which = k; ask(); }, { on: k === which }))), which !== 'this' && el('div', { class: 'form' }, el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: withCover, onchange: e => { withCover = e.target.checked; localStorage.setItem('pdfcover', withCover ? 'yes' : 'no'); ask(); } }), 'Include the cover')) || '', el('p', { class: 'hint' }, (isPoster(paper) ? 'Made extra sharp for a print shop. Photos and paint may look a little softer that big.' + (n > 10 ? ` ${n} pages this size make a big file and take a while. Keep Kobinnia open until it is done.` : '') : 'The PDF is made on this device.')), el('footer', {}, btn('Make PDF', go, { class: 'primary' }))); };
  const go = async () => {
    if (busy) return; busy = true; const l = which === 'this' ? [here] : [...(withCover ? [front] : []), ...(which === 'all' ? pages : used)], bar = el('progress', { max: l.length, value: 0 }), say = el('p', { role: 'status' }, 'Starting'); out.replaceChildren(say, bar); const awake = await navigator.wakeLock?.request('screen').catch(() => null); // a screen that goes to sleep would stop it
    try {
      const b = await makePdf(l, j.title || 'Journal', (i, part) => { bar.value = i + part; say.textContent = `Page ${i + 1} of ${l.length}`; }, () => stop, paper); if (!b) return; const f = new File([b], name, { type: 'application/pdf' }), can = navigator.canShare?.({ files: [f] });
      const save = () => { const a = el('a', { href: URL.createObjectURL(f), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
      out.replaceChildren(el('p', {}, `Ready: ${l.length} ${l.length === 1 ? 'page' : 'pages'}, ${mb(b.size)}.`), can && el('p', { class: 'hint' }, 'On an iPad, tap Share, then Save to Files or Print.') || '', el('footer', {}, btn('Save PDF', save, { class: can ? '' : 'primary' }), can && btn('Share', async () => { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') toast("This device wouldn't open its share menu. Try Save PDF."); } }, { class: 'primary' })));
    } catch (e) { busy = false; out.replaceChildren(el('p', { class: 'err' }, 'The PDF could not be made. ' + (which === 'all' && used.length ? 'Try only the pages with something on them' + (isPoster(paper) ? ', or a smaller paper size.' : '.') : e.message)), el('footer', {}, btn('Back', ask))); } finally { awake?.release().catch(() => {}); }
  }; ask();
}
function menu() {
  const p = ed.page, swap = async dir => { const a = list[at], b = list[at + dir], c = list[at + 2 * dir]; if (!b) return; ed.touchMeta({ order: c ? (b.meta.order + c.meta.order) / 2 : b.meta.order + dir }); await reload(a.id); };
  const it = (l, f, o) => btn(l, () => { d.close(); f(); }, o), MODES = { draw: ['Use fingers to draw too', 'Fingers draw now. Use two fingers to move or zoom.'], move: ['Use fingers to move the page (pen draws)', 'One finger now moves the page. Your pen draws.'], smudge: ['Use fingers to smudge (pen draws)', 'Fingers smudge now. Your pen draws. Use two fingers to move or zoom.'] };
  const d = sheet('Page', el('div', { class: 'menu' }, ...Object.entries(MODES).filter(([k]) => k !== ed.finger()).map(([k, [l, m]]) => it(l, () => { ed.setFinger(k); ed.toolbar(); toast(m); })), it('How to use Kobinnia', () => tour(ed)), it('Fit page to screen', ed.fit), !journal.cover && it('Change layout, shape, paper or date', () => templates(true)), !journal.cover && it('Go to a date', askDate), !journal.cover && list.some(x => canBeFun(x.meta.tpl)) && it(list.some(x => canBeFun(x.meta.tpl) && !x.meta.opt?.fun) ? 'Holiday fun on every calendar' : 'Plain calendars', allFun), !journal.cover && list.some(x => x.meta.opt?.fun && canBeFun(x.meta.tpl)) && it('Choose holidays', () => holidaySheet(redraw)), it('Birthdays and dates', showDates), !journal.cover && it("Today's question", ask), !journal.cover && it(p.meta.mark ? 'Change bookmark' : 'Bookmark this page', bookmark), it('Share or save a picture', ed.sharePicture), ...(journal.cover ? [] : [
    it('Save journal as PDF', pdfSheet), it('Save as my layout', saveLayout),
    it('Copy this page', async () => { await ed.flush(); const b = list[at + 1]?.meta.order ?? p.meta.order + 2, n = { id: uid(), jid: p.jid, meta: { ...p.meta, order: (p.meta.order + b) / 2, u: now() }, items: structuredClone(p.items) }; await db.save('p_' + n.id, n); reload(n.id); }),
    it('Move page earlier', () => swap(-1), { disabled: at < 1 }), it('Move page later', () => swap(1), { disabled: at >= list.length - 1 }),
    it('Delete page', async () => { ed.touchMeta({ del: true }); await reload(''); toast('Page deleted', 'Undo', async () => { const c = await db.get('p_' + p.id); await db.save('p_' + p.id, { ...c, meta: { ...c.meta, del: false, u: now(c.meta.u) } }); if (journal?.id === p.jid) reload(p.id); }, 10000); }, { class: 'danger' }), it('Delete several pages', () => overview(true), { class: 'danger' })])));
}

// ---------- sync ----------
const LABEL = { off: 'Set up sync', wait: 'Syncing', busy: 'Syncing', ok: 'Synced', offline: 'Offline, saved here', error: 'Sync problem' };
const showSync = () => document.querySelectorAll('.sync').forEach(b => { b.dataset.s = sync.state.status; b.querySelector('b').textContent = LABEL[sync.state.status]; });
db.bus.addEventListener('sync', showSync);
let scriptText = ''; const copy = async (t, msg) => { try { await navigator.clipboard.writeText(t); toast(msg); } catch { sheet('Copy this', el('textarea', { class: 'raw', value: t, readOnly: true, onfocus: e => e.target.select() })); } };
async function syncSheet() {
  const c = sync.config();
  if (c) {
    const d = sheet('Google Drive sync', el('p', {}, sync.state.status === 'error' ? sync.state.error : sync.state.at ? 'Last synced at ' + new Date(sync.state.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '. Journals are in the Kobinnia folder in Google Drive.' : LABEL[sync.state.status]),
      el('p', {}, 'To add another device, copy the connection code here and paste it into Kobinnia there. Treat it like a password: anyone who has it can read the journals.'),
      el('footer', {}, btn('Disconnect this device', async () => { d.close(); await sync.disconnect(); toast('Disconnected. Your journals are still on this device and in Drive.'); }, { class: 'danger' }), btn('Sync now', () => { d.close(); sync.now(); }), btn('Copy connection code', () => copy(sync.codeFor(c), 'Connection code copied'), { class: 'primary' })));
    return;
  }
  let key = await db.kvGet('newkey'); if (!key) { key = uid() + uid(); await db.kvSet('newkey', key); }
  try { scriptText ||= await (await fetch('Code.gs.txt')).text(); } catch { return toast('Connect to the internet to set up sync.'); }
  const err = el('p', { class: 'err', role: 'alert' });
  const join = async (conf, b) => { err.textContent = ''; b.disabled = true; try { await sync.connect(conf); d.close(); toast('Connected to Google Drive'); } catch (e) { err.textContent = e instanceof TypeError || e instanceof SyntaxError || e.name === 'AbortError' ? 'No answer from that address. Check that "Who has access" is set to Anyone, then try again.' : e.message; err.scrollIntoView({ block: 'nearest' }); } b.disabled = false; };
  const code = el('input', { type: 'text', placeholder: 'KB1…', 'aria-label': 'Connection code', autocapitalize: 'off', autocomplete: 'off' }), url = el('input', { type: 'text', inputMode: 'url', placeholder: 'https://script.google.com/macros/s/…/exec', 'aria-label': 'Web app URL', autocapitalize: 'off' });
  const b1 = btn('Connect', () => { const v = sync.parseCode(code.value); v ? join(v, b1) : err.textContent = 'That code is incomplete. Copy it again from the other device.'; }, { class: 'primary' });
  const b2 = btn('Connect', () => { const u = url.value.trim(); sync.goodUrl(u) ? join({ url: u, key }, b2) : err.textContent = 'The address should start with https://script.google.com/macros/s/ and end with /exec.'; }, { class: 'primary' });
  const d = sheet('Google Drive sync', err, el('h3', {}, 'Already set up on another device?'), el('p', {}, 'Paste the connection code from that device.'), el('div', { class: 'row' }, code, b1),
    el('h3', {}, 'First device: set up once'), el('p', {}, 'Easiest on a computer signed in to the Google account that should hold the journals.'),
    el('ol', {}, el('li', {}, btn('Copy the script', () => copy(scriptText.replace('__KEY__', key), 'Script copied'))), el('li', {}, 'Open ', el('a', { href: 'https://script.google.com/home/projects/create', target: '_blank', rel: 'noopener' }, 'a new Google script'), ', delete what is there, paste, and save.'),
      el('li', {}, 'Choose Deploy, New deployment, then the gear and Web app.'), el('li', {}, 'Set "Execute as" to Me and "Who has access" to Anyone, then Deploy.'), el('li', {}, 'Choose Authorize access and pick the account. Google warns that the app is unverified, because it is your own script. Choose Advanced, then Go to it, then Allow.'), el('li', {}, 'Copy the Web app URL and paste it here.')),
    el('div', { class: 'row' }, url, b2));
}

// ---------- start ----------
const syncBtn = () => el('button', { type: 'button', class: 'sync', onclick: syncSheet }, icon('cloud'), el('b'));
$('#lib header').append(el('div', { class: 'grow' }), btn('Find', () => search(openAt), { icon: 'find' }), btn('Birthdays and dates', showDates, { icon: 'cal' }), btn('Recently deleted', () => bin(library), { icon: 'bin' }), btn('How to use', () => tour(ed)), syncBtn());
$('#edbar').append(btn('All journals', library, { icon: 'back' }), el('button', { type: 'button', id: 'where', onclick: () => overview() }), el('div', { class: 'grow' }), ...[['undo', 'Undo', () => ed.doUndo()], ['redo', 'Redo', () => ed.doUndo(false)], ['prev', 'Previous page', () => ed.turnPage(-1), 'back'], ['next', 'Next page', () => ed.turnPage(1), 'next'], ['pages', 'All pages', () => overview()], ['plus', 'Add a page', () => templates(false)], ['share', 'Share', () => ed.sharePicture()], ['more', 'Page options', menu]].map(([id, n, f, i]) => { const b = btn(n, f, { icon: i || id }); b.id = id; return b; }), btn('Done', library, { class: 'primary done' }), syncBtn());
db.bus.addEventListener('remote', async e => { if (e.detail.name === 'p_dates') { await dates.load(); if (journal) ed.refresh(); } });
// A journal with a passcode is covered while the app is in the background, and closes again after a minute away.
let left = 0; document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { left = Date.now(); if (journal?.lock) document.body.dataset.away = 1; return; }
  if (left && Date.now() - left > 6e4) { forget(); if (journal?.lock) { document.querySelectorAll('dialog').forEach(d => d.close()); await library(); } } delete document.body.dataset.away;
});
let rt; db.bus.addEventListener('remote', e => { clearTimeout(rt); rt = setTimeout(async () => {
  if (!journal) { if (!document.querySelector('dialog')) library(); return; }
  if (journal.cover) return;
  const id = ed.page?.id, fresh = await db.pages(journal.id); if (!journal || ed.page?.id !== id) return;
  const i = fresh.findIndex(p => p.id === id); if (i < 0) return reload(id); fresh[i] = ed.page; list = fresh; at = i; showMarks(); ed.showArrows(); ed.setFinger(ed.finger()); $('#where small').textContent = `${at + 1} of ${list.length}`; $('#prev').disabled = at < 1; $('#next').disabled = at >= list.length - 1;
}, 400); });
await Promise.all(['400 20px Nunito', '700 20px Nunito', '20px "Patrick Hand"', '20px Caveat', '20px Lora', '20px Pacifico'].map(f => document.fonts.load(f).catch(() => {})));
fonts.init(); await dates.load(); await library(); showSync(); sync.init(); navigator.storage?.persist?.();
document.body.dataset.ready = 1;
// The version this device is running, at the bottom of the journals. While a new one waits to be installed, both are stored, and the older is running.
const version = el('button', { type: 'button', id: 'version', onclick: async () => {
  let newest = 0; try { newest = +(await (await fetch('sw.js', { cache: 'no-store' })).text()).match(/kobinnia-(\d+)/)[1]; } catch { return toast('Could not check for a new version. Is this device online?'); }
  const have = await running(); if (have >= newest) return toast(`Version ${have} is the newest`); const r = await navigator.serviceWorker?.getRegistration(); toast(`Version ${newest} is out. Getting it ready…`); await r?.update().catch(() => {}); if (r?.waiting) offerNew?.(r.waiting);
} }); let offerNew = null;
const running = async () => Math.min(...(await caches.keys()).map(k => +k.match(/^kobinnia-(\d+)$/)?.[1]).filter(Boolean)), showVersion = async () => { const v = await running().catch(() => 0); version.textContent = v && isFinite(v) ? 'Version ' + v : 'Check version'; };
$('#shelf').after(version); showVersion(); navigator.serviceWorker?.ready.then(showVersion);
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; const reg = await navigator.serviceWorker.register('sw.js').catch(() => null);
  const offer = w => toast('A new version of Kobinnia is ready', 'Update', async () => { await ed.flush(); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload()); w.postMessage('go'); }, 60000); offerNew = offer;
  if (reg?.waiting && had) offer(reg.waiting); // missed the message last time
  reg?.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && had) offer(w); }); });
  // A home screen app can stay open for days, so look again whenever she comes back to it.
  let looked = Date.now(); document.addEventListener('visibilitychange', () => { if (document.hidden || !reg) return; if (reg.waiting) offer(reg.waiting); else if (Date.now() - looked > 6e4) { looked = Date.now(); reg.update().catch(() => {}); } });
}
