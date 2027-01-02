import * as db from './store.js';
import { now, uid } from './merge.js';
import { size, PAPERS, pageLabel, spots, drawOver } from './templates.js';
import { isColoring } from './coloring.js';
import { fillAt } from './fill.js';
import { drawCurl } from './curl.js';
import * as D from './draw.js';
import { STICKER_GROUPS, WORD_NAMES, wordOf, ratio, stickerBitmap } from './stickers.js';
import { icon, el, btn, sheet, toast, swatches } from './ui.js';
import * as fonts from './fonts.js';
import { drawSmudged, forgetSmudges, liveSmudge } from './smudge.js';
import { STENCILS, LETTERS, stencilName, drawStencil } from './stencils.js';
import { findShape, strokePoints } from './shapes.js';
import * as mine from './mine.js';
import * as voice from './voice.js';
import { tabBox, PAPER_PATTERNS, EDGES, FRAMES, isSquare, RIBBONS, STAMPS, BITS, isScrap, scrapBitmap, today } from './scrap.js';
import { BRUSHES, PAINTS, isPaint, mixes, rubOut } from './paint.js';

const INK = ['#22282c', '#5b6470', '#d9543f', '#d9694f', '#d58a1f', '#4d8f6b', '#3b82a0', '#3557a8', '#7a67b8', '#c2578a', '#ffffff'];
const PAPERY = ['#f3c6cf', '#f1b8a6', '#f4e2b0', '#c9dfcf', '#cfe0ee', '#ddd2ec', '#f7f1e3', '#d2ab7c', '#5b6b7a', '#ffffff'], CRAFT = ['#d9694f', '#c2578a', '#ee9fb6', '#e8b545', '#5a9d78', '#7db5d6', '#3557a8', '#7a67b8', '#a9b1b8', '#f4ead6', '#33404a'];
const HI = ['#ffe066', '#ffc09f', '#f7a8c4', '#b8e3a8', '#a5dcf0', '#cdbdf2'];
const base = document.querySelector('#base'), live = document.querySelector('#live'), stage = document.querySelector('#stage');
const bg = base.getContext('2d'), lg = live.getContext('2d');
const S = Object.assign({ tool: 'pen', finger: 'draw' }, JSON.parse(localStorage.getItem('tools') || '{}'));
for (const [k, v] of Object.entries({ pen: { c: INK[0], w: 5 }, fine: { c: INK[0], w: 4 }, hi: { c: HI[0], w: 30 }, paint: { b: 'water', c: PAINTS[12], w: 46, a: 85, ws: {} }, fill: { c: PAINTS[12], a: 100 }, smudge: { w: 56, a: 70 }, shape: { c: INK[6], w: 5, kind: 'line' }, erase: { w: 16, mode: 'precise' }, tape: { c: '#ee9fb6', w: 46, pat: 'stripes' }, text: { c: INK[0], size: 34, font: 'Nunito' }, paper: { c: PAPERY[0], pat: 'dots', edge: 'torn', q: 40 }, ribbon: { c: CRAFT[0], k: 'r-satin', w: 34, ws: {} }, stamp: { c: INK[7], name: 'z-postmark', h: 120 }, bit: { c: CRAFT[0] }, flap: { c: PAPERY[3], pat: 'gingham', edge: 'straight', q: 40 }, stencil: { n: 'heart', back: 'paint' } })) S[k] = { ...v, ...S[k] };
const keep = () => localStorage.setItem('tools', JSON.stringify(S));

export let page = null;
let W = 1000, H = 1400; // size of the open page: landscape swaps them
const measure = () => { const s = size(page.meta), changed = s[0] !== W; [W, H] = s; return changed; };
let V = { s: 1, x: 0, y: 0 }, dpr = 1, undo = [], redo = [], sel = null, act = null, batch = null, editing = null;
let stencil = null;
let needBase = false, needLive = false, raf = 0, cost = 0, snap = null, saveT = 0, unsaved = false, onChange = () => {};
export const setHooks = f => onChange = f;

// ---------- drawing to screen ----------
const paint = (b = true) => { needBase ||= b; needLive = true; raf ||= requestAnimationFrame(frame); };
function frame() {
  raf = 0; if (!page) return;
  if (needBase) {
    needBase = false; const t = performance.now();
    bg.setTransform(1, 0, 0, 1, 0, 0); bg.clearRect(0, 0, base.width, base.height);
    if (snap) { const k = V.s / snap.V.s; bg.drawImage(snap.c, (V.x - snap.V.x * k) * dpr, (V.y - snap.V.y * k) * dpr, base.width * k, base.height * k); }
    else {
      bg.setTransform(V.s * dpr, 0, 0, V.s * dpr, V.x * dpr, V.y * dpr);
      bg.save(); bg.shadowColor = 'rgba(20,50,48,.28)'; bg.shadowBlur = 18 * dpr; bg.shadowOffsetY = 4 * dpr; bg.fillStyle = '#fff'; bg.fillRect(0, 0, W, H); bg.restore();
      const skip = new Set(sel?.ids); if (editing?.id) skip.add(editing.id);
      D.drawPage(bg, page, skip, () => paint()); cost = performance.now() - t;
    }
  }
  if (needLive) {
    needLive = false;
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, live.width, live.height);
    lg.setTransform(V.s * dpr, 0, 0, V.s * dpr, V.x * dpr, V.y * dpr);
    live.style.mixBlendMode = act?.item && mixes(act.item) && page.meta.paper !== 'Night' ? 'multiply' : '';
    if (turn) { live.style.mixBlendMode = ''; return drawCurl(lg, turn.sheet, turn.under, turn.paper, turn.P, W, H); }
    if (act?.live) { lg.imageSmoothingQuality = 'high'; lg.drawImage(act.live.canvas, 0, 0, act.live.w, act.live.h); drawOver(lg, page.meta); }
    else if (act?.item) { lg.save(); lg.beginPath(); lg.rect(0, 0, W, H); lg.clip(); D.drawItem(lg, stencil && act.item.t === 's' && !(act.item.k in RIBBONS) ? { ...act.item, cl: stencil } : act.item, false); if (act.item.t === 's') drawOver(lg, page.meta); lg.restore(); }
    if (act?.kind === 'erase' && act.at) { lg.strokeStyle = '#6d777c'; lg.lineWidth = 1.5 / V.s; lg.beginPath(); lg.arc(act.at[0], act.at[1], S.erase.w, 0, 7); lg.stroke(); }
    if (act?.kind === 'lasso') { lg.strokeStyle = '#1f6f68'; lg.lineWidth = 2 / V.s; lg.setLineDash([8 / V.s, 6 / V.s]); lg.beginPath(); act.path.forEach(p => lg.lineTo(...p)); lg.stroke(); lg.setLineDash([]); }
    if (stencil && !turn) drawStencil(lg, stencil);
    if (act?.kind === 'stencil' && act.cl) drawStencil(lg, act.cl);
    if (sel) drawSel();
  }
}
const ident = b => ({ cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, s: 1, rot: 0, dx: 0, dy: 0 });
function drawSel() {
  const m = sel.m, b = sel.box; lg.save();
  lg.translate(m.cx + m.dx, m.cy + m.dy); lg.rotate(m.rot); lg.scale(m.s, m.s); lg.translate(-m.cx, -m.cy);
  const list = D.sorted(page).filter(i => sel.ids.has(i.id)); if (list.some(i => i.t === 'm')) drawSmudged(lg, page.meta, list, 'clear', () => paint(false)); else for (const it of list) D.drawItem(lg, it, page.meta.paper === 'Night', () => paint(false));
  const k = 1 / V.s / m.s, p = 8 * k; lg.strokeStyle = '#1f6f68'; lg.lineWidth = 2 * k; lg.setLineDash([8 * k, 5 * k]); lg.strokeRect(b[0] - p, b[1] - p, b[2] - b[0] + 2 * p, b[3] - b[1] + 2 * p); lg.setLineDash([]);
  lg.beginPath(); lg.moveTo(m.cx, b[1] - p); lg.lineTo(m.cx, b[1] - p - 26 * k); lg.stroke();
  for (const [x, y] of [[b[2] + p, b[3] + p], [m.cx, b[1] - p - 26 * k]]) { lg.fillStyle = '#fff'; lg.beginPath(); lg.arc(x, y, 9 * k, 0, 7); lg.fill(); lg.stroke(); }
  lg.restore();
}
function resize() {
  const r = stage.getBoundingClientRect(); if (!r.width) return; dpr = Math.min(2.5, devicePixelRatio || 1);
  for (const c of [base, live]) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
  fit();
}
export function fit() { const w = stage.clientWidth, h = stage.clientHeight; V.s = Math.min((w - 20) / W, (h - 20) / H); V.x = (w - W * V.s) / 2; V.y = (h - H * V.s) / 2; snap = null; paint(); }
function clampView() { const w = stage.clientWidth, h = stage.clientHeight, m = 90; V.x = Math.min(w - m, Math.max(m - W * V.s, V.x)); V.y = Math.min(h - m, Math.max(m - H * V.s, V.y)); }
new ResizeObserver(() => { if (page && !editing) resize(); }).observe(stage);

