// Birthdays, bills and other dates she adds once. They show on every calendar.
// Kept as one page-like doc (p_dates), so two devices can add dates at the same time and nothing is lost.
import * as db from './store.js';
import { now, uid } from './merge.js';
import { el, btn, sheet, swatches } from './ui.js';
const NAME = 'p_dates', EVERY = { year: 'Every year', month: 'Every month', two: 'Every 2 weeks', week: 'Every week', once: 'Just once' }, COLS = ['#f3a6b5', '#f7c59f', '#f2dc8c', '#a9d3b5', '#a4cbe6', '#c5b4e6', '#d8d2c4'];
let all = [], picks = new Map();
export async function load() { const p = await db.get(NAME); all = Object.values(p?.items || {}).filter(i => !i.d && i.n); picks = new Map(Object.values(p?.items || {}).filter(i => i.t === 'hol').map(i => [i.h, !!i.v])); }
// Which holidays she turned on or off, by name. Not there means she has not said.
export const chosen = n => picks.get(n);
const len = (y, m) => new Date(y, m + 1, 0).getDate(), num = (y, m, d) => Math.round(Date.UTC(y, m, d) / 864e5);
export function falls(e, y, m, d) {
  if (e.every === 'year') return e.m === m && (e.day === d || (e.day > len(y, m) && d === len(y, m)));
  const n = num(y, m, d) - num(e.y, e.m, e.day); if (n < 0) return false; if (e.every === 'once') return !n; if (e.every === 'week') return n % 7 === 0; if (e.every === 'two') return n % 14 === 0;
  return d === Math.min(e.day, len(y, m));
}
export const on = (y, m, d) => all.length ? all.filter(e => falls(e, y, m, d)) : [];
const next = e => { const t = new Date(); for (let i = 0; i < 1500; i++) { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i); if (falls(e, d.getFullYear(), d.getMonth(), d.getDate())) return d; } return null; };
async function put(...l) { const p = await db.get(NAME); await db.save(NAME, { id: 'dates', jid: 'dates', meta: { order: 0, tpl: 'blank', paper: 'White', u: p?.meta.u || 1 }, items: Object.fromEntries(l.map(i => [i.id, { ...i, u: now(p?.items[i.id]?.u || 0) }])) }); await load(); }
export const choose = l => put(...l.map(([h, v]) => ({ id: 'hol_' + h, t: 'hol', h, v: v ? 1 : 0 })));
export function datesSheet(changed, holidays) {
  const out = el('div'), d = sheet('Birthdays and dates', out); d.classList.add('small');
  const show = () => { const l = all.map(e => [e, next(e)]).sort((a, b) => (a[1] || 9e15) - (b[1] || 9e15));
    out.replaceChildren(el('p', { class: 'hint' }, 'Add a date once and it shows on every calendar page, in every journal. Tap one to change its name, date or color.'), el('div', { class: 'menu' }, l.map(([e, t]) => el('button', { type: 'button', class: 'date', style: `--c:${e.c === 'none' ? 'transparent' : e.c}`, onclick: () => edit(e) }, el('b', {}, e.n), el('span', {}, `${t ? t.toLocaleDateString([], { month: 'short', day: 'numeric', ...(t.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }) : 'Past'} · ${EVERY[e.every]}`)))), el('footer', {}, btn('Holidays', holidays), btn('Add a date', () => edit(), { class: 'primary' }))); };
  const edit = e => {
    const t = new Date(), pad = v => String(v).padStart(2, '0'), f = e ? { ...e } : { id: uid(), t: 'ev', n: '', every: 'year', y: t.getFullYear(), m: t.getMonth(), day: t.getDate(), c: COLS[all.length % COLS.length] }, cols = el('div'), words = el('div', { class: 'form' }), err = el('p', { class: 'err', role: 'alert' });
    const name = el('input', { type: 'text', value: f.n, maxLength: 40, placeholder: "Mom's birthday" }), date = el('input', { type: 'date', value: `${f.y}-${pad(f.m + 1)}-${pad(f.day)}` }), rep = el('select', {}, Object.entries(EVERY).map(([v, l]) => el('option', { value: v, selected: v === f.every }, l))), draw = () => cols.replaceChildren(f.c === 'none' ? '' : swatches(COLS, f.c, (c, still) => { f.c = c; if (!still) draw(); }, true)); draw();
    const pick = (k, cur, l) => el('div', { class: 'seg' }, l.map(([v, n]) => btn(n, () => { f[k] = v; place(); }, { on: cur === v }))), place = () => words.replaceChildren(el('div', { class: 'lab' }, 'Words', pick('al', f.al || 'c', [['l', 'Left'], ['c', 'Center'], ['r', 'Right']])), el('div', { class: 'lab' }, 'Box', pick('fit', f.fit || 0, [[0, 'Fill the day'], [1, 'Fit the words']]))); place();
    out.replaceChildren(el('div', { class: 'form' }, el('label', {}, 'What', name), el('label', {}, 'Date', date), el('label', {}, 'Repeats', rep), el('div', { class: 'lab' }, 'Color', el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: f.c === 'none', onchange: e => { f.c = e.target.checked ? 'none' : COLS[0]; draw(); } }), 'Just the words, no color'), cols), words), err, el('footer', {}, e && btn('Delete', async () => { await put({ id: e.id, d: 1 }); changed(); show(); }, { class: 'danger' }), btn('Back', show), btn('Save date', async () => { const [y, m, da] = date.value.split('-').map(Number); if (!name.value.trim() || !(y > 1900)) return err.textContent = 'Add a name and a date.'; await put({ ...f, n: name.value.trim(), every: rep.value, y, m: m - 1, day: da }); changed(); show(); }, { class: 'primary' }))); if (!e) name.focus();
  };
  show();
}
