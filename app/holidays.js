// Her choice of holidays for the holiday look. Kept with her dates, so it is the same on every device.
import { HOLIDAYS, dayIn } from './fun.js';
import { chosen, choose } from './dates.js';
import { el, btn, sheet } from './ui.js';
export const isOn = h => chosen(h.n) ?? !!h.big;
export function holidaySheet(changed) {
  const out = el('div'), d = sheet('Holidays', out), y = new Date().getFullYear(); d.classList.add('small');
  const set = async (l, f) => { await choose(l.map(h => [h.n, f(h)])); changed(); };
  const row = h => { const t = dayIn(h.n, y); return el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: isOn(h), onchange: e => set([h], () => e.target.checked) }), el('span', {}, h.long || h.n), t && el('small', {}, t.toLocaleDateString([], { month: 'short', day: 'numeric' }))); };
  const group = (title, l) => [el('h3', {}, title), el('div', { class: 'form hols' }, l.map(row))], all = f => async () => { await set(HOLIDAYS, f); draw(); };
  const draw = () => out.replaceChildren(el('p', { class: 'hint' }, `These show on calendars that have Holiday fun turned on. Dates are for ${y}. For anything not listed, use Birthdays and dates.`), el('div', { class: 'row' }, btn('Just the big ones', all(h => !!h.big)), btn('All', all(() => true)), btn('None', all(() => false))),
    ...group('Big holidays', HOLIDAYS.filter(h => h.big)), ...group('More holidays', HOLIDAYS.filter(h => !h.big).sort((a, b) => (dayIn(a.n, y) || 9e15) - (dayIn(b.n, y) || 9e15))));
  draw(); return d;
}