// ---------- changes, undo, saving ----------
const begin = () => batch ||= new Map();
function put(id, item) { begin(); if (!batch.has(id)) batch.set(id, page.items[id]); if (item) page.items[id] = item; else if (batch.get(id)) page.items[id] = { id, d: 1 }; else delete page.items[id]; }
function commit() {
  if (!batch) return; const ch = [];
  for (const [id, before] of batch) { const after = page.items[id]; if (before === after || (!before && !after)) continue; if (after) after.u = now(before?.u || 0); ch.push({ id, before, after }); }
  batch = null; if (!ch.length) return;
  undo.push(ch); if (undo.length > 200) undo.shift(); redo = []; persist(); onChange();
}
function apply(ch, side) { for (const c of ch) { const v = c[side], cur = page.items[c.id]; page.items[c.id] = v && !v.d ? { ...v } : { id: c.id, d: 1 }; page.items[c.id].u = now(cur?.u || 0); } }
export function doUndo(back = true) { finish(); const from = back ? undo : redo, to = back ? redo : undo, ch = from.pop(); if (!ch) return; apply(ch, back ? 'before' : 'after'); to.push(ch); persist(); paint(); onChange(); }
export const can = () => ({ undo: undo.length > 0, redo: redo.length > 0 });
function persist() { unsaved = true; clearTimeout(saveT); saveT = setTimeout(flush, 500); }
const late = new Map(); // pages that could not be saved yet
export async function flush() {
  clearTimeout(saveT); if (page && unsaved) { unsaved = false; late.set(page.id, page); } const list = [...late.values()]; late.clear();
  for (const p of list) try { await db.save('p_' + p.id, p); } catch (e) { // keep it, even if she turns the page, and try again soon
    if (!late.has(p.id)) late.set(p.id, p); clearTimeout(saveT); saveT = setTimeout(flush, 3000); toast(e?.name === 'QuotaExceededError' ? 'This page is not saved yet. Free up some space on this device.' : 'This page is not saved yet. Keep Kobinnia open while it tries again.');
  }
}
const openNote = () => D.everything(page).find(i => i.flap && D.lifted.has(i.id));
const tuck = n => { const f = openNote(); return f && D.under(f, n) ? { ...n, in: f.id } : n; };
const newZ = () => Math.max(0, ...Object.values(page.items).map(i => i.z || 0)) + 1;
function finish() { closeText(); if (act) endAct(true); drop(); }
export async function open(p) { voice.stop(); if (page) { finish(); await flush(); } turn = hold = stencil = null; D.lifted.clear(); page = p; measure(); undo = []; redo = []; sel = act = batch = null; toolbar(); resize(); showArrows(); onChange(); }
export const refresh = () => paint();
export async function close() { voice.stop(); finish(); await flush(); turn = hold = stencil = null; D.lifted.clear(); showArrows(false); page = null; }
export const touchMeta = m => { const land = 'land' in m && !!m.land !== !!page.meta.land; finish(); if (land) { const r = D.reshape(page.items, page.meta, m.land, now); page.items = r.items; m = { ...m, fit: r.fit }; undo = []; redo = []; } page.meta = { ...page.meta, ...m, u: now(page.meta.u) }; persist(); if (measure()) fit(); paint(); onChange(); };
db.bus.addEventListener('remote', e => {
  if (!page) return; const { name, data } = e.detail;
  if (name[0] === 'a') { forgetSmudges(); return paint(); }
  if (name !== 'p_' + page.id) return;
  for (const id in data.items) { const a = page.items[id], b = data.items[id]; if (batch?.has(id) || editing?.id === id) continue; if (!a || b.u > a.u) page.items[id] = b; }
  if (data.meta.u > page.meta.u) { page.meta = data.meta; if (measure()) fit(); }
  if (sel) { for (const id of sel.ids) if (!page.items[id] || page.items[id].d) sel.ids.delete(id); if (!sel.ids.size) drop(); }
  paint(); onChange();
});

// ---------- selection ----------
// A smudge goes along with the things it smudged, as long as nothing else was smudged with them.
function follow(ids) {
  const got = new Set(ids), all = D.sorted(page), add = []; if (!all.some(i => i.t === 'm')) return ids;
  for (const m of all) if (m.t === 'm' && !got.has(m.id)) { const b = D.bounds(m), hits = all.filter(i => { if (i.t === 'm' || i.z >= m.z) return false; const q = D.bounds(i); if (q[0] > b[2] || q[2] < b[0] || q[1] > b[3] || q[3] < b[1]) return false; for (let k = 0; k < m.pts.length; k += 6) if (D.hit(i, m.pts[k], m.pts[k + 1], m.w / 2)) return true; return false; }); if (hits.length && hits.every(i => got.has(i.id))) add.push(m.id); }
  return [...ids, ...add];
}
// A flip-up note takes what is under it and stuck on it along.
function withNotes(ids) { const got = new Set(ids); for (const id of ids) { const f = page.items[id]; if (f?.flap) for (const i of D.everything(page)) if (i.in === id || D.onFront(f, i)) got.add(i.id); } return [...got]; }
function pick(ids) {
  drop(); ids = withNotes(ids.filter(i => page.items[i] && !page.items[i].d)); if (!ids.some(i => page.items[i].t !== 'm')) return; ids = follow(ids); if (!ids.length) return;
  const bs = ids.map(i => D.bounds(page.items[i])), box = [0, 1].map(k => Math.min(...bs.map(b => b[k]))).concat([2, 3].map(k => Math.max(...bs.map(b => b[k]))));
  sel = { ids: new Set(ids), box, m: ident(box) }; paint(); toolbar();
}
function bake() { const m = sel.m; if (m.s === 1 && !m.rot && !m.dx && !m.dy) return; const ids = [...sel.ids]; for (const id of ids) put(id, D.transform(page.items[id], m)); commit(); sel = null; pick(ids); }
function drop() { if (sel) { sel = null; paint(); toolbar(); } }
const each = f => { const ids = [...sel.ids]; let z = newZ(); D.everything(page).filter(i => ids.includes(i.id)).forEach(i => f(i, z++)); commit(); paint(); };
const selActs = {
  Duplicate() { const made = [], ids = new Map([...sel.ids].map(i => [i, uid()])); each((i, z) => { const n = D.transform({ ...i, id: ids.get(i.id), z, ...(ids.has(i.in) ? { in: ids.get(i.in) } : {}) }, { cx: 0, cy: 0, s: 1, rot: 0, dx: 30, dy: 30 }); delete n.u; put(n.id, n); made.push(n.id); }); pick(made); },
  'To front'() { each((i, z) => put(i.id, { ...i, z })); }, 'To back'() { const lo = Math.min(...Object.values(page.items).map(i => i.z || 0)) - sel.ids.size - 1; let k = 0; each(i => put(i.id, { ...i, z: lo + k++ })); },
  Delete() { each(i => put(i.id, null)); drop(); }, Done() { drop(); }
};
const inPoly = (x, y, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
function lasso(path) {
  return D.sorted(page).filter(i => { if (i.t === 's' || i.t === 'm') { let n = 0; for (let k = 0; k < i.pts.length; k += 3) n += inPoly(i.pts[k], i.pts[k + 1], path); return n > i.pts.length / 6; } if (i.t === 'w') return inPoly((i.pts[0] + i.pts[2]) / 2, (i.pts[1] + i.pts[3]) / 2, path); return inPoly(i.x, i.y, path); }).map(i => i.id);
}

// ---------- turning pages ----------
let turn = null, hold = null, busy = false, queued = 0, turner = null;
export const setTurner = t => turner = t;
// The arrows are always there. They are made once and only updated, because a tap on a button that gets replaced halfway is lost.
// Touches on them go through the stage like a corner does, so a tap that slides a little still counts, and a drag curls the page.
let arrowAt = 0; const go = dir => dir > 0 && !turner.peek(1) ? turner.more() : turnPage(dir), arrow = dir => btn('', () => { if (performance.now() - arrowAt > 800) go(dir); }, { icon: dir > 0 ? 'next' : 'back' }); // a click with no touch before it is a keyboard or screen reader
const back = arrow(-1), ahead = arrow(1), arrows = el('div', { id: 'turn' }, back, ahead); stage.append(arrows);
export function showArrows(on = true) {
  on = on && !!page && !!turner && !solo(); arrows.classList.toggle('on', on); if (!on) return;
  const more = !turner.peek(1), name = (b, l) => { b.title = l; b.setAttribute('aria-label', l); }; name(back, 'Previous page'); name(ahead, more ? 'Add a page' : 'Next page'); back.setAttribute('aria-disabled', String(!turner.peek(-1)));
  if (ahead.more !== more) { ahead.more = more; ahead.replaceChildren(icon(more ? 'plus' : 'next')); }
}
function bitmap(p) {
  const c = document.createElement('canvas'), k = V.s * dpr; c.width = Math.ceil(W * k); c.height = Math.ceil(H * k); const g = c.getContext('2d');
  const [w, h] = size(p.meta), z = Math.min(W / w, H / h); // a page of the other shape is shown small until the turn ends
  const go = () => { g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#dfe9e6'; g.fillRect(0, 0, W, H); g.translate((W - w * z) / 2, (H - h * z) / 2); g.scale(z, z); D.drawPage(g, p, null, () => { go(); if (turn) paint(false); }); }; go(); return c;
}
function startTurn(dir) {
  const other = turner.peek(dir); if (!other) return false;
  finish(); fit(); const top = dir > 0 ? page : other;
  turn = { dir, other, sheet: bitmap(top), under: bitmap(dir > 0 ? other : page), paper: PAPERS[top.meta.paper] || '#fff', P: [dir * W, H] }; paint(false); return true;
}
const smooth = matchMedia('(prefers-reduced-motion: reduce)');
async function endTurn(ok) {
  const t = turn, from = t.P, to = [(ok ? -t.dir : t.dir) * W, H], ms = smooth.matches ? 0 : 180 + 380 * Math.abs(to[0] - from[0]) / (2 * W), lift = H - from[1] < 40 && ok ? .16 * H : 0; busy = true;
  try {
    if (ms) await new Promise(done => { const t0 = performance.now(), step = n => { if (turn !== t) return done(); const q = Math.min(1, Math.max(0, (n - t0) / ms)), z = q < .5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2; t.P = [from[0] + (to[0] - from[0]) * z, from[1] + (to[1] - from[1]) * z - Math.sin(Math.PI * z) * lift]; paint(false); q < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); });
    if (turn === t && ok) await turner.commit(t.other);
  } finally { busy = false; if (turn === t) turn = null; paint(); }
  showArrows();
  const q = queued; queued = 0; if (q && page) turnPage(q);
}
export function turnPage(dir) { if (!page) return; if (busy || turn) { queued = dir; return; } if (startTurn(dir)) return endTurn(true); }
// Which bottom corner of the page a touch landed on: 1 right, -1 left, 0 neither.
function corner(e) {
  const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, z = Math.min(64, W * V.s * .14), R = V.x + W * V.s, B = V.y + H * V.s;
  return y < B - z ? 0 : x > R - z ? 1 : x < V.x + z ? -1 : 0;
}
const solo = () => page.meta.tpl === 'cover'; // a cover has no pages to turn, so its corners are free to draw on
const atFit = () => V.s <= Math.min((stage.clientWidth - 20) / W, (stage.clientHeight - 20) / H) * 1.03;
// A quick finger tap on a date opens the page for it. Titles only count when a finger never draws.
const dateAt = (e, titles) => { const [x, y] = toPage(e); return spots(page.meta).find(s => (titles || !s.title) && x >= s.box[0] && x < s.box[0] + s.box[2] && y >= s.box[1] && y < s.box[1] + s.box[3]); };
let inkAt = 0;
const startHold = (e, zone) => hold = { id: e.pointerId, zone, x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), t0: performance.now(), v: 0 };
function moveHold(e) {
  const h = hold, dx = e.clientX - h.x, dy = e.clientY - h.y, t = performance.now();
  if (t > h.lt) { h.v = .6 * h.v + .4 * (e.clientX - h.lx) / (t - h.lt); h.lx = e.clientX; h.lt = t; }
  if (!h.dir) {
    const far = Math.hypot(dx, dy); if (far < 12) return; const dir = dx < 0 ? 1 : -1; if (h.zone && dir !== h.zone && far < 40) return; // a sloppy tap
    if (h.zone ? dir !== h.zone : !atFit() || Math.abs(dx) < Math.abs(dy) * 1.2) { hold = null; if (S.finger === 'move' && touches.size) { startGesture(); pinch = pinchFrom(); } return; }
    if (!startTurn(dir)) { hold = null; if (dir > 0) toast('This is the last page.', 'Add a page', () => turner.more()); return; }
    h.dir = dir;
  }
  turn.P = [h.dir > 0 ? W + Math.min(0, dx) / V.s : -W + 2 * Math.max(0, dx) / V.s, H + Math.min(0, dy) / V.s * .6]; paint(false);
}
function endHold(ok, e) {
  const h = hold; hold = null; if (!h.dir) { const to = ok && !h.zone && performance.now() - h.t0 < 350 && dateAt(e, true); if (to) return turner.jump(to); if (ok) { closeText(); if (h.zone && performance.now() - h.t0 < 700) go(h.zone); } return; }
  const tap = h.zone && performance.now() - h.t0 < 400 && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 32;
  const far = -h.dir * (e.clientX - h.x) / (W * V.s), v = performance.now() - h.lt > 120 ? 0 : -h.dir * h.v; endTurn(ok && (tap || far > .3 && v > -.3 || far > .06 && v > .45));
}
function dropHold() { if (hold?.dir) { turn = null; paint(); } hold = null; }

// ---------- pen, finger and mouse ----------
const touches = new Map(), ignored = new Set(); let penAt = 0, pinch = null, penDown = false;
const toPage = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left - V.x) / V.s, (e.clientY - r.top - V.y) / V.s]; };
const r1 = v => Math.round(v * 10) / 10;
const press = e => e.pointerType === 'pen' ? Math.round(Math.min(1, Math.max(.05, e.pressure || .5)) * 100) / 100 : .5;

