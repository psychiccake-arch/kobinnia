// Original page layouts, drawn in code. Page size is 1000 x 1400 units.
import { drawCover } from './covers.js';
import { paper } from './paint.js';
import { on as mine } from './dates.js';
import * as fun from './fun.js';
import { landscape } from './landscape.js';
import { COLORING, isColoring, drawLines } from './coloring.js';
export const W = 1000, H = 1400;
export const size = meta => meta.land ? [H, W] : [W, H];
export const PAPERS = { White: '#ffffff', Ivory: '#fbf7ec', Blush: '#fceff0', Mint: '#edf6f0', Sky: '#edf4fb', Lilac: '#f3effa', Kraft: '#e3d1b4', Night: '#23283a' };
export const ACCENTS = ['#d9694f', '#d58a1f', '#4d8f6b', '#3b82a0', '#7a67b8', '#c2578a', '#5b6470'];
export const isDark = p => p === 'Night';
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const UI = 'Nunito', HEAD = 'Lora';

let jolly = null; // set while a calendar with the holiday look is being drawn
const on = (y, m, d) => jolly ? fun.mixed(mine(y, m, d), y, m, d) : mine(y, m, d);

// Her dates can be any color: a very light one gets an outline, and a dark one gets white words. 'none' is just the words.
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), pale = h => Math.min(...rgb(h)) > 225, deep = h => { const [r, a, b] = rgb(h); return r * .3 + a * .59 + b * .11 < 120; };
function kit(g, o) {
  const dark = isDark(o.paper), c = {
    g, o, ink: dark ? '#eef0f8' : '#2b3338', mute: dark ? '#aab1c8' : '#6d777c',
    line: dark ? 'rgba(220,226,245,.28)' : 'rgba(50,65,75,.25)', accent: o.accent || ACCENTS[2],
    text(s, x, y, size = 22, a = {}) {
      g.fillStyle = a.c || c.ink; g.textAlign = a.al || 'left'; g.textBaseline = 'alphabetic';
      g.font = `${a.b ? 700 : 400} ${size}px ${a.f || UI}`; g.fillText(s, x, y);
    },
    spot(x, y, w, h, to, d, m = o.m, yr = o.y) { o.spots?.push({ box: [x, y, w, h], to, y: yr, m, d: d || 1 }); }, // a place that leads to another page when tapped
    // Birthdays and other dates, as small colored labels. (x, y) is the bottom corner when they stack upward, the top corner when they sit in a row.
    // Names of dates. In a day box they stack up from the bottom and wrap. In a row they sit side by side, get smaller, then use two lines.
    pills(l, x, y, w, max = 2, row = false, tall = 0) {
      if (!l.length) return; g.save(); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const font = px => g.font = `400 ${px}px ${UI}`, wide = t => g.measureText(t).width, extra = l.length - max;
      const all = extra <= 0 ? l : max < 2 ? [{ ...l[0], tail: ` +${extra}` }] : [...l.slice(0, max - 1), { c: '#d8d2c4', n: `+${extra + 1} more` }], text = e => e.n + (e.tail || '');
      // null when it does not fit without cutting a word in two
      const wrap = (t, room, n) => { const out = ['']; for (const v of t.split(/\s+/)) { const k = out.length - 1, j = out[k] ? out[k] + ' ' + v : v; if (wide(j) <= room) out[k] = j; else if (wide(v) > room || out.length >= n) return null; else out.push(v); } return out; };
      const chop = (e, room, n) => { const out = [], tail = e.tail || ''; let t = e.n; while (out.length < n - 1 && wide(t + tail) > room) { let i = t.length; while (i > 1 && wide(t.slice(0, i)) > room) i--; const sp = t.lastIndexOf(' ', i); if (sp > 0) i = sp; out.push(t.slice(0, i).trim()); t = t.slice(i).trim(); } if (wide(t + tail) > room) { while (t.length > 1 && wide(t + '…' + tail) > room) t = t.slice(0, -1); t = t.trimEnd() + '…'; } return [...out, t + tail]; };
      const fit = (e, room, tries) => { for (const [px, n] of tries) { font(px); const r = wrap(text(e), room, n); if (r) return { px, r }; } const [px, n] = tries[tries.length - 1]; font(px); return { px, r: chop(e, room, n) }; };
      const sizes = (from, to, n) => { const o = []; for (let p = from; p >= to; p -= .5) o.push([p, n]); return o; };
      let spare = tall ? Math.max(all.length, Math.floor((tall - 5 * all.length) / 16)) : max + 2, boxes; font(15); const need = all.map(e => wide(text(e)) + 14), roomy = need.reduce((n, v) => n + v + 5, -5) <= w, each = row ? (w - 5 * (all.length - 1)) / all.length : w - 2;
      boxes = all.map((e, i) => { const n = Math.max(1, spare - (all.length - i - 1)), f = row ? roomy ? { px: 15, r: [text(e)] } : fit(e, each - 14, [...sizes(15, 11, 1), ...sizes(12, 10.5, 2)]) : fit(e, w - 16, [...(e.fun ? sizes(15, 10, 1) : []), ...sizes(15, all.length > 1 ? 10 : 11.5, n)]); spare -= f.r.length; font(f.px); return { ...f, c: e.c, al: e.al || 'c', w: row || e.fit ? Math.max(...f.r.map(wide)) + 14 : each, h: row ? f.r.length > 1 ? 30 : 21 : 21 + (f.r.length - 1) * 16 }; });
      let px = row ? x + w - boxes.reduce((n, b) => n + b.w + 5, -5) : x, up = y - boxes.reduce((n, b) => n + b.h + 2, 0);
      const start = px; for (const b of boxes) { // words are in the middle unless she says otherwise, and so is a box that fits its words
        const al = { l: 0, c: .5, r: 1 }[b.al]; if (!row) px = start + (each - b.w) * al; g.textAlign = ['left', 'center', 'right'][al * 2];
        const py = row ? y - (b.h - 21) / 2 : up, bare = b.c === 'none'; if (!bare) c.box(px, py, b.w, b.h, 6, b.c); if (!bare && pale(b.c)) { g.strokeStyle = '#9aa5a3'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(px + .6, py + .6, b.w - 1.2, b.h - 1.2, 5.4); g.stroke(); }
        g.fillStyle = bare ? c.ink : deep(b.c) ? '#fff' : '#20302f'; font(b.px); b.r.forEach((t, i) => g.fillText(t, px + 7 + (b.w - 14) * al, py + (row && b.r.length > 1 ? 12.5 + i * 12.5 : 15.5 + i * 16))); if (row) px += b.w + 5; else up += b.h + 2;
      }
      g.restore();
    },
    deco(m, x, y) { if (jolly && !o.spots) fun.small(g, m, x, y, 37, dark, jolly.redraw); },
    dayspot(x, y, w, h, d) { c.spot(x, y, w, h, 'day', d.getDate(), d.getMonth(), d.getFullYear()); },
    ln(x1, y1, x2, y2, w = 1.4, col = c.line) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); },
    box(x, y, w, h, r = 10, fill) { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } else { g.strokeStyle = c.line; g.lineWidth = 1.6; g.stroke(); } },
    tint(x, y, w, h, r = 10, a = dark ? .3 : .16) { g.save(); g.globalAlpha = a; c.box(x, y, w, h, r, c.accent); g.restore(); },
    title(s, sub) {
      const R = (o.land ? H : W) - 60;
      if (jolly && !o.spots) { g.font = `400 54px ${HEAD}`; const a = 60 + g.measureText(s).width + 20; g.font = `400 24px ${UI}`; const b = R - (sub ? g.measureText(sub).width + 20 : 0); fun.garland(g, jolly.m, R + 60, dark); fun.banner(g, jolly.m, a, b, dark, jolly.redraw, jolly.year); }
      c.text(s, 60, 112, 54, { f: HEAD }); if (sub) c.text(sub, R, 108, 24, { al: 'right', c: c.mute }); c.ln(60, 138, R, 138, 3, c.accent);
    },
    rules(x, y, w, h, gap = 40) { for (let v = y + gap; v <= y + h + .1; v += gap) c.ln(x, v, x + w, v, 1.2); },
    checks(x, y, w, h, gap = 44) { for (let v = y + gap; v <= y + h + .1; v += gap) { c.box(x, v - 26, 20, 20, 5); c.ln(x + 32, v, x + w, v, 1.2); } },
    sec(name, x, y, w, h, kind, gap) {
      c.tint(x, y, w, 40, 8); c.text(name, x + 14, y + 28, 21, { b: 1 });
      if (kind === 'box') c.box(x, y + 48, w, h - 48);
      else if (kind) c[kind](x + 4, y + 44, w - 8, h - 44, gap);
    },
    circles(x, y, n, r, gap) { for (let i = 0; i < n; i++) { g.strokeStyle = c.line; g.lineWidth = 1.6; g.beginPath(); g.arc(x + i * gap, y, r, 0, 7); g.stroke(); } },
    table(x, y, w, rows, rh, cols) {
      const sum = cols.reduce((s, k) => s + k[1], 0); let cx = x;
      c.tint(x, y, w, 42, 8);
      cols.forEach(([n, f], i) => { c.text(n, cx + 12, y + 29, 20, { b: 1 }); if (i) c.ln(cx, y + 42, cx, y + 42 + rows * rh); cx += w * f / sum; });
      for (let i = 1; i <= rows; i++) c.ln(x, y + 42 + i * rh, x + w, y + 42 + i * rh, 1.2);
    }
  };
  return c;
}
const first = o => o.mon ? 1 : 0;
const names = o => DAYS.map((_, i) => DAYS[(i + first(o)) % 7]);
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
export function weekStart(o) { const d = new Date(o.y, o.m, o.d); d.setDate(d.getDate() - (d.getDay() - first(o) + 7) % 7); return d; }
const weekDays = o => { const s = weekStart(o); return [...Array(7)].map((_, i) => new Date(s.getFullYear(), s.getMonth(), s.getDate() + i)); };
const short = d => MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getDate();
const range = o => { const w = weekDays(o); return `${short(w[0])} – ${short(w[6])}, ${w[6].getFullYear()}`; };

