export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat().filter(k => k != null && k !== false)); return e;
}
const P = {
  left: 'M4 6h16M4 11h9M4 16h13M4 21h7', center: 'M4 6h16M7.500 11h9M5.500 16h13M8.500 21h7', right: 'M4 6h16M11 11h9M7 16h13M13 21h7', back: 'M15 5l-7 7 7 7', voice: 'M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM5.500 11.500a6.500 6.500 0 0013 0M12 18v3.500M8.500 21.500h7', play: 'M7 4.500l12 7.500-12 7.500z', pause: 'M8 5v14M16 5v14', download: 'M12 3v12M8 11l4 4 4-4M5 20h14', next: 'M9 5l7 7-7 7', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3', plus: 'M12 5v14M5 12h14', more: 'M5 11.500v1M12 11.500v1M19 11.500v1',
  pages: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', paint: 'M20 4c-5 2-9 6-11 9l2 2c3-2 7-6 9-11zM8.500 13.500c-3 0-4 2-4 4 0 1.500-1 2-2 2 3 2 8 1 8-3.500z', share: 'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2', find: 'M10.500 4a6.500 6.500 0 110 13 6.500 6.500 0 010-13zM15.500 15.500L21 21', bin: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6', star: 'M12 4l2.400 5 5.600.700-4.100 3.800 1.100 5.500-5-2.700-5 2.700 1.100-5.500L4 9.700 9.600 9z', fill: 'M11 3l9 9-8 8a2 2 0 01-3 0l-6-6a2 2 0 010-3zM4 12h15M20.500 15.500c1.500 2 2 3 2 4a2 2 0 01-4 0c0-1 .500-2 2-4z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3', scrap: 'M20 6L9.500 15.500M20 18L9.500 8.500M6.500 3.500a3 3 0 110 6 3 3 0 010-6zM6.500 14.500a3 3 0 110 6 3 3 0 010-6z', smudge: 'M9 12V5a1.800 1.800 0 013.600 0v6l4.400 1.200a2 2 0 011.500 2.200L18 18a4 4 0 01-4 3h-2.500a4 4 0 01-3.200-1.600L5 15.500a1.600 1.600 0 012.300-2.200zM3 9c1-1.500 1-3 0-5M17 8c1.500-1 3-1 4 0', pen: 'M12 3l5 9-3 9h-4l-3-9zM12 3v9', fine: 'M4 20l1-5L16 4l4 4L9 19z', hi: 'M9 14l-3 3v3h5l2-2M9 14l8-10 4 4-9 9z', erase: 'M8 20l-5-5L14 4l7 7-9 9zM8 20h13M9 9l7 7', select: 'M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4', text: 'M5 7V5h14v2M12 5v14M9 19h6', tape: 'M3 14L14 3l7 7-11 11zM8 9l7 7M11 6l7 7', sticker: 'M20 13A8.500 8.500 0 1111 4zM20 13c-6 0-9-3-9-9M20 13L11 4', photo: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01', shape: 'M4 11V4h7v7zM16.500 12.500a4 4 0 110 8 4 4 0 010-8z', cloud: 'M7 18a4 4 0 010-8 6 6 0 0111-1 4.500 4.500 0 010 9z', close: 'M6 6l12 12M18 6L6 18'
};
export const icon = n => el('span', { class: 'ic', html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>` });
export const btn = (label, onclick, o = {}) => el('button', { type: 'button', class: o.class || '', onclick, title: o.icon ? label : null, 'aria-label': o.icon ? label : null, 'aria-pressed': o.on == null ? null : String(!!o.on), disabled: o.disabled }, o.icon ? icon(o.icon) : null, !o.icon || o.text ? el('span', {}, label) : null);
export function sheet(title, ...body) {
  const d = el('dialog', { class: 'sheet' }, el('header', {}, el('h2', {}, title), btn('Close', () => d.close(), { icon: 'close', class: 'flat' })), el('div', { class: 'body' }, ...body));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  document.body.append(d); d.showModal(); return d;
}
let tt;
export function toast(msg, action, fn, ms = 6000) {
  document.querySelector('.toast')?.remove(); clearTimeout(tt);
  const t = el('div', { class: 'toast', role: 'status' }, el('span', {}, msg), action && btn(action, () => { t.remove(); fn(); }));
  document.body.append(t); tt = setTimeout(() => t.remove(), ms);
}
// While the any-color picker is open its input must stay on the page, or the picker closes.
// So pick(color, true) means "still choosing": update the result, but don't rebuild this row.
const choosing = (e, pick) => { const l = e.target.parentNode; l.style.setProperty('--c', e.target.value); l.parentNode?.querySelectorAll('[aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', 'false')); pick(e.target.value, true); };
export const swatches = (list, cur, pick, custom) => el('div', { class: 'sw' }, ...list.map(c => el('button', { type: 'button', class: 'dot', style: `--c:${c}`, 'aria-label': 'Color ' + c, 'aria-pressed': String(c === cur), onclick: () => pick(c) })),
  custom && el('label', { class: 'dot any', style: `--c:${list.includes(cur) ? 'transparent' : cur}`, title: 'Any color' }, el('input', { type: 'color', value: cur, 'aria-label': 'Any color', oninput: e => choosing(e, pick), onchange: e => choosing(e, pick) })));