const startLive = () => liveSmudge(page, D.sorted(page), Math.min(1.5, Math.max(.75, V.s * dpr)));
// The little tab on a flip-up note, if (x, y) is on one.
function tabAt(x, y) { return D.sorted(page).reverse().find(f => { if (!f.flap) return false; const a = -(f.rot || 0), dx = x - f.x, dy = y - f.y, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a), b = tabBox(f, D.lifted.has(f.id)), p = 8 / V.s; return u > b[0] - p && u < b[0] + b[2] + p && v > b[1] - p && v < b[1] + b[3] + p; }); }
// The round play button on a voice note, if (x, y) is on one that nothing covers.
function voiceAt(x, y) { const f = D.sorted(page).reverse().find(i => ['v', 'p', 'i'].includes(i.t) && D.hit(i, x, y, 0)); if (f?.t !== 'v') return; const a = -(f.rot || 0), dx = x - f.x, dy = y - f.y, b = voice.button(f), u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a); return Math.hypot(u - b.x, v - b.y) < b.r + 6 / V.s ? f : undefined; }
function flip(f) { closeText(); drop(); if (D.lifted.has(f.id)) D.lifted.delete(f.id); else { D.lifted.clear(); D.lifted.add(f.id); } forgetSmudges(); paint(); toolbar(); }
function startAct(e) {
  const [x, y] = toPage(e), t = e.pointerType === 'touch' && S.finger === 'smudge' && !['select', 'text', 'fill'].includes(S.tool) ? 'smudge' : S.tool, o = S[t]; closeText(true);
  const tab = t === 'erase' ? null : tabAt(x, y), talk = t === 'erase' || t === 'select' || tab ? null : voiceAt(x, y);
  act = { id: e.pointerId, t0: performance.now(), touch: e.pointerType === 'touch', x0: x, y0: y, sx: e.clientX, sy: e.clientY };
  if (tab) { act.kind = 'tab'; act.note = tab; }
  else if (talk) { act.kind = 'talk'; act.note = talk; }
  else if (t === 'pen' || t === 'fine' || t === 'hi') act.item = { t: 's', k: t, c: o.c, w: o.w, pts: [r1(x), r1(y), press(e)] };
  else if (t === 'smudge') { act.item = { t: 'm', w: o.w, a: o.a / 100, pts: [r1(x), r1(y), .5] }; act.live = startLive(); act.live.run(act.item); }
  else if (t === 'paint') act.item = { t: 's', k: o.b, c: o.c, w: o.w, a: o.a / 100, sd: 1 + Math.random() * 9998 | 0, pts: [r1(x), r1(y), press(e)] };
  else if (t === 'shape') act.item = { t: 's', k: 'shape', c: o.c, w: o.w, pts: [x, y, .5] };
  else if (t === 'tape') act.item = { t: 'w', c: o.c, w: o.w, pat: o.pat, pts: [x, y, x, y] };
  else if (t === 'ribbon') act.item = { t: 's', k: o.k, c: o.c, w: o.w, pts: [r1(x), r1(y), .5] };
  else if (t === 'stencil') act.kind = 'stencil';
  else if (t === 'paper' || t === 'flap') act.item = { t: 'p', ...(t === 'flap' ? { flap: 1 } : {}), c: o.c, pat: o.pat, edge: o.edge, q: o.q, sd: 1 + Math.random() * 900 | 0, x, y, w: 1, h: 1, rot: 0 };
  else if (t === 'stamp') { const b = scrapBitmap(o.name, o.c); act.item = { t: 'k', name: o.name, c: o.c, ...(STAMPS[o.name][3] ? { tx: today() } : {}), x: r1(x), y: r1(y), h: o.h, w: o.h * b.width / b.height, rot: (Math.random() - .5) * .14 }; }
  else if (t === 'erase') { act.kind = 'erase'; begin(); eraseAt(x, y); }
  else if (t === 'text' || t === 'fill') act.kind = t;
  else if (t === 'select') {
    if (sel) {
      const b = sel.box, m = sel.m, k = 1 / V.s, near = (a, c) => Math.hypot(x - a, y - c) < 26 * k;
      if (near(b[2] + 8 * k, b[3] + 8 * k)) act.kind = 'size'; else if (near(m.cx, b[1] - 34 * k)) act.kind = 'turn'; else if (x > b[0] - 12 * k && x < b[2] + 12 * k && y > b[1] - 12 * k && y < b[3] + 12 * k) act.kind = 'move';
    }
    if (!act.kind) { drop(); act.kind = 'lasso'; act.path = [[x, y]]; }
  }
  paint(false);
}
// Holding still at the end of a line makes it straight. Until she lifts, moving the end aims it.
// Real hands drift and tremble, so "still" means staying within a small circle, and the wiggles made while holding are ignored.
const HOLD = 480, STILL = 11, canStraighten = it => it?.t === 's' && it.k !== 'shape';
function watchHold(e) {
  const a = act; if (!canStraighten(a.item) || a.straight) return; const t = performance.now(); (a.trail ||= []).push([t, e.clientX, e.clientY]); while (a.trail.length > 2 && a.trail[1][0] < t - HOLD - 200) a.trail.shift();
  a.hold ||= setInterval(() => {
    if (act !== a || a.straight) return clearInterval(a.hold); const now = performance.now(), near = a.trail.filter(q => q[0] > now - HOLD), l = a.trail.at(-1); if (now - a.t0 < HOLD) return;
    const before = a.trail.filter(q => q[0] <= now - HOLD).at(-1); if (!before) return; const all = [before, ...near], x = all.reduce((n, q) => n + q[1], 0) / all.length, y = all.reduce((n, q) => n + q[2], 0) / all.length;
    if (all.some(q => Math.hypot(q[1] - x, q[2] - y) > STILL)) { a.tried = 0; return; } if (a.tried) return; a.tried = 1;
    const shape = nearlyStraight(a.item.pts) ? null : findShape(a.item.pts, 1 / V.s); if (!shape && !nearlyStraight(a.item.pts)) return;
    a.straight = 1; clearInterval(a.hold); if (shape) { const m = [0, 1].map(k => (Math.min(...shape.line.map(q => q[k])) + Math.max(...shape.line.map(q => q[k]))) / 2); a.shape = shape; a.mid = m; a.grab = toPage({ clientX: l[1], clientY: l[2] }); } aim(a, ...toPage({ clientX: l[1], clientY: l[2] }));
  }, 60);
}
function nearlyStraight(p) { // a wobbly or slightly bowed line counts, handwriting and real curves do not
  const n = p.length, x = p[0], y = p[1], ex = p[n - 3], ey = p[n - 2], dx = ex - x, dy = ey - y, d = Math.hypot(dx, dy), u = 1 / V.s; if (d < 36 * u) return false;
  let len = 0, off = 0, a = x, b = y, end = n; while (end > 3 && Math.hypot(p[end - 3] - ex, p[end - 2] - ey) < STILL * 1.6 * u) end -= 3; // leave out the part made while holding
  for (let i = 3; i < end; i += 3) { const s = Math.hypot(p[i] - a, p[i + 1] - b); if (s < 7 * u) continue; len += s; a = p[i]; b = p[i + 1]; off = Math.max(off, Math.abs((a - x) * dy - (b - y) * dx) / d); }
  return len + Math.hypot(ex - a, ey - b) < d * 1.32 + 8 * u && off < d * .2 + 5 * u;
}
function aim(a, x, y) {
  const p = a.item.pts, n = p.length / 3; a.press ??= Math.round(p.reduce((s, v, i) => s + (i % 3 === 2 ? v : 0), 0) / n * 100) / 100;
  if (a.shape) { // still holding, moving in or out resizes it
    if (!a.sized && a.fixed) { if (Math.hypot(x - a.grab[0], y - a.grab[1]) * V.s < 14) return; a.sized = 1; } a.fixed = 1; const [cx, cy] = a.mid, k = a.sized ? Math.min(8, Math.max(.15, Math.hypot(x - cx, y - cy) / (Math.hypot(a.grab[0] - cx, a.grab[1] - cy) || 1))) : 1;
    a.item = { ...a.item, pts: strokePoints({ ...a.shape, line: a.shape.line.map(q => [cx + (q[0] - cx) * k, cy + (q[1] - cy) * k]) }, a.press) }; return paint(false);
  }
  let dx = x - a.x0, dy = y - a.y0; if (Math.abs(dy) < Math.abs(dx) * .045) dy = 0; else if (Math.abs(dx) < Math.abs(dy) * .045) dx = 0; // level or upright when it is close
  const k = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12)), pts = []; for (let i = 0; i <= k; i++) pts.push(r1(a.x0 + dx * i / k), r1(a.y0 + dy * i / k), a.press); a.item = { ...a.item, pts }; paint(false);
}
function moveAct(e) {
  watchHold(e); if (act.straight) return aim(act, ...toPage(e));
  const [x, y] = toPage(e), it = act.item, far = Math.hypot(x - act.x0, y - act.y0);
  if (it?.k === 'shape') it.pts = shape(act.x0, act.y0, x, y);
  else if (it?.t === 'w') { let ty = y, tx = x; if (Math.abs(y - act.y0) < 14) ty = act.y0; else if (Math.abs(x - act.x0) < 14) tx = act.x0; it.pts = [act.x0, act.y0, tx, ty].map(r1); }
  else if (it?.t === 'k') { it.x = r1(x); it.y = r1(y); }
  else if (it?.t === 'p') { it.w = Math.max(1, r1(Math.abs(x - act.x0))); it.h = Math.max(1, r1(Math.abs(y - act.y0))); it.x = r1((x + act.x0) / 2); it.y = r1((y + act.y0) / 2); }
  else if (it) {
    const min = it.t === 'm' ? 2 : isPaint(it) ? Math.min(3, Math.max(1, it.w * .04)) : .8; let ev = e.getCoalescedEvents?.() || []; if (!ev.length) ev = [e];
    for (const c of ev) { const [a, b] = toPage(c), n = it.pts.length; if (Math.hypot(a - it.pts[n - 3], b - it.pts[n - 2]) > min) it.pts.push(r1(a), r1(b), press(c)); }
    act.live?.run(it);
    act.item = { ...it }; // new object, so the cached outline is rebuilt
  } else if (act.kind === 'erase') { const [a, b] = act.at, n = Math.ceil(Math.hypot(x - a, y - b) / (S.erase.w * .7)) || 1; for (let i = 1; i <= n; i++) eraseAt(a + (x - a) * i / n, b + (y - b) * i / n); }
  else if (act.kind === 'lasso') act.path.push([x, y]);
  else if (act.kind === 'stencil') { const m = Math.max(Math.abs(x - act.x0), Math.abs(y - act.y0), 1); act.cl = { n: S.stencil.n, x: r1(act.x0 + Math.sign(x - act.x0 || 1) * m / 2), y: r1(act.y0 + Math.sign(y - act.y0 || 1) * m / 2), w: r1(m), h: r1(m) }; }
  else if (act.kind === 'tab') ;
  else if (sel && act.kind !== 'text' && act.kind !== 'fill') {
    const m = sel.m;
    if (act.kind === 'move') { m.dx = x - act.x0; m.dy = y - act.y0; }
    if (act.kind === 'size') m.s = Math.max(.05, Math.hypot(x - m.cx, y - m.cy) / Math.hypot(act.x0 - m.cx, act.y0 - m.cy));
    if (act.kind === 'turn') { let r = Math.atan2(x - m.cx, m.cy - y); const q = Math.round(r / (Math.PI / 4)) * Math.PI / 4; if (Math.abs(r - q) < .06) r = q; m.rot = r; }
  }
  act.far = Math.max(act.far || 0, far * V.s); if (it && it !== act.item) return paint(false); if (it?.k === 'shape' || it?.t === 'w') act.item = { ...it }; paint(false);
}
function endAct(ok, e) {
  const a = act; act = null; if (!a) return; clearInterval(a.hold);
  if (a.kind === 'erase') { if (ok) { if (a.wipe) { const n = tuck({ ...a.wipe, id: uid(), z: newZ() }); put(n.id, n); } commit(); } else { for (const [id, b] of batch || []) if (b) page.items[id] = b; else delete page.items[id]; batch = null; } return paint(); }
  const heard = ok && (a.far || 0) < 14 && (a.kind === 'talk' || ['move', 'lasso'].includes(a.kind)) && voiceAt(a.x0, a.y0); if (heard) voice.play(heard); if (a.kind === 'talk') return paint(false);
  if (sel && ['move', 'size', 'turn'].includes(a.kind)) { if (ok) bake(); else sel.m = ident(sel.box); return paint(false); }
  if (!ok) return paint(false);
  if (a.kind === 'tab') { if ((a.far || 0) < 24) flip(a.note); return paint(false); }
  if (a.kind === 'stencil') { stencil = (a.far || 0) < 12 ? { n: S.stencil.n, x: r1(a.x0), y: r1(a.y0), w: 320, h: 320 } : a.cl; if (stencil.w < 40) stencil = null; else { S.tool = ['pen', 'fine', 'hi', 'paint'].includes(S.stencil.back) ? S.stencil.back : 'paint'; keep(); toolbar(); } return paint(false); }
  if (a.kind === 'text') { if ((a.far || 0) < 12) textAt(a.x0, a.y0); return; }
  if (a.kind === 'fill') { if ((a.far || 0) < 16) pour(a.x0, a.y0); return paint(false); }
  if (a.kind === 'lasso') { if ((a.far || 0) < 8) { const h = D.sorted(page).reverse().find(i => i.t !== 'm' && D.hit(i, a.x0, a.y0, 8 / V.s)); if (h) pick([h.id]); } else pick(lasso(a.path)); return paint(); }
  const it = a.item;
  if (a.touch && e && !stencil && (it.t === 'm' || (it.t === 's' && it.k !== 'shape' && !isPaint(it) && !(it.k in RIBBONS)))) {
    const t = performance.now(), writing = t - inkAt < 1500, to = !writing && (a.far || 0) < 8 && t - a.t0 < 300 && dateAt(e); if (to) { paint(false); return turner.jump(to); } inkAt = t;
  }
  if (it.t === 'p') { if ((a.far || 0) < 12) Object.assign(it, { x: a.x0, y: a.y0, w: 300, h: 220 }); else if (Math.min(it.w, it.h) < (it.flap ? 60 : 14)) return paint(false); }
  if (it.t === 'm' && (a.far || 0) < 3) return paint(false);
  if ((it.t === 'w' && Math.hypot(it.pts[2] - it.pts[0], it.pts[3] - it.pts[1]) < 15) || (it.k === 'shape' && it.pts.length < 6)) return paint(false);
  const done = tuck({ ...it, ...(stencil && it.t === 's' && !(it.k in RIBBONS) ? { cl: stencil } : {}), id: uid(), z: newZ() }); if (done.cl) { const b = D.bounds(done), c = done.cl; if (b[2] - b[0] <= 0 || b[3] - b[1] <= 0 || b[0] > c.x + c.w / 2 || b[2] < c.x - c.w / 2 || b[1] > c.y + c.h / 2 || b[3] < c.y - c.h / 2) return paint(false); } put(done.id, done); commit();
  if (!snap && !needBase && done.t !== 'm' && !isColoring(page.meta.tpl)) { bg.setTransform(V.s * dpr, 0, 0, V.s * dpr, V.x * dpr, V.y * dpr); bg.save(); bg.beginPath(); bg.rect(0, 0, W, H); bg.clip(); D.drawItem(bg, done, page.meta.paper === 'Night'); bg.restore(); paint(false); } else paint();
}
function pour(x, y) {
  const r = fillAt(page, x, y), o = S.fill; if (!r) return;
  if (r.change) { if (r.change.c === o.c && (r.change.t !== 'f' || (r.change.a ?? 1) === o.a / 100)) return; put(r.change.id, { ...r.change, c: o.c, ...(r.change.t === 'f' ? { a: o.a / 100 } : {}) }); commit(); return paint(); }
  const n = tuck({ ...r.item, c: o.c, a: o.a / 100, id: uid(), z: 0 }), mates = r.list.filter(i => (i.in || '') === (n.in || '')), k = mates.indexOf(r.floor), next = mates[k + 1];
  n.z = !next ? newZ() : k < 0 ? next.z - 1 : (mates[k].z + next.z) / 2; put(n.id, n); commit(); paint();
  if (r.whole) toast('That filled the whole page. If you meant a shape, close its gap and try again.', 'Undo', () => doUndo(), 6000);
}
function shape(x0, y0, x, y) {
  const o = [], add = (a, b) => o.push(r1(a), r1(b), .5), k = S.shape.kind;
  if (k === 'line') { if (Math.abs(y - y0) < 10) y = y0; else if (Math.abs(x - x0) < 10) x = x0; add(x0, y0); add(x, y); }
  if (k === 'arrow') { const a = Math.atan2(y - y0, x - x0), h = 14 + S.shape.w * 2.5; add(x0, y0); add(x, y); add(x - h * Math.cos(a - .5), y - h * Math.sin(a - .5)); add(x, y); add(x - h * Math.cos(a + .5), y - h * Math.sin(a + .5)); }
  if (k === 'box') [[x0, y0], [x, y0], [x, y], [x0, y], [x0, y0]].forEach(p => add(...p));
  if (k === 'circle') for (let i = 0; i <= 60; i++) add((x0 + x) / 2 + (x - x0) / 2 * Math.cos(i / 60 * 2 * Math.PI), (y0 + y) / 2 + (y - y0) / 2 * Math.sin(i / 60 * 2 * Math.PI));
  return o;
}
function eraseAt(x, y) {
  act.at = [x, y]; const r = S.erase.w; let hit = false;
  // On smudged paint the eraser becomes a layer of its own: rubbing out the lines underneath would change the smudge elsewhere.
  if (S.erase.mode !== 'whole' && !act.wipe && D.sorted(page).some(i => i.t === 'm' && !i.d && !i.er && D.hit(i, x, y, r))) { act.wipe = { t: 'm', er: 1, w: r * 2, pts: [] }; act.live = startLive(); }
  if (act.wipe) { act.wipe.pts.push(r1(x), r1(y), .5); act.live.run(act.wipe); return paint(false); }
  for (const it of D.sorted(page)) {
    if (it.d || it.er || (it.t !== 's' && it.t !== 'w' && !(it.t === 'f' && S.erase.mode !== 'whole') && !(it.t === 'm' && S.erase.mode === 'whole'))) continue; const b = D.bounds(it); if (x < b[0] - r || x > b[2] + r || y < b[1] - r || y > b[3] + r) continue;
    if (S.erase.mode === 'whole' || it.t === 'w') { if (S.erase.mode === 'whole' && D.hit(it, x, y, r)) { put(it.id, null); hit = true; } continue; }
    if (isPaint(it) || it.t === 'f') { if (D.hit(it, x, y, r)) { act.rub ||= new Set(); put(it.id, rubOut(it, x, y, r, act.rub.has(it.id))); act.rub.add(it.id); hit = true; } continue; }
    const bits = D.cut(it, x, y, r); if (!bits) continue; hit = true; put(it.id, null);
    for (const pts of bits) { const n = { ...it, id: uid(), pts }; delete n.u; put(n.id, n); }
  }
  // Paper, stamps, stickers and photos come off in one piece.
  if (S.erase.mode === 'whole' && !hit) { const it = D.sorted(page).reverse().find(i => (i.t === 'p' || i.t === 'f' || (i.t === 'k' && isScrap(i.name))) && D.hit(i, x, y, 0)); if (it && !act.took) { for (const id of withNotes([it.id])) put(id, null); hit = act.took = true; } }
  if (hit) paint();
}
function startGesture() { if (cost > 12 && !snap) { const c = document.createElement('canvas'); c.width = base.width; c.height = base.height; c.getContext('2d').drawImage(base, 0, 0); snap = { c, V: { ...V } }; } }
let gestT; const endGesture = () => { clearTimeout(gestT); gestT = setTimeout(() => { snap = null; paint(); }, 90); };
function zoomAt(px, py, k) { const s = Math.min(9, Math.max(.15, V.s * k)); k = s / V.s; V = { s, x: px - (px - V.x) * k, y: py - (py - V.y) * k }; }
function pinchFrom() { const p = [...touches.values()], r = stage.getBoundingClientRect(); if (p.length === 1) return { n: 1, x: p[0].x - r.left, y: p[0].y - r.top, d: 1 }; return { n: 2, x: (p[0].x + p[1].x) / 2 - r.left, y: (p[0].y + p[1].y) / 2 - r.top, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1 }; }