const ev = d => on(d.getFullYear(), d.getMonth(), d.getDate());
function mini(c, y, m, x, top, w, size, head = true) {
  const o = c.o, cw = w / 7, off = (new Date(y, m, 1).getDay() - first(o) + 7) % 7;
  c.spot(x, top - size * 1.4, w, size * 1.9, 'month', 1, m, y); if (head) { c.text(MONTHS[m], x + 4, top, size * 1.35, { b: 1, c: c.accent }); if (jolly && !o.spots) fun.small(c.g, m, x + w - size * 1.9, top - size * 1.45, size * 1.8, isDark(o.paper), jolly.redraw); }
  names(o).forEach((n, i) => c.text(n[0], x + cw * (i + .5), top + size * 1.7, size * .8, { al: 'center', c: c.mute }));
  for (let d = 1; d <= dim(y, m); d++) { const k = d - 1 + off, day = on(y, m, d), e = day.find(v => v.c !== 'none'); if (e) { c.g.save(); c.g.globalAlpha = .75; c.g.fillStyle = e.c; c.g.beginPath(); c.g.arc(x + cw * (k % 7 + .5), top + size * (2.78 + 1.4 * (k / 7 | 0)), size * .66, 0, 7); c.g.fill(); if (pale(e.c)) { c.g.strokeStyle = '#7f8b89'; c.g.lineWidth = 1.3; c.g.stroke(); } c.g.restore(); } c.spot(x + cw * (k % 7), top + size * (2.1 + 1.4 * (k / 7 | 0)), cw, size * 1.4, 'day', d, m, y); c.text(d, x + cw * (k % 7 + .5), top + size * (3.1 + 1.4 * (k / 7 | 0)), size * .92, { al: 'center', b: !e && day.length ? 1 : 0, ...(e && (isDark(o.paper) || deep(e.c)) ? { c: deep(e.c) ? '#fff' : '#20302f' } : {}) }); }
}
function month(c, x, y, w, h) {
  const { o, g } = c, off = (new Date(o.y, o.m, 1).getDay() - first(o) + 7) % 7, n = dim(o.y, o.m), rows = Math.ceil((off + n) / 7), cw = w / 7, rh = (h - 40) / rows;
  names(o).forEach((d, i) => { if (jolly) { g.save(); g.globalAlpha = isDark(o.paper) ? .4 : .6; c.box(x + cw * i + 1, y, cw - 2, 36, 6, fun.tone(o.m, i)); g.restore(); } else c.tint(x + cw * i + 1, y, cw - 2, 36, 6); c.text(cw > 100 ? d.slice(0, 3) : d[0], x + cw * (i + .5), y + 26, 20, { al: 'center', b: 1 }); });
  for (let k = 0; k < rows * 7; k++) {
    const cx = x + cw * (k % 7), cy = y + 40 + rh * (k / 7 | 0), d = k - off + 1;
    if (d < 1 || d > n) { c.tint(cx + 1, cy + 1, cw - 2, rh - 2, 4, .06); if (jolly && !o.spots) fun.spare(g, cx, cy, cw, rh, o.m, k, isDark(o.paper), jolly.redraw); } else { if (jolly && !o.spots) fun.dayPic(g, cx, cy, cw, rh, o.y, o.m, d, isDark(o.paper), jolly.redraw); c.text(d, cx + 10, cy + 29, 23, { b: 1 }); c.spot(cx, cy, Math.min(cw, 64), 44, 'day', d); c.pills(on(o.y, o.m, d), cx + 4, cy + rh - 2, cw - 6, rh > 150 ? 3 : 2, false, jolly ? rh * .62 : rh - 38); }
    g.strokeStyle = c.line; g.lineWidth = 1.3; g.strokeRect(cx, cy, cw, rh);
  }
}