stage.addEventListener('pointerdown', e => {
  const on = e.target.closest('#turn button'), way = on === ahead ? 1 : on ? -1 : 0; if (!page || (!on && e.target.closest('textarea,button'))) return; e.preventDefault(); if (way) arrowAt = performance.now();
  if (busy) { if (way && !penDown) turnPage(way); return ignored.add(e.pointerId); }
  if (way && e.pointerType === 'pen') { dropHold(); try { stage.setPointerCapture(e.pointerId); } catch {} return startHold(e, way); }
  if (e.pointerType === 'pen') {
    // The palm usually lands just before the pen tip: throw that mark away.
    penDown = true; penAt = performance.now(); dropHold(); if (act?.touch) endAct(false); if (pinch) { pinch = null; endGesture(); }
    for (const id of touches.keys()) ignored.add(id); touches.clear();
    if (S.finger === 'draw' && !localStorage.getItem('penHint')) { localStorage.setItem('penHint', 1); toast('Pen found. Want fingers to move the page instead of drawing?', 'Yes', () => { S.finger = 'move'; keep(); toolbar(); }, 9000); }
    try { stage.setPointerCapture(e.pointerId); } catch {} if (act) endAct(true); return startAct(e);
  }
  if (e.pointerType === 'mouse') { if (e.button || act || hold) return; try { stage.setPointerCapture(e.pointerId); } catch {} const z = way || (solo() ? 0 : corner(e)); return z ? startHold(e, z) : startAct(e); }
  if (penDown || (penAt && performance.now() - penAt < 500) || (penAt && Math.max(e.width, e.height) > 70)) return ignored.add(e.pointerId);
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 1 && !way && S.tool !== 'erase' && (tabAt(...toPage(e)) || voiceAt(...toPage(e)))) return startAct(e);
  if (touches.size === 1) {
    const z = way || (solo() ? 0 : corner(e)), palm = !way && penAt && Math.max(e.width, e.height) > 42;
    if (z && palm) { touches.delete(e.pointerId); return ignored.add(e.pointerId); }
    if (z || (!solo() && S.finger === 'move' && !['text', 'select', 'smudge', 'fill'].includes(S.tool))) return startHold(e, z);
  } else dropHold();
  if (touches.size === 1 && (S.finger !== 'move' || S.tool === 'smudge')) return startAct(e);
  if (touches.size === 1 && (S.tool === 'text' || S.tool === 'select' || S.tool === 'fill')) return startAct(e);
  if (touches.size === 2 && act?.touch) { if (performance.now() - act.t0 > 400 && act.far > 20) { touches.delete(e.pointerId); return ignored.add(e.pointerId); } endAct(false); }
  if (touches.size <= 2) { startGesture(); pinch = pinchFrom(); }
});
stage.addEventListener('pointermove', e => {
  if (!page || ignored.has(e.pointerId)) return;
  if (e.pointerType === 'pen' && penDown) penAt = performance.now();
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (hold?.id === e.pointerId) return moveHold(e);
  if (act?.id === e.pointerId) return moveAct(e);
  if (pinch && touches.has(e.pointerId)) { const q = pinchFrom(); if (q.n !== pinch.n) { pinch = q; return; } V.x += q.x - pinch.x; V.y += q.y - pinch.y; if (q.n === 2) zoomAt(q.x, q.y, q.d / pinch.d); clampView(); pinch = q; paint(); }
});
const up = ok => e => {
  if (e.pointerType === 'pen') { penDown = false; penAt = performance.now(); }
  touches.delete(e.pointerId); if (ignored.delete(e.pointerId)) return;
  if (hold?.id === e.pointerId) return endHold(ok, e);
  if (act?.id === e.pointerId) endAct(ok || act.item?.pts?.length > 12, e);
  if (pinch) { if (touches.size) pinch = pinchFrom(); else { pinch = null; endGesture(); } }
};
stage.addEventListener('pointerup', up(true)); stage.addEventListener('pointercancel', up(false));
// Stops iPad Scribble, text selection and double-tap zoom from stealing strokes.
for (const t of ['touchstart', 'touchmove']) stage.addEventListener(t, e => { if (!e.target.closest('textarea,button')) e.preventDefault(); }, { passive: false });
stage.addEventListener('contextmenu', e => e.preventDefault());
stage.addEventListener('wheel', e => { if (!page) return; e.preventDefault(); const r = stage.getBoundingClientRect(); startGesture(); if (e.ctrlKey) zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY / 200)); else { V.x -= e.deltaX; V.y -= e.deltaY; } clampView(); paint(); endGesture(); }, { passive: false });
addEventListener('keydown', e => { if (!page || e.target.closest('textarea,input,select,dialog')) return; const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'; if (z) { e.preventDefault(); doUndo(!e.shiftKey); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') turnPage(e.key === 'ArrowLeft' ? -1 : 1); else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) selActs.Delete(); });
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => document.hidden && flush());

// ---------- text ----------
function textAt(x, y) { const h = D.sorted(page).reverse().find(i => i.t === 't' && D.hit(i, x, y, 6)); if (h) return editText(h); const w = Math.max(200, Math.min(520, W - x - 30)); editText({ t: 't', text: '', ...S.text, w, h: S.text.size * 1.3, x: Math.min(x, W - w - 10) + w / 2, y, rot: 0 }); }
let toolsAt = -1e4; document.querySelector('#tools').addEventListener('pointerdown', () => toolsAt = performance.now(), true);
const ALIGN = { l: 'left', c: 'center', r: 'right' };
const aligner = (cur, set) => el('div', { class: 'seg' }, [['l', 'Align left'], ['c', 'Center'], ['r', 'Align right']].map(([v, n]) => btn(n, () => set(v), { icon: ALIGN[v], on: (cur || 'l') === v })));
const setText = (it, f) => { const n = f(page.items[it.id]); put(it.id, n); commit(); pick([it.id]); };
function editText(it) {
  closeText(); const a = el('textarea', { value: it.text, spellcheck: true, 'aria-label': 'Text', placeholder: 'Type or write here' }); editing = { id: it.id, it: { ...it }, a }; stage.append(a);
  const top = it.y - it.h / 2, grips = [-1, 1].map(side => { // drag either side to make the box wider or narrower
    const b = el('button', { type: 'button', class: 'grip', 'aria-label': side < 0 ? 'Left side of the text box' : 'Right side of the text box' }); let from = null; const end = () => { if (!from) return; from = null; toolsAt = performance.now(); a.focus({ preventScroll: true }); };
    b.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    b.addEventListener('pointerdown', e => { e.preventDefault(); toolsAt = performance.now(); const i = editing.it; from = { at: e.clientX, w: i.w, x: i.x }; try { b.setPointerCapture(e.pointerId); } catch {} });
    b.addEventListener('pointermove', e => { if (!from || editing?.a !== a) return; const i = editing.it; i.w = Math.min(W, Math.max(40, i.size * 1.2, from.w + (e.clientX - from.at) / V.s * side)); i.x = from.x + side * (i.w - from.w) / 2; editing.place(); });
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); stage.append(b); return b;
  }); editing.grips = grips;
  editing.place = () => { const i = editing.it; a.style.cssText = `left:${V.x + (i.x - i.w / 2) * V.s}px;top:${V.y + top * V.s}px;width:${i.w * V.s + 4}px;text-align:${ALIGN[i.al || 'l']};margin-left:${i.al === 'c' ? -2 : i.al === 'r' ? -4 : 0}px;font:${i.size * V.s}px/1.3 "${i.font}",Nunito;color:${i.c};`; a.style.height = '0'; a.style.height = a.scrollHeight + 'px'; grips.forEach((b, k) => b.style.cssText = `left:${V.x + (i.x + (k ? .5 : -.5) * i.w) * V.s + (k ? 14 : -14)}px;top:${V.y + top * V.s + a.offsetHeight / 2}px`); };
  a.addEventListener('input', editing.place); a.addEventListener('blur', () => setTimeout(() => { if (editing?.a === a && performance.now() - toolsAt > 700 && !document.activeElement?.closest?.('#tools,dialog')) closeText(); }, 150));
  editing.top = top; editing.place(); a.focus(); paint(); toolbar();
}
function closeText() {
  if (!editing) return; const { it, a, id, top, grips } = editing; editing = null; grips.forEach(b => b.remove()); it.text = a.value.replace(/\s+$/, ''); a.remove(); scrollTo(0, 0);
  if (!it.text) { if (id) { put(id, null); commit(); } } else { it.h = D.textHeight(it); it.y = top + it.h / 2; const old = id && page.items[id]; if (!old || ['text', 'c', 'size', 'font', 'w', 'al'].some(k => old[k] !== it[k])) { let n = { ...it, id: id || uid(), z: it.z || newZ() }; if (!id) n = tuck(n); put(n.id, n); commit(); } }
  paint(); toolbar();
}