export const TEMPLATES = {
  blank: ['Blank', 'Paper', () => {}],
  lined: ['Lined', 'Paper', c => c.rules(60, 110, 880, 1220, 44)],
  narrow: ['Narrow lined', 'Paper', c => c.rules(60, 90, 880, 1260, 32)],
  dots: ['Dot grid', 'Paper', c => { c.g.fillStyle = c.line; c.g.beginPath(); for (let y = 40; y < H - 20; y += 40) for (let x = 40; x < W; x += 40) { c.g.moveTo(x + 2.4, y); c.g.arc(x, y, 2.4, 0, 7); } c.g.fill(); }],
  grid: ['Graph', 'Paper', c => { for (let x = 40; x < W; x += 40) c.ln(x, 40, x, 1360, .8); for (let y = 40; y <= 1360; y += 40) c.ln(40, y, 960, y, .8); }],
  watercolor: ['Watercolor paper', 'Paper', c => paper(c.g, 'watercolor')],
  canvas: ['Canvas', 'Paper', c => paper(c.g, 'canvas')],
  cornell: ['Cornell notes', 'Paper', c => { c.title('Notes', 'Date'); c.text('Cues', 60, 180, 22, { b: 1, c: c.accent }); c.ln(320, 150, 320, 1120, 2); c.rules(345, 150, 595, 960); c.sec('Summary', 60, 1140, 880, 200, 'rules'); }],

  month: ['Month', 'Calendars', c => { c.title(MONTHS[c.o.m], c.o.y); month(c, 50, 165, 900, 1185); }, 'month'],
  monthnotes: ['Month + notes', 'Calendars', c => { c.title(MONTHS[c.o.m], c.o.y); month(c, 50, 165, 900, 800); c.sec('To do', 50, 990, 435, 350, 'checks'); c.sec('Notes', 515, 990, 435, 350, 'rules'); }, 'month'],
  monthfocus: ['Month + goals', 'Calendars', c => {
    c.title(MONTHS[c.o.m], c.o.y); c.sec('Goals', 50, 165, 230, 370, 'checks'); c.sec('Birthdays', 50, 560, 230, 370, 'rules'); c.sec('Don\'t forget', 50, 955, 230, 385, 'rules'); month(c, 300, 165, 650, 1175);
  }, 'month'],
  year: ['Year at a glance', 'Calendars', c => { c.title(String(c.o.y), 'Year at a glance'); for (let m = 0; m < 12; m++) mini(c, c.o.y, m, 60 + (m % 3) * 303, 205 + (m / 3 | 0) * 295, 274, 24); }, 'year'],
  yearplan: ['Year planner boxes', 'Calendars', c => { c.title(String(c.o.y), 'Big plans'); for (let m = 0; m < 12; m++) { c.sec(MONTHS[m], 50 + (m % 3) * 305, 165 + (m / 3 | 0) * 298, 290, 280, 'rules', 38); c.deco(m, 300 + (m % 3) * 305, 166 + (m / 3 | 0) * 298); c.spot(50 + (m % 3) * 305, 165 + (m / 3 | 0) * 298, 290, 40, 'month', 1, m); } }, 'year'],
  week: ['Week, boxes', 'Calendars', c => {
    c.title('This week', range(c.o)); weekDays(c.o).forEach((d, i) => { const x = 50 + (i % 2) * 457, y = 165 + (i / 2 | 0) * 298; c.sec(DAYS[d.getDay()] + '  ' + d.getDate(), x, y, 443, 280, 'rules', 38); c.dayspot(x, y, 443, 40, d); c.pills(ev(d), x + 190, y + 9.5, 245, 2, true); });
    c.sec('Notes', 507, 1059, 443, 280, 'box');
  }, 'week'],
  weekrows: ['Week, rows', 'Calendars', c => {
    c.title('Week', range(c.o)); weekDays(c.o).forEach((d, i) => { const y = 160 + i * 170; c.dayspot(50, y, 130, 156, d); c.tint(50, y, 130, 156, 10); c.text(DAYS[d.getDay()].slice(0, 3), 115, y + 58, 26, { al: 'center', b: 1 }); c.text(d.getDate(), 115, y + 112, 46, { al: 'center', f: HEAD }); c.rules(200, y - 4, 750, 156, 40); c.pills(ev(d), 450, y + 5, 500, 3, true); });
  }, 'week'],
  weekhours: ['Week, hourly', 'Calendars', c => {
    c.title('Schedule', range(c.o)); const cw = 118; weekDays(c.o).forEach((d, i) => { const x = 120 + i * cw; c.dayspot(x, 160, cw, 62, d); c.tint(x + 2, 160, cw - 4, 62, 8); c.text(DAYS[d.getDay()].slice(0, 3), x + cw / 2, 186, 19, { al: 'center', b: 1 }); c.text(d.getDate(), x + cw / 2, 212, 22, { al: 'center' }); c.ln(x, 230, x, 1350); c.pills(ev(d), x + 3, 1348, cw - 4, 3); });
    for (let h = 0; h <= 16; h++) { const y = 240 + h * 68, t = h + 6; c.ln(120, y, 946, y, 1.2); if (h < 16) c.text((t % 12 || 12) + (t < 12 ? ' am' : ' pm'), 108, y + 24, 18, { al: 'right', c: c.mute }); }
  }, 'week'],
  day: ['Day', 'Calendars', c => {
    const d = new Date(c.o.y, c.o.m, c.o.d); c.title(DAYS[d.getDay()], `${MONTHS[c.o.m]} ${c.o.d}, ${c.o.y}`); c.pills(ev(d), 50, 142, 900, 4, true);
    c.sec('Schedule', 50, 165, 440, 1175); for (let h = 0; h < 16; h++) { const y = 262 + h * 70, t = h + 6; c.text((t % 12 || 12) + (t < 12 ? ' am' : ' pm'), 118, y - 8, 18, { al: 'right', c: c.mute }); c.ln(130, y, 486, y, 1.2); }
    c.sec('Top three', 515, 165, 435, 190, 'checks'); c.sec('To do', 515, 380, 435, 400, 'checks'); c.sec('Meals', 515, 805, 435, 220, 'rules'); c.sec('Notes', 515, 1050, 435, 290, 'box');
  }, 'day'],

  habits: ['Habit tracker', 'Trackers', c => {
    const n = dim(c.o.y, c.o.m), x0 = 250, cw = 700 / n; c.title('Habits', `${MONTHS[c.o.m]} ${c.o.y}`);
    for (let d = 1; d <= n; d++) c.text(d, x0 + cw * (d - .5), 190, 13, { al: 'center', c: c.mute });
    for (let r = 0; r < 18; r++) { const y = 205 + r * 62; c.ln(50, y + 48, 238, y + 48, 1.2); for (let d = 0; d < n; d++) c.box(x0 + cw * d + 1.5, y + 12, cw - 3, 36, 4); }
  }, 'month'],
  mood: ['Year of moods', 'Trackers', c => {
    c.title('Year of moods', c.o.y); const cw = 54; MONTHS.forEach((m, i) => c.text(m.slice(0, 1), 130 + cw * (i + .5), 185, 22, { al: 'center', b: 1 }));
    for (let d = 1; d <= 31; d++) { const y = 196 + (d - 1) * 37; c.text(d, 116, y + 25, 17, { al: 'right', c: c.mute }); for (let m = 0; m < 12; m++) if (d <= dim(c.o.y, m)) c.box(130 + cw * m + 2, y + 2, cw - 4, 33, 5); }
    ['Great', 'Good', 'Okay', 'Low', 'Rough'].forEach((s, i) => { c.box(810, 210 + i * 60, 34, 34, 6); c.text(s, 856, 235 + i * 60, 22); });
  }, 'year'],
  selfcare: ['Self-care week', 'Trackers', c => {
    c.title('Taking care', range(c.o)); weekDays(c.o).forEach((d, i) => { const y = 165 + i * 168; c.box(50, y, 900, 154); c.text(DAYS[d.getDay()], 70, y + 38, 24, { b: 1, c: c.accent }); c.text('Water', 70, y + 84, 20); c.circles(160, y + 78, 8, 13, 34); c.text('Sleep', 70, y + 128, 20); c.circles(160, y + 122, 8, 13, 34); c.text('Moved', 460, y + 38, 20); c.ln(530, y + 40, 930, y + 40); c.text('Felt', 460, y + 84, 20); c.ln(530, y + 86, 930, y + 86); c.text('Joy', 460, y + 128, 20); c.ln(530, y + 130, 930, y + 130); });
  }, 'week'],
  budget: ['Budget', 'Trackers', c => { c.title('Budget', `${MONTHS[c.o.m]} ${c.o.y}`); c.sec('Money in', 50, 165, 435, 260, 'rules'); c.sec('Bills', 515, 165, 435, 260, 'checks'); c.table(50, 450, 900, 15, 50, [['Date', 1.2], ['What', 4], ['Category', 2], ['Amount', 1.5]]); c.sec('Saved this month', 50, 1262, 900, 90, 'rules'); }, 'month'],
  workout: ['Workout log', 'Trackers', c => { c.title('Workout', 'Date'); c.table(50, 165, 900, 14, 62, [['Exercise', 3], ['Sets', 1], ['Reps', 1], ['Weight', 1.2], ['Notes', 2]]); c.sec('How it felt', 50, 1110, 900, 230, 'rules'); }],
  reading: ['Reading log', 'Trackers', c => { c.title('Books'); for (let i = 0; i < 6; i++) { const y = 165 + i * 198; c.box(50, y, 125, 180); ['Title', 'Author', 'Thoughts'].forEach((s, k) => { c.text(s, 200, y + 34 + k * 58, 20, { c: c.mute }); c.ln(300, y + 38 + k * 58, 760, y + 38 + k * 58); }); c.text('Rating', 790, y + 34, 20, { c: c.mute }); c.circles(804, y + 66, 5, 11, 30); } }],

  todo: ['To-do list', 'Lists', c => { c.title('To do'); c.checks(60, 150, 880, 1190, 54); }],
  priority: ['Priorities', 'Lists', c => { c.title('Priorities'); [['Do first', 0, 0], ['Schedule', 1, 0], ['Hand off', 0, 1], ['Let go', 1, 1]].forEach(([s, x, y]) => c.sec(s, 50 + x * 457, 165 + y * 595, 443, 575, 'checks')); }],
  grocery: ['Groceries', 'Lists', c => { c.title('Groceries'); ['Produce', 'Meat & fish', 'Dairy', 'Pantry', 'Frozen', 'Household'].forEach((s, i) => c.sec(s, 50 + (i % 2) * 457, 165 + (i / 2 | 0) * 398, 443, 375, 'checks')); }],
  meals: ['Meal plan', 'Lists', c => { c.title('Meals', range(c.o)); c.table(50, 165, 900, 7, 120, [['', 1.1], ['Breakfast', 2], ['Lunch', 2], ['Dinner', 2]]); weekDays(c.o).forEach((d, i) => c.text(DAYS[d.getDay()].slice(0, 3), 64, 275 + i * 120, 24, { b: 1, c: c.accent })); c.sec('Shopping', 50, 1070, 900, 270, 'checks'); }, 'week'],
  packing: ['Packing list', 'Lists', c => { c.title('Packing', 'Trip'); ['Clothes', 'Toiletries', 'Tech', 'Documents', 'For the trip', 'Last minute'].forEach((s, i) => c.sec(s, 50 + (i % 2) * 457, 165 + (i / 2 | 0) * 398, 443, 375, 'checks')); }],
  birthdays: ['Birthdays', 'Lists', c => { c.title('Birthdays'); MONTHS.forEach((m, i) => c.sec(m, 50 + (i % 3) * 305, 165 + (i / 3 | 0) * 298, 290, 280, 'rules', 38)); }],
  cleaning: ['Home chores', 'Lists', c => { c.title('Around the house'); c.sec('Every day', 50, 165, 435, 560, 'checks'); c.sec('Every week', 515, 165, 435, 560, 'checks'); c.sec('Every month', 50, 750, 435, 590, 'checks'); c.sec('Now and then', 515, 750, 435, 590, 'checks'); }],

  gratitude: ['Gratitude', 'Journaling', c => { c.title('Grateful', 'Date'); c.sec('Three good things', 50, 165, 900, 330, 'rules', 90); c.sec('Someone I appreciate', 50, 520, 900, 230, 'rules', 44); c.sec('A small win', 50, 775, 900, 230, 'rules', 44); c.sec('Tomorrow I look forward to', 50, 1030, 900, 310, 'rules', 44); }],
  diary: ['Diary + photo', 'Journaling', c => { c.title('Today', 'Date'); c.box(50, 170, 520, 440, 14); c.sec('Highlights', 595, 170, 355, 440, 'rules'); c.rules(50, 630, 900, 700, 44); }],
  goals: ['Goals', 'Journaling', c => { c.title('Goals'); for (let i = 0; i < 3; i++) { const y = 165 + i * 398; c.sec('Goal ' + (i + 1), 50, y, 900, 100, 'rules', 50); c.text('Why it matters', 60, y + 140, 20, { c: c.mute }); c.rules(54, y + 140, 410, 210, 42); c.text('Steps', 515, y + 140, 20, { c: c.mute }); c.checks(515, y + 140, 431, 210, 42); } }],
  trip: ['Trip planner', 'Journaling', c => { c.title('Trip', 'Dates'); c.sec('Flights & stays', 50, 165, 435, 330, 'rules'); c.sec('Must see', 515, 165, 435, 330, 'checks'); for (let i = 0; i < 6; i++) c.sec('Day ' + (i + 1), 50 + (i % 3) * 305, 520 + (i / 3 | 0) * 415, 290, 395, 'rules'); }],
  recipe: ['Recipe', 'Journaling', c => { c.title('Recipe'); c.text('Serves', 60, 185, 21, { c: c.mute }); c.ln(130, 188, 300, 188); c.text('Time', 340, 185, 21, { c: c.mute }); c.ln(395, 188, 560, 188); c.sec('Ingredients', 50, 215, 330, 760, 'checks'); c.sec('Steps', 405, 215, 545, 760, 'rules'); c.sec('Photo', 50, 1000, 435, 340, 'box'); c.sec('Notes for next time', 515, 1000, 435, 340, 'rules'); }],
  project: ['Project', 'Journaling', c => { c.title('Project'); c.sec('The idea', 50, 165, 900, 230, 'rules'); c.sec('Tasks', 50, 420, 435, 560, 'checks'); c.sec('Sketches', 515, 420, 435, 560, 'box'); c.sec('Supplies', 50, 1005, 435, 335, 'checks'); c.sec('Notes', 515, 1005, 435, 335, 'rules'); }]
};
for (const k in COLORING) TEMPLATES[k] = [COLORING[k], 'Coloring', () => {}];
const WIDE = landscape({ MONTHS, DAYS, HEAD, dim, weekDays, range, mini, month, ev });
export const GROUPS = ['Calendars', 'Trackers', 'Lists', 'Journaling', 'Coloring', 'Paper'];