// ---------- stickers and photos ----------
function place(item) { const f = openNote(), cx = f ? f.x : (stage.clientWidth / 2 - V.x) / V.s, cy = f ? f.y : (stage.clientHeight / 2 - V.y) / V.s; const n = tuck({ rot: 0, ...item, id: uid(), z: newZ(), x: Math.min(W - 60, Math.max(60, cx)), y: Math.min(H - 60, Math.max(60, cy)) }); put(n.id, n); commit(); S.tool = 'select'; pick([n.id]); toolbar(); }
function stickerSheet() {
  const cell = n => { const c = el('canvas', { width: 160 * ratio(n), height: 160 }), go = () => { const b = stickerBitmap(n, go, !!S.plain); if (b) c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); }; go(); return el('button', { type: 'button', class: 'stk', 'aria-label': wordOf(n)?.[0] || n, onclick: () => { d.close(); const w = wordOf(n); place({ t: 'k', name: n, h: w ? 52 : 130, w: (w ? 52 : 130) * ratio(n), ...(S.plain ? { ne: 1 } : {}) }); } }, c); };
  // Her own stickers can also stay the way she saved them, so they have a setting of their own.
  const edge = el('div', { class: 'seg wrap outline', role: 'group', 'aria-label': 'Outline' }), edges = () => { const my = S.stickers === 'My stickers', k = my ? 'myEdge' : 'plain', cur = S[k] ?? (my ? null : 0); edge.replaceChildren(...[...(my ? [[null, 'As saved']] : []), [0, 'White outline'], [1, 'No outline']].map(([v, l]) => btn(l, () => { S[k] = v; show(S.stickers); }, { on: cur === v }))); };
  const tabs = el('div', { class: 'seg wrap' }), out = el('div', {}), all = [['Labels', WORD_NAMES], ...STICKER_GROUPS, ['My stickers', []]];
  const show = name => { const [k, l] = all.find(a => a[0] === name) || all[1]; S.stickers = k; keep(); edges(); tabs.replaceChildren(...all.map(([n]) => btn(n, () => show(n), { on: n === k }))); out.className = 'stks' + (k === 'Labels' ? ' words' : ''); out.replaceChildren(...l.map(cell)); if (k === 'My stickers') own(); };
  const own = async (removing = false) => { const l = await mine.list(); if (S.stickers !== 'My stickers') return; out.className = ''; if (!l.length) return out.replaceChildren(el('p', { class: 'hint' }, 'Nothing here yet. Select something you drew and choose Save as sticker, or select a photo and choose Cut out.')); out.replaceChildren(el('div', { class: 'stks', style: 'margin-top:14px' }, l.map((s, i) => el('button', { type: 'button', class: 'stk' + (removing ? ' gone' : ''), 'aria-label': (removing ? 'Remove my sticker ' : 'My sticker ') + (i + 1), onclick: async () => { if (removing) { await mine.hide(s); return own(true); } d.close(); placeMine(s, S.myEdge); } }, minePic(s)))), el('footer', {}, btn(removing ? 'Done' : 'Remove some', () => own(!removing)))); };
  const d = sheet('Stickers', tabs, edge, out); show(S.stickers);
}
export async function addPhoto(file) {
  try {
    const url = URL.createObjectURL(file), img = new Image(); img.src = url; await img.decode(); 
    const k = Math.min(1, 1500 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, img.naturalWidth * k); c.height = Math.max(1, img.naturalHeight * k);
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    let clear = false; if (/png|webp|gif|svg/.test(file.type)) { const px = g.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { clear = true; break; } }
    const id = uid(); await db.save('a_' + id, { id, src: clear ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .85) });
    const f = Math.min(1, 480 / Math.max(c.width, c.height)) ; place({ t: 'i', asset: id, w: c.width * f, h: c.height * f });
  } catch { toast("That picture couldn't be opened. Try a JPG or PNG."); }
}
// Sizes other apps like. Instagram trims posts taller than 4:5, so the page sits on a colored background instead of being cut.
const SHAPES = { page: ['Whole page', 0, 0], post: ['Instagram post', 1080, 1350], square: ['Square', 1080, 1080], story: ['Story or Reel', 1080, 1920] };
const BACKS = ['#ffffff', '#f7f1e3', '#f3c6cf', '#f4e2b0', '#c9dfcf', '#cfe0ee', '#ddd2ec', '#33404a'];
export function sharePicture() {
  finish(); const p = page, o = { kind: 'post', back: BACKS[1], ...S.share }, name = (pageLabel(p.meta).replace(/[^\w ,-]/g, '').trim() || 'Kobinnia') + '.jpg'; if (!SHAPES[o.kind]) o.kind = 'post';
  const c = el('canvas', { class: 'sharepic', role: 'img', 'aria-label': 'Picture to share' }), kinds = el('div', { class: 'seg wrap' }), backs = el('div', {}), can = !!navigator.canShare?.({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] }); let file = null, turn = 0, wait = 0;
  // The file is made ahead of time: iPad only opens its share menu straight after a tap.
  const draw = () => {
    const [, w, h] = SHAPES[o.kind], g = c.getContext('2d'), k = w ? Math.min(w * .9 / W, h * (o.kind === 'story' ? .8 : .92) / H) : 1.6, mine = ++turn; file = null; for (const b of [send, keepIt]) b.disabled = true; c.width = w || W * k; c.height = h || H * k;
    const go = () => {
      if (mine !== turn) return; g.setTransform(1, 0, 0, 1, 0, 0); const x = (c.width - W * k) / 2, y = (c.height - H * k) / 2;
      if (w) { g.fillStyle = o.back; g.fillRect(0, 0, w, h); g.save(); g.shadowColor = 'rgba(20,35,40,.32)'; g.shadowBlur = 34; g.shadowOffsetY = 10; g.fillStyle = '#fff'; g.fillRect(x, y, W * k, H * k); g.restore(); }
      g.setTransform(k, 0, 0, k, x, y); D.drawPage(g, p, null, go);
      clearTimeout(wait); wait = setTimeout(() => c.toBlob(b => { if (mine !== turn || !b) return; file = new File([b], name, { type: 'image/jpeg' }); send.disabled = keepIt.disabled = false; }, 'image/jpeg', .94), 250); // photos may still be loading in
    }; go();
  };
  const save = () => { const a = el('a', { href: URL.createObjectURL(file), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9999); };
  const send = btn('Share', async () => { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast("This device wouldn't open its share menu. Save the picture instead, then post it from the app."); } }, { class: 'primary' }), keepIt = btn('Save picture', save, { class: can ? '' : 'primary' });
  const show = () => { S.share = o; keep(); kinds.replaceChildren(...Object.entries(SHAPES).map(([k, v]) => btn(v[0], () => { o.kind = k; show(); }, { on: k === o.kind }))); backs.hidden = o.kind === 'page'; backs.replaceChildren(swatches(BACKS, o.back, (b, choosing) => { o.back = b; if (choosing) { keep(); draw(); } else show(); }, true)); draw(); };
  const d = sheet('Share', kinds, backs, c, el('p', { class: 'hint' }, can ? 'Tap Share, then pick Instagram, Messages, Facebook or any other app on this device. To put it in your photos, tap Share and choose Save Image.' : "This browser can't open other apps. Save the picture, then add it to your post."), el('footer', {}, keepIt, can && send)); d.addEventListener('close', () => { turn++; clearTimeout(wait); }); show();
}