// The holiday look (opt.fun) is for calendars only. A week belongs to the month most of it is in.
export const canBeFun = tpl => TEMPLATES[tpl]?.[1] === 'Calendars';
function lay(meta, t, g, o, redraw) {
  if (o.fun && canBeFun(meta.tpl)) jolly = { m: meta.tpl.startsWith('week') ? weekDays(o)[3].getMonth() : o.m, year: meta.tpl.startsWith('year'), redraw };
  try { (meta.land ? WIDE[meta.tpl] : t[2])(kit(g, o)); } finally { jolly = null; }
}
export function drawTemplate(g, meta, redraw) {
  if (meta.tpl === 'cover') { g.save(); drawCover(g, meta.opt, redraw, meta.land); return g.restore(); }
  g.fillStyle = PAPERS[meta.paper] || '#fff'; g.fillRect(0, 0, ...size(meta));
  if (isColoring(meta.tpl)) return drawLines(g, meta.tpl, ...size(meta), isDark(meta.paper));
  const t = TEMPLATES[meta.tpl], n = new Date(), o = { y: n.getFullYear(), m: n.getMonth(), d: n.getDate(), ...meta.opt, paper: meta.paper, accent: meta.accent, land: meta.land };
  if (t) { g.save(); lay(meta, t, g, o, redraw); g.restore(); }
}
// Coloring pages keep their lines on top of the paint.
export const drawOver = (g, meta) => { if (isColoring(meta.tpl)) drawLines(g, meta.tpl, ...size(meta), isDark(meta.paper)); };
// The places on a calendar page that lead to another page.
let scratch = null; const known = new Map();
export function spots(meta) {
  const t = TEMPLATES[meta.tpl]; if (!t?.[3] || meta.opt?.y == null) return []; const key = JSON.stringify([meta.tpl, !!meta.land, meta.opt]); if (known.has(key)) return known.get(key);
  scratch ||= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'); const o = { ...meta.opt, paper: meta.paper, accent: meta.accent, land: meta.land, spots: [] };
  scratch.save(); lay(meta, t, scratch, o); scratch.restore(); const u = ['monthnotes', 'monthfocus'].includes(meta.tpl) ? 'month' : meta.tpl.startsWith('week') ? 'week' : meta.tpl;
  if (['month', 'week', 'day'].includes(u)) o.spots.push({ box: [50, 50, 620, 84], title: 1, to: u === 'month' ? 'year' : 'month', y: o.y, m: o.m, d: 1 }); // the title goes one step back up
  const out = o.spots; known.set(key, out); return out;
}
export function pageLabel(meta) {
  if (meta.tpl === 'cover') return 'Cover';
  const t = TEMPLATES[meta.tpl]; if (!t) return 'Page';
  const o = meta.opt || {};
  if (o.y == null || !t[3]) return t[0];
  const when = { month: `${MONTHS[o.m]} ${o.y}`, year: o.y, week: 'Week of ' + short(weekStart(o)), day: short(new Date(o.y, o.m, o.d)) }[t[3]];
  return ['month', 'week', 'day', 'year'].includes(meta.tpl) ? String(when) : `${t[0]}, ${when}`;
}