// ---------- scrapbook ----------
const TABS = ['Paper', 'Ribbon and lace', 'Stamps', 'Clips and seals', 'Flip-up notes', 'Stencils'];
const papers = (o, choose) => el('div', { class: 'brushes tight' }, PAPER_PATTERNS.map(p => { const c = el('canvas', { width: 300, height: 170 }), g = c.getContext('2d'); g.translate(150, 85); D.drawItem(g, { t: 'p', c: o.c, pat: p, edge: 'straight', q: 40, sd: 3, x: 0, y: 0, w: 280, h: 150 }); return tile(c, title(p), p === o.pat, () => choose(p)); }));
const edges = (o, choose) => el('div', { class: 'brushes tight' }, Object.entries(EDGES).map(([e, n]) => { const c = el('canvas', { width: 300, height: 170 }), g = c.getContext('2d'); g.translate(150, 85); D.drawItem(g, { t: 'p', c: o.c, pat: o.pat, edge: e, q: 40, sd: 3, x: 0, y: 0, w: 250, h: 146 }); return tile(c, n, e === o.edge, () => choose(e)); }));
const tile = (c, name, on, go) => el('button', { type: 'button', 'aria-pressed': String(on), onclick: go }, c, el('span', {}, name));
const use = t => { drop(); S.tool = t; keep(); toolbar(); };
function scrapSheet(tab) {
  if (tab) S.scrapTab = tab; const tabs = el('div', { class: 'seg wrap' }), out = el('div', {}), again = () => show(S.scrapTab);
  const colors = (k, list) => swatches(list, S[k].c, (c, choosing) => { S[k].c = c; keep(); if (!choosing) again(); }, true), pic = (n, c) => { const b = scrapBitmap(n, c), e = el('canvas', { width: b.width, height: b.height }); e.getContext('2d').drawImage(b, 0, 0); return e; };
  const show = name => {
    if (!TABS.includes(name)) name = TABS[0]; S.scrapTab = name; keep(); tabs.replaceChildren(...TABS.map(n => btn(n, () => show(n), { on: n === name })));
    const body = {
      Paper: () => [el('p', { class: 'hint' }, 'Pick a paper and an edge, then drag on the page to cut a piece to size.'), colors('paper', PAPERY), el('h3', {}, 'Edge'), edges(S.paper, e => { S.paper.edge = e; again(); }), el('h3', {}, 'Pattern'), papers(S.paper, p => { S.paper.pat = p; d.close(); use('paper'); }), el('footer', {}, btn('Use this paper', () => { d.close(); use('paper'); }, { class: 'primary' }))],
      'Ribbon and lace': () => [el('p', { class: 'hint' }, 'Pick one, then draw where it should go. It follows your line.'), colors('ribbon', CRAFT), el('div', { class: 'brushes' }, Object.entries(RIBBONS).map(([k, r]) => { const c = el('canvas', { width: 440, height: 150 }), g = c.getContext('2d'), pts = []; g.fillStyle = '#dfe9e6'; g.fillRect(0, 0, 440, 150); for (let i = 0; i <= 40; i++) pts.push(30 + i * 9.5, 75 + Math.sin(i / 6.4) * 26, .5); D.drawItem(g, { t: 's', k, c: S.ribbon.c, w: r[1] * 1.3, pts }); return tile(c, r[0], k === S.ribbon.k, () => { const o = S.ribbon; o.ws[o.k] = o.w; o.k = k; o.w = o.ws[k] || r[1]; d.close(); use('ribbon'); }); }))],
      Stamps: () => [el('p', { class: 'hint' }, 'Pick a stamp, then tap the page as many times as you like. Date stamps use today.'), colors('stamp', INK.slice(0, -1)), el('div', { class: 'brushes stamps' }, Object.entries(STAMPS).map(([n, v]) => tile(pic(n, S.stamp.c), v[0], n === S.stamp.name, () => { S.stamp.name = n; d.close(); use('stamp'); })))],
      'Clips and seals': () => [colors('bit', CRAFT), el('div', { class: 'brushes stamps' }, Object.entries(BITS).map(([n, v]) => tile(pic(n, S.bit.c), v[0], false, () => { d.close(); const b = scrapBitmap(n, S.bit.c), h = v[1] >= 2 ? 80 : 110; place({ t: 'k', name: n, c: S.bit.c, h, w: h * b.width / b.height }); })))]
      ,'Flip-up notes': () => [el('p', { class: 'hint' }, 'Pick a paper, then drag on the page to make a note that lifts. Tap its tab to open it, then write, draw or put a photo inside. Tap the tab again to close it.'), colors('flap', PAPERY), el('h3', {}, 'Pattern'), papers(S.flap, p => { S.flap.pat = p; d.close(); use('flap'); })],
      Stencils: () => { const go = n => { if (!['stencil', 'select', 'erase'].includes(S.tool)) S.stencil.back = S.tool; S.stencil.n = n; stencil = null; d.close(); use('stencil'); }; return [el('p', { class: 'hint' }, 'Pick a shape or letter, then drag on the page to lay it down. Pen and paint stay inside it until you take it off.'), el('div', { class: 'brushes tight' }, STENCILS.map(([n, t]) => { const c = el('canvas', { width: 200, height: 130 }); drawStencil(c.getContext('2d'), { n, x: 100, y: 65, w: 74, h: 74 }); return tile(c, t, n === S.stencil.n, () => go(n)); })), el('h3', {}, 'Letters and numbers'), el('div', { class: 'letters' }, LETTERS.map(l => btn(l, () => go('A:' + l), { on: S.stencil.n === 'A:' + l })))]; }
    }[name](); out.replaceChildren(...body);
  };
  const d = sheet('Scrapbook', tabs, out); show(S.scrapTab);
}
// Change something already on the page, keeping it selected.
const swap = (it, v) => { const cur = page.items[it.id]; if (!cur || cur.d) return; if (sel) drop(); put(it.id, { ...cur, ...v }); commit(); pick([it.id]); };
function rename(it) { const go = () => { d.close(); swap(it, { name: box.value.trim() }); }, box = el('input', { type: 'text', class: 'wide', maxLength: 40, value: it.name || '', 'aria-label': 'Name', onkeydown: e => { if (e.key === 'Enter') go(); } }), d = sheet('Name', box, el('footer', {}, btn('Save', go, { class: 'primary' }))); d.classList.add('small'); box.focus(); }
function recolor(it) { const d = sheet('Color', swatches(it.t === 'p' || it.t === 'v' ? PAPERY : CRAFT, it.c, (c, choosing) => { if (choosing) { clearTimeout(recolor.t); recolor.t = setTimeout(() => swap(it, { c }), 200); } else { swap(it, { c }); d.close(); } }, true)); d.classList.add('small'); }
// ---------- her own stickers ----------
function edgeSheet(src, done) { // choose with or without a white edge, then keep it
  const pics = [true, false].map(e => mine.finish(src, e)); if (!pics[0]) return toast('There was nothing there to save.');
  const d = sheet('Save as a sticker', el('div', { class: 'brushes' }, pics.map((c, i) => { const v = el('canvas', { width: 320, height: 260 }), g = v.getContext('2d'), k = Math.min(280 / c.width, 220 / c.height, 1.5); g.fillStyle = '#c3d8d1'; g.fillRect(0, 0, 320, 260); g.imageSmoothingQuality = 'high'; g.drawImage(c, 160 - c.width * k / 2, 130 - c.height * k / 2, c.width * k, c.height * k); return tile(v, i ? 'No edge' : 'White edge', false, async () => { d.close(); try { done(await mine.save(c)); } catch { toast('That sticker could not be saved. Check the free space on this device.'); } }); })));
}
const placeMine = (s, ne) => { const k = Math.min(1, 260 / Math.max(s.w, s.h)); place({ t: 'i', st: 1, asset: s.id, w: s.w * k, h: s.h * k, ...(ne == null ? {} : { ne }) }); };
function minePic(s) { const i = el('img', { src: s.src, alt: '' }), ne = S.myEdge; if (ne != null) i.decode().then(() => { const v = mine.version(s.id, i, ne); if (v !== i) { const c = el('canvas', { width: v.width, height: v.height }); c.getContext('2d').drawImage(v, 0, 0); i.replaceWith(c); } }, () => {}); return i; }
// White outline on or off for every sticker that is selected.
const isSticker = i => i && !i.d && ((i.t === 'k' && !isScrap(i.name)) || (i.t === 'i' && i.st && !i.fr)), hasEdge = i => { if (i.t === 'k') return !i.ne; const p = i.ne == null && D.picture(i.asset, toolbar); return i.ne == null ? !p || mine.outlined(i.asset, p, null) : !i.ne; };
function outline(ne) { each(i => { if (isSticker(i)) put(i.id, { ...i, ne }); }); toolbar(); }
function keepSelected() {
  const b = sel.box, pad = 24, k = Math.min(2, 1400 / Math.max(b[2] - b[0] + pad * 2, b[3] - b[1] + pad * 2)), c = document.createElement('canvas'); c.width = Math.ceil((b[2] - b[0] + pad * 2) * k); c.height = Math.ceil((b[3] - b[1] + pad * 2) * k);
  const g = c.getContext('2d', { willReadFrequently: true }), list = D.sorted(page).filter(i => sel.ids.has(i.id)); g.setTransform(k, 0, 0, k, (pad - b[0]) * k, (pad - b[1]) * k); if (list.some(i => i.t === 'm')) drawSmudged(g, page.meta, list, 'clear', () => {}); else for (const it of list) D.drawItem(g, it, page.meta.paper === 'Night');
  edgeSheet(c, () => toast('Saved. Find it under Stickers, in My stickers.', 'Show me', () => { S.stickers = 'My stickers'; stickerSheet(); }));
}
function cutSheet(it) {
  const img = D.picture(it.asset, () => {}); if (!img) return toast('That photo is still loading. Try again in a moment.');
  const k = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight)), c = el('canvas', { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k), class: 'cutter' }), g = c.getContext('2d'); let p = [], on = null;
  const save = btn('Cut it out', () => { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const q = o.getContext('2d', { willReadFrequently: true }); q.clip(loop()); q.drawImage(img, 0, 0, o.width, o.height); d.close(); edgeSheet(o, s => { placeMine(s); toast('Cut out and saved in My stickers.'); }); }, { class: 'primary', disabled: true });
  const loop = () => { const q = new Path2D(), n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!n) return q; q.moveTo(...m(p[n - 1], p[0])); p.forEach((v, i) => q.quadraticCurveTo(...v, ...m(v, p[(i + 1) % n]))); q.closePath(); return q; };
  const show = () => { g.drawImage(img, 0, 0, c.width, c.height); if (p.length < 2) return; const q = loop(); if (!on) { g.fillStyle = 'rgba(20,45,43,.55)'; g.fillRect(0, 0, c.width, c.height); g.save(); g.clip(q); g.drawImage(img, 0, 0, c.width, c.height); g.restore(); } g.lineWidth = Math.max(3, c.width / 180); g.strokeStyle = '#fff'; g.setLineDash([]); g.stroke(q); g.strokeStyle = '#1f6f68'; g.setLineDash([g.lineWidth * 3, g.lineWidth * 3]); g.stroke(q); g.setLineDash([]); };
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.addEventListener('pointerdown', e => { if (on) return; e.preventDefault(); on = e.pointerId; try { c.setPointerCapture(on); } catch {} p = [at(e)]; show(); }); c.addEventListener('pointermove', e => { if (e.pointerId !== on) return; const v = at(e), l = p.at(-1); if (Math.hypot(v[0] - l[0], v[1] - l[1]) > c.width / 160) { p.push(v); show(); } });
  const up = e => { if (e.pointerId !== on) return; on = null; const xs = p.map(v => v[0]), ys = p.map(v => v[1]); if (p.length < 6 || Math.max(...xs) - Math.min(...xs) < 20 || Math.max(...ys) - Math.min(...ys) < 20) p = []; save.disabled = !p.length; show(); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  const d = sheet('Cut out a sticker', el('p', { class: 'hint' }, 'Draw around the part you want. Draw again to start over.'), c, el('footer', {}, save)); show();
}
function repaper(it) { const d = sheet('Paper', el('h3', {}, 'Edge'), edges(it, edge => { swap(it, { edge }); d.close(); }), el('h3', {}, 'Pattern'), papers(it, pat => { swap(it, { pat }); d.close(); })); }
function frameSheet(it) {
  const img = D.picture(it.asset, () => {}), ratio = img ? img.naturalWidth / img.naturalHeight : it.w / it.h;
  const sized = fr => { const m = Math.min(it.w, it.h); return isSquare(fr) ? { w: m, h: m } : isSquare(it.fr) ? ratio > 1 ? { w: m * ratio, h: m } : { w: m, h: m / ratio } : { w: it.w, h: it.h }; };
  const d = sheet('Photo frame', el('div', { class: 'brushes' }, Object.entries(FRAMES).map(([k, n]) => { const c = el('canvas', { width: 320, height: 260 }), g = c.getContext('2d'), z = sized(k), s = Math.min(280 / z.w, 220 / z.h), fr = k === 'none' ? undefined : k; g.fillStyle = '#dfe9e6'; g.fillRect(0, 0, 320, 260); g.translate(160, 130); D.drawItem(g, { ...it, fr, x: 0, y: 0, rot: 0, w: z.w * s, h: z.h * s }); return tile(c, n, k === (it.fr || 'none'), () => { swap(it, { fr, ...z }); d.close(); }); })));
}
const title = p => p[0].toUpperCase() + p.slice(1);
function tapeSheet() {
  const o = S.tape, d = sheet('Washi tape', el('div', { class: 'brushes' }, D.TAPES.map(p => {
    const c = el('canvas', { width: 420, height: 120 }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 420, 120); D.drawTape(g, { c: o.c, w: 76, pat: p, pts: [20, 60, 400, 60] });
    return el('button', { type: 'button', class: p === o.pat ? 'on' : '', 'aria-pressed': String(p === o.pat), onclick: () => { o.pat = p; keep(); d.close(); toolbar(); } }, c, el('span', {}, title(p)));
  })));
}
function brushSheet() {
  const o = S.paint, dark = page.meta.paper === 'Night', pts = []; for (let i = 0; i <= 40; i++) pts.push(28 + i * 4.1, 52 + Math.sin(i / 40 * 6.28) * 17, .3 + .4 * Math.sin(i / 40 * 3.14));
  const cell = ([k, b]) => { const c = el('canvas', { width: 440, height: 208 }), g = c.getContext('2d'); g.fillStyle = dark ? '#23283a' : '#fff'; g.fillRect(0, 0, 440, 208); g.scale(2, 2); D.drawItem(g, { t: 's', k, c: o.c === '#ffffff' && !dark ? PAINTS[12] : o.c, w: Math.min(34, b[2] * .8), sd: 42, pts }, dark); return el('button', { type: 'button', 'aria-pressed': String(k === o.b), onclick: () => { d.close(); o.ws[o.b] = o.w; o.b = k; o.w = o.ws[k] || b[2]; keep(); toolbar(); } }, c, el('span', {}, b[0])); };
  const all = Object.entries(BRUSHES), d = sheet('Brushes', ...[...new Set(all.map(([, b]) => b[1]))].flatMap(g => [el('h3', {}, g), el('div', { class: 'brushes' }, all.filter(([, b]) => b[1] === g).map(cell))]));
}
export const setTool = t => { S.tool = t; keep(); toolbar(); };
function fontSheet(choose, cur) {
  const err = el('p', { class: 'err', role: 'alert' }), rows = el('div', { class: 'menu' });
  // No file-type filter: iPad greys out fonts when one is set.
  const inp = el('input', { type: 'file', multiple: true, hidden: true, onchange: async () => { err.textContent = ''; let last; for (const f of inp.files) try { last = await fonts.add(f); } catch (e) { err.textContent = e.message; } inp.value = ''; if (last) cur = last; draw(); if (last) { choose(last); rows.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); } } });
  const draw = () => rows.replaceChildren(...fonts.list().map(f => { const b = btn(f.name, () => { d.close(); choose(f.family); }, { on: f.family === cur }); b.style.cssText = `font:24px "${f.family}",Nunito;flex:1`; return el('div', { class: 'row' }, b, f.id && btn('Remove', async () => { await fonts.hide(f.family); if (cur === f.family) { cur = 'Nunito'; choose(cur); } draw(); toast('Removed from the list. Pages that use it keep it.'); }, { class: 'danger' })); }));
  const d = sheet('Fonts', err, rows, el('footer', {}, inp, btn('Add a font', () => inp.click(), { class: 'primary' })), el('p', { class: 'hint' }, 'Pick a .ttf or .otf file. Added fonts sync to your other devices through Google Drive.')); draw();
}
db.bus.addEventListener('fonts', () => { forgetSmudges(); if (page) { paint(); if (S.tool === 'text' && !sel) toolbar(); } });

// ---------- toolbar ----------
const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { if (file.files[0]) addPhoto(file.files[0]); file.value = ''; } }); document.body.append(file);
const TOOLS = [['pen', 'Pen'], ['fine', 'Fine liner'], ['hi', 'Highlighter'], ['paint', 'Paint'], ['fill', 'Fill'], ['smudge', 'Smudge'], ['erase', 'Eraser'], ['select', 'Select and move'], ['text', 'Text'], ['shape', 'Shapes'], ['tape', 'Washi tape'], ['scrap', 'Scrapbook'], ['sticker', 'Stickers'], ['photo', 'Photo'], ['voice', 'Voice note']];
const seg = (o, k, opts, after) => el('div', { class: 'seg' }, opts.map(([v, l]) => btn(l, () => { o[k] = v; keep(); after?.(); toolbar(); }, { on: o[k] === v })));
export function toolbar() {
  const t = S.tool, o = S[t], bar = document.querySelector('#opts'), kids = [];
  const upd = (k, v, choosing) => { o[k] = v; if (editing) { editing.it[k] = v; editing.place(); if (!choosing) editing.a.focus(); } keep(); if (!choosing) toolbar(); };
  const dot = k => k === 'a' ? `--w:22px;opacity:${o.a / 100}` : `--w:${Math.min(26, Math.max(2, o[k] * (k === 'size' ? .3 : V.s)))}px`;
  const slider = (k, a, b, name) => { const i = el('i', { style: dot(k) }); kids.push(el('label', { class: 'rng' }, i, el('input', { type: 'range', min: a, max: b, value: o[k], 'aria-label': name, oninput: e => { o[k] = +e.target.value; i.style.cssText = dot(k); if (editing) { editing.it[k] = o[k]; editing.place(); } keep(); } }))); };
  if (sel) { const flaps = [...sel.ids].map(i => page.items[i]).filter(i => i.flap), one = sel.ids.size === 1 ? page.items[[...sel.ids][0]] : flaps.length === 1 && withNotes([flaps[0].id]).length === sel.ids.size ? flaps[0] : null; if (one?.t === 't') kids.push(btn('Edit text', () => { drop(); S.tool = 'text'; editText(one); }, { class: 'act' }), aligner(one.al, al => setText(one, i => ({ ...i, al }))), btn('Fit box to words', () => setText(one, D.fitText), { class: 'act' })); if (one?.t === 'i' && !one.st) kids.push(btn('Frame', () => frameSheet(one), { class: 'act' }), btn('Cut out', () => cutSheet(one), { class: 'act' })); if (one?.t === 'v') kids.push(btn('Listen', () => voice.play(one), { class: 'act' }), btn('Name', () => rename(one), { class: 'act' })); if (one?.t === 'p') kids.push(btn('Paper', () => repaper(one), { class: 'act' })); if (one?.t === 'p' || one?.t === 'v' || one?.t === 'f' || (one?.t === 'k' && isScrap(one.name)) || one?.k in RIBBONS) kids.push(btn('Color', () => recolor(one), { class: 'act' })); const stuck = [...sel.ids].map(i => page.items[i]).filter(isSticker), edged = stuck.some(hasEdge); if (stuck.length) kids.push(btn(edged ? 'Remove outline' : 'White outline', () => outline(edged ? 1 : 0), { class: 'act' })); for (const k in selActs) { if (k === 'Delete' && !one?.st && one?.t !== 'v') kids.push(btn('Save as sticker', keepSelected, { class: 'act' })); kids.push(btn(k, selActs[k], { class: 'act' })); } }
  else if (t === 'select') kids.push(el('span', { class: 'hint' }, 'Tap something, or circle a few things, to move them.'));
  else if (t === 'erase') { kids.push(seg(o, 'mode', [['precise', 'Just here'], ['whole', 'Whole line']])); slider('w', 6, 60, 'Eraser size'); }
  else if (t === 'smudge') { kids.push(el('span', { class: 'hint' }, 'Size')); slider('w', 10, 200, 'Smudge size'); kids.push(el('span', { class: 'hint' }, 'Strength')); slider('a', 10, 100, 'Smudge strength'); kids.push(btn('Finger always smudges', () => { S.finger = S.finger === 'smudge' ? 'draw' : 'smudge'; keep(); toolbar(); }, { on: S.finger === 'smudge' })); }
  else if (t === 'fill') { kids.push(el('span', { class: 'hint' }, 'Tap inside a shape'), el('span', { class: 'hint' }, 'Strength')); slider('a', 10, 100, 'Fill strength'); kids.push(swatches(PAINTS, o.c, (c, choosing) => upd('c', c, choosing), true)); }
  else if (t === 'flap') { kids.push(btn('Note: ' + title(o.pat), () => scrapSheet('Flip-up notes'))); kids.push(swatches(PAPERY, o.c, (c, choosing) => upd('c', c, choosing), true)); }
  else if (t === 'stencil') kids.push(btn('Stencil: ' + stencilName(o.n), () => scrapSheet('Stencils')), el('span', { class: 'hint' }, 'Drag on the page to lay it down.'));
  else if (t === 'paper') { kids.push(btn('Paper: ' + title(o.pat), () => scrapSheet('Paper')), btn('Edge: ' + EDGES[o.edge], () => scrapSheet('Paper')), el('span', { class: 'hint' }, 'Pattern size')); slider('q', 16, 110, 'Pattern size'); kids.push(swatches(PAPERY, o.c, (c, choosing) => upd('c', c, choosing), true)); }
  else if (t === 'ribbon') { kids.push(btn(RIBBONS[o.k][0], () => scrapSheet('Ribbon and lace')), el('span', { class: 'hint' }, 'Width')); slider('w', 6, 110, 'Ribbon width'); kids.push(swatches(CRAFT, o.c, (c, choosing) => upd('c', c, choosing), true)); }
  else if (t === 'stamp') { kids.push(btn('Stamp: ' + STAMPS[o.name][0], () => scrapSheet('Stamps')), el('span', { class: 'hint' }, 'Size')); slider('h', 40, 420, 'Stamp size'); kids.push(swatches(INK.slice(0, -1), o.c, (c, choosing) => upd('c', c, choosing), true)); }
  else if (t === 'paint') {
    kids.push(btn('Brush: ' + BRUSHES[o.b][0], brushSheet), el('span', { class: 'hint' }, 'Size')); slider('w', 4, 180, 'Brush size'); kids.push(el('span', { class: 'hint' }, 'Strength')); slider('a', 10, 100, 'Paint strength');
    kids.push(swatches(PAINTS, o.c, (c, choosing) => upd('c', c, choosing), true));
  } else {
    if (t === 'shape') kids.push(seg(o, 'kind', [['line', 'Line'], ['arrow', 'Arrow'], ['box', 'Box'], ['circle', 'Circle']]));
    if (t === 'tape') kids.push(btn('Pattern: ' + title(o.pat), tapeSheet));
    if (t === 'text') kids.push(btn('Font: ' + fonts.nameOf(o.font), () => fontSheet(f => upd('font', f), o.font)), aligner(editing ? editing.it.al : o.al, v => upd('al', v)), editing && btn('Fit box to words', () => { const e = editing; if (!e.a.value.trim()) return; e.it = D.fitText({ ...e.it, rot: 0, text: e.a.value.replace(/\s+$/, '') }); if (e.id) e.it.rot = page.items[e.id]?.rot || 0; e.place(); e.a.focus(); }) || '');
    slider(t === 'text' ? 'size' : 'w', ...({ pen: [1, 24], fine: [1, 24], hi: [10, 70], shape: [1, 24], tape: [20, 110], text: [16, 110] }[t]), t === 'text' ? 'Text size' : 'Thickness');
    kids.push(swatches(t === 'hi' ? HI : t === 'tape' ? ['#ee9fb6', '#d9694f', '#e8b545', '#7fb894', '#7db5d6', '#a797d8', '#8a949c'] : INK, o.c, (c, choosing) => upd('c', c, choosing), true));
  }
  if (stencil && !sel) kids.unshift(btn('Take stencil off', () => { stencil = null; toolbar(); paint(false); }, { class: 'primary' }));
  const note = page && !sel && openNote(); if (note) kids.unshift(btn('Close note', () => flip(note), { class: 'primary' }));
  bar.replaceChildren(...kids);
  document.querySelector('#toolrow').replaceChildren(...TOOLS.map(([k, n]) => btn(n, () => { closeText(); if (k === 'sticker') return stickerSheet(); if (k === 'scrap') return scrapSheet(); if (k === 'photo') return file.click(); if (k === 'voice') { drop(); return voice.record(n => page ? place(n) : false); } if (act) endAct(true); drop(); S.tool = k; keep(); toolbar(); }, { icon: k, on: k === t || (k === 'scrap' && ['paper', 'ribbon', 'stamp', 'flap', 'stencil'].includes(t)) })));
}
export const finger = () => S.finger;
export const setFinger = v => { S.finger = v; keep(); };
