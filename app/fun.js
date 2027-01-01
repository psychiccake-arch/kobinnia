// The holiday look for calendars: a garland, pictures in the heading, and each holiday on its day.
// It only ever fills empty space. Nothing on a layout moves when it is turned on or off, and released pictures should stay where they are.
import { stickerBitmap } from './stickers.js';
import { chosen } from './dates.js';
// For each month: pictures, garland, and colors for the weekday names.
const THEMES = [
  [['snowman', 'mittens', 'snow', 'cocoa', 'party'], 'snow', ['#a4cbe6', '#c5b4e6', '#b9dbe3']],
  [['hearts', 'chocolates', 'lovebirds', 'waxletter', 'gardenrose'], 'hearts', ['#f3a6b5', '#f7c8c2', '#e6b3d3']],
  [['clover', 'rainbow', 'kite', 'birdhouse', 'tulip'], 'clovers', ['#a9d3b5', '#d9e3a0', '#a5d8cf']],
  [['easteregg', 'bunny', 'umbrella', 'flowerbasket', 'butterfly'], 'eggs', ['#f3b8cf', '#f2dc8c', '#b6dcc0', '#bfc9ee']],
  [['bouquet', 'bee', 'peony', 'ladybug', 'wildflowers'], 'flowers', ['#f5b5c0', '#f7d59a', '#b9dbae']],
  [['sun', 'strawberry', 'watermelon', 'sunglasses', 'flipflops'], 'suns', ['#f7cf7a', '#f6b39a', '#a5d8cf']],
  [['fireworks', 'flag', 'popsicle', 'beachball', 'sandcastle'], 'july', ['#eb9c95', '#e9e4da', '#9db8dc']],
  [['icecream', 'pineapple', 'palmtree', 'campfire', 'sunbloom'], 'flags', ['#f7c59f', '#9fd8d3', '#f2dc8c']],
  [['schoolbus', 'apple', 'pencil', 'bookstack', 'mapleleaf'], 'apples', ['#eba398', '#f2cf7e', '#b5cfa3']],
  [['pumpkin', 'bat', 'witchhat', 'candycorn', 'cauldron'], 'spooky', ['#f4b07a', '#b9a5d6', '#c9cf9a']],
  [['turkey', 'pie', 'corn', 'acorns', 'oakleaf'], 'leaves', ['#e9ae7c', '#d9a07f', '#e6cb80']],
  [['xmastree', 'stocking', 'ornament', 'wreath', 'gift'], 'lights', ['#e99f98', '#a9ccae', '#ecd48c']]
];
const nth = (y, m, day, n) => { const f = new Date(y, m, 1).getDay(); return 1 + (day - f + 7) % 7 + (n - 1) * 7; }, last = (y, m, day) => { const n = new Date(y, m + 1, 0); return n.getDate() - (n.getDay() - day + 7) % 7; };
export function easter(y) { const a = y % 19, b = y / 100 | 0, c = y % 100, h = (19 * a + b - (b >> 2) - ((b - ((b + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - c % 4) % 7, m = (a + 11 * h + 22 * l) / 451 | 0, n = h + l - 7 * m + 114; return [(n / 31 | 0) - 1, n % 31 + 1]; }
// Month.day from 2024 on: Lunar New Year, first day of Passover, first day of Hanukkah (it starts the evening before).
const MOON = '2.10 4.23 12.26|1.29 4.13 12.15|2.17 4.2 12.5|2.6 4.22 12.25|1.26 4.11 12.13|2.13 3.31 12.2|2.3 4.18 12.21|1.23 4.8 12.10|2.11 3.27 11.28|1.31 4.14 12.17|2.19 4.4 12.7|2.8 4.24 12.26|1.28 4.12 12.14|2.15 3.31 12.3|2.4 4.20 12.22|1.24 4.9 12.12|2.12 3.29 11.30'.split('|').map(r => r.split(' ').map(s => s.split('.').map(Number)));
// The same for holidays most calendars leave out. Ramadan and the Eids can be a day off, because they follow the sighting of the moon. A dash is a year without one.
const table = t => t.split(' ').map(r => r.split('/').filter(x => x !== '-').map(x => x.split('.').map(Number)));
const ROSH = table('10.3 9.23 9.12 10.2 9.21 9.10 9.28 9.18 9.6 9.24 9.14 10.4 9.22 9.10 9.30 9.19 9.8'), YOM = table('10.12 10.2 9.21 10.11 9.30 9.19 10.7 9.27 9.15 10.3 9.23 10.13 10.1 9.19 10.9 9.28 9.17'), PURIM = table('3.24 3.14 3.3 3.23 3.12 3.1 3.19 3.9 2.26 3.15 3.5 3.25 3.13 3.1 3.21 3.10 2.28');
const RAMADAN = table('3.11 3.1 2.18 2.8 1.28 1.16 1.5/12.26 12.16 12.4 11.23 11.12 11.1 10.21 10.10 9.30 9.19 9.8'), FITR = table('4.10 3.30 3.20 3.9 2.26 2.14 2.4 1.24 1.14 1.3/12.23 12.12 12.1 11.19 11.9 10.29 10.19 10.7'), ADHA = table('6.16 6.6 5.27 5.16 5.5 4.24 4.13 4.2 3.22 3.12 3.1 2.19 2.8 1.27 1.16 1.5/12.26 12.15'), DIWALI = table('10.31 10.20 11.8 10.29 10.17 11.5 10.26');
// Each works out its days as [month from 0, day]. Her choices are saved by name (n), so never rename one. The big ones are on until she says otherwise.
const on = (m, d) => () => [[m, d]], rule = (m, f) => y => [[m, f(y)]], moon = i => y => MOON[y - 2024] ? [[MOON[y - 2024][i][0] - 1, MOON[y - 2024][i][1]]] : [], listed = t => y => (t[y - 2024] || []).map(([m, d]) => [m - 1, d]);
const near = k => y => { const [m, d] = easter(y), t = new Date(y, m, d + k); return [[t.getMonth(), t.getDate()]]; };
const H = (n, pic, days, big, long) => ({ n, pic, days, big, long });
export const HOLIDAYS = [
  H("New Year's Day", 'party', on(0, 1), 1), H('MLK Day', 'dove', rule(0, y => nth(y, 0, 1, 3)), 1, 'Martin Luther King Jr. Day'), H("Valentine's Day", 'heart', on(1, 14), 1), H("Presidents' Day", 'flag', rule(1, y => nth(y, 1, 1, 3)), 1), H("St. Patrick's", 'clover', on(2, 17), 1, "St. Patrick's Day"), H('Easter', 'easteregg', near(0), 1), H("Mother's Day", 'bouquet', rule(4, y => nth(y, 4, 0, 2)), 1), H('Memorial Day', 'poppy', rule(4, y => last(y, 4, 1)), 1), H('Juneteenth', 'juneteenth', on(5, 19), 1), H("Father's Day", 'necktie', rule(5, y => nth(y, 5, 0, 3)), 1), H('4th of July', 'fireworks', on(6, 4), 1), H('Labor Day', 'flag', rule(8, y => nth(y, 8, 1, 1)), 1), H('Halloween', 'pumpkin', on(9, 31), 1), H('Veterans Day', 'flag', on(10, 11), 1), H('Thanksgiving', 'turkey', rule(10, y => nth(y, 10, 4, 4)), 1), H('Christmas Eve', 'stocking', on(11, 24), 1), H('Christmas', 'xmastree', on(11, 25), 1), H("New Year's Eve", 'sparkle', on(11, 31), 1),
  H('Lunar New Year', 'paperlantern', moon(0)), H('Groundhog Day', 'groundhog', on(1, 2)), H('Pizza Day', 'pizza', on(1, 9)), H('Mardi Gras', 'jesterhat', near(-47)), H('Ash Wednesday', 'candle', near(-46)), H('Ramadan', 'lantern', listed(RAMADAN), 0, 'Ramadan begins'), H('Purim', 'party', listed(PURIM)), H("Women's Day", 'tulip', on(2, 8), 0, "International Women's Day"), H('Clocks forward', 'clock', rule(2, y => nth(y, 2, 0, 2))), H('Pi Day', 'pie', on(2, 14)), H('Eid al-Fitr', 'moon', listed(FITR)), H('Palm Sunday', 'fernfrond', near(-7)), H('Good Friday', 'calla', near(-2)), H('Passover', 'matzah', moon(1), 0, 'Passover begins'), H("April Fools'", 'jesterhat', on(3, 1), 0, "April Fools' Day"), H('Earth Day', 'earth', on(3, 22)), H('Arbor Day', 'tree', rule(3, y => last(y, 3, 5))), H('Cinco de Mayo', 'maracas', on(4, 5)), H('Eid al-Adha', 'moon', listed(ADHA)), H('Donut Day', 'donut', rule(5, y => nth(y, 5, 5, 1))), H('Flag Day', 'flag', on(5, 14)), H('Ice Cream Day', 'icecream', rule(6, y => nth(y, 6, 0, 3))), H('Cat Day', 'cat', on(7, 8)), H("S'mores Day", 'campfire', on(7, 10)), H('Dog Day', 'paw', on(7, 26)), H('Grandparents', 'hearts', rule(8, y => nth(y, 8, 1, 1) + 6), 0, 'Grandparents Day'), H('Patriot Day', 'flag', on(8, 11)), H('Rosh Hashanah', 'apple', listed(ROSH)), H('Yom Kippur', 'candle', listed(YOM)), H('Coffee Day', 'coffee', on(8, 29)), H('Indigenous', 'sunbloom', rule(9, y => nth(y, 9, 1, 2)), 0, "Indigenous Peoples' Day"), H('Columbus Day', 'compassrose', rule(9, y => nth(y, 9, 1, 2))), H('Diwali', 'candle', listed(DIWALI)), H('Clocks back', 'clock', rule(10, y => nth(y, 10, 0, 1))), H('Election Day', 'flag', rule(10, y => nth(y, 10, 1, 1) + 1)), H('Black Friday', 'bag', rule(10, y => nth(y, 10, 4, 4) + 1)), H('Hanukkah', 'menorah', moon(2), 0, 'Hanukkah begins'), H('Kwanzaa', 'kinara', on(11, 26), 0, 'Kwanzaa begins')
];
const years = new Map();
function year(y) {
  if (years.has(y)) return years.get(y); const out = new Map(); for (const h of HOLIDAYS) for (const [m, d] of h.days(y)) { const k = m * 100 + d; out.set(k, [...(out.get(k) || []), { n: h.n, pic: h.pic, big: h.big, c: THEMES[m][2][0], fun: 1 }]); }
  years.set(y, out); return out;
}
export const dayIn = (n, y) => { const t = HOLIDAYS.find(h => h.n === n).days(y)[0]; return t && new Date(y, ...t); };
const bare = s => s.toLowerCase().replace(/[^a-z0-9]|day$/g, '');
export const everyHoliday = (y, m, d) => year(y).get(m * 100 + d) || [];
export const holidaysOn = (y, m, d) => everyHoliday(y, m, d).filter(h => chosen(h.n) ?? h.big);
// Her own dates come first. A holiday she already added herself is not written twice, but keeps its picture.
export const mixed = (own, y, m, d) => [...own, ...holidaysOn(y, m, d).filter(h => !own.some(o => bare(o.n).includes(bare(h.n))))];
export const tone = (m, i) => THEMES[m][2][i % THEMES[m][2].length];

// Pictures load in the background. Everyone waiting is told once, when the last one is in, so a page is not redrawn for each.
const asked = new Set(), waiting = new Set(); let left = 0;
export const loaded = () => !left;
// Smaller copies for the screen, because shrinking the full picture every time is slow. Big prints use the full one.
const copies = new Map();
function sized(key, b, px) {
  const to = [64, 128, 200].find(v => v >= px); if (!to) return b; const k = key + to; let c = copies.get(k); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = to; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, to, to); copies.set(k, c); return c;
}
function pic(g, name, x, y, size, dark, redraw, turn = 0, alpha = 1) {
  const key = name + dark; let b; if (asked.has(key)) b = stickerBitmap(name, null, !dark); else { asked.add(key); left++; b = stickerBitmap(name, () => { if (--left) return; const l = [...waiting]; waiting.clear(); l.forEach(f => f()); }, !dark); if (b) left--; }
  if (!b) { if (redraw) waiting.add(redraw); return; } g.save(); g.globalAlpha *= alpha; g.translate(x + size / 2, y + size / 2); g.rotate(turn); const t = g.getTransform(); g.drawImage(sized(key, b, Math.hypot(t.a, t.b) * size), -size / 2, -size / 2, size, size); g.restore();
}
function hang(g, kind, x, y, i, dark) { // one thing on the garland
  const c = a => g.fillStyle = a[i % a.length], dot = (u, v, r) => { g.beginPath(); g.arc(u, v, r, 0, 7); g.fill(); }, path = (...p) => { g.beginPath(); g.moveTo(...p[0]); for (const q of p.slice(1)) q.length > 2 ? g.bezierCurveTo(...q) : g.lineTo(...q); g.closePath(); g.fill(); };
  g.save(); g.translate(x, y); g.rotate(Math.sin(i * 2.3) * .14);
  if (kind === 'snow') { g.strokeStyle = ['#8fbfe0', '#b3a5dc', '#9ccfd8'][i % 3]; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, p = (r, o = 0) => [Math.cos(a + o) * r, 12 + Math.sin(a + o) * r]; g.moveTo(0, 12); g.lineTo(...p(11)); g.moveTo(...p(6)); g.lineTo(...p(10, .42)); g.moveTo(...p(6)); g.lineTo(...p(10, -.42)); } g.stroke(); }
  else if (kind === 'hearts') { c(['#e2607a', '#f0a3b5', '#c2578a', '#f7c8c2']); path([0, 24], [-20, 10, -11, -4, 0, 6], [11, -4, 20, 10, 0, 24]); }
  else if (kind === 'clovers') { c(['#5a9d78', '#8cc08a', '#3d7a59']); for (const a of [0, 1, 2, 3]) dot(Math.cos(a * 1.571 + .785) * 6, 11 + Math.sin(a * 1.571 + .785) * 6, 6); g.fillRect(-1.2, 12, 2.4, 13); }
  else if (kind === 'eggs') { c(['#f3a6c4', '#a9d6bf', '#f2dc8c', '#a9b8ea']); g.beginPath(); g.ellipse(0, 13, 9, 12, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.beginPath(); for (let u = -7; u <= 7; u += 3.5) g.lineTo(u, 13 + (Math.round(u / 3.5) & 1 ? 3 : -1)); g.stroke(); }
  else if (kind === 'flowers' || kind === 'suns') { const sun = kind === 'suns'; c(sun ? ['#f2b63c', '#f7cf7a', '#ec8a5b'] : ['#ee9fb6', '#b9a5dc', '#f2b077', '#fff3d6']); for (let k = 0; k < (sun ? 8 : 5); k++) { const a = k * 6.283 / (sun ? 8 : 5); dot(Math.cos(a) * (sun ? 9 : 7), 12 + Math.sin(a) * (sun ? 9 : 7), sun ? 3 : 5.5); } g.fillStyle = '#f2b63c'; dot(0, 12, sun ? 7 : 4); }
  else if (kind === 'apples') { c(['#d9543f', '#8cb56a', '#e9a13c']); dot(-4, 13, 8); dot(4, 13, 8); g.strokeStyle = '#7a4d28'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 8); g.lineTo(2, 1); g.stroke(); }
  else if (kind === 'leaves') { c(['#d9763c', '#b5532f', '#e3ab3d', '#9a7b3c']); path([0, 27], [-15, 16, -9, 5, 0, 0], [9, 5, 15, 16, 0, 27]); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 4); g.lineTo(0, 23); g.stroke(); }
  else if (kind === 'lights') { g.fillStyle = dark ? '#aab1c8' : '#4f6a5c'; g.fillRect(-3.5, 0, 7, 6); c(['#d9473f', '#f2b63c', '#4d9a68', '#4a8fc0', '#c2578a']); path([-5, 6], [-11, 17, -3, 23, 0, 27], [3, 23, 11, 17, 5, 6]); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(-2.5, 13, 1.6, 4, .2, 0, 7); g.fill(); }
  else { c(kind === 'spooky' ? ['#e8833a', dark ? '#8d79c7' : '#4a4058', '#8d79c7'] : kind === 'july' ? ['#c9473f', dark ? '#fdf9f2' : '#e4ded2', '#3a5f96'] : ['#ec8a5b', '#4fb3ac', '#f2c84b', '#e2607a']); path([-13, 0], [13, 0], [0, 25]); }
  g.restore();
}
// Along the top of the page, above the heading.
export function garland(g, m, W, dark) {
  const kind = THEMES[m][1], n = Math.round(W / 250), w = W / n, sag = 17, at = t => 4 * sag * t * (1 - t); g.save(); g.strokeStyle = dark ? '#aab1c8' : '#8a8f8a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 3);
  for (let i = 0; i < n; i++) g.quadraticCurveTo((i + .5) * w, 3 + sag * 2, (i + 1) * w, 3); g.stroke(); let k = 0; for (let i = 0; i < n; i++) for (const t of [.1, .3, .5, .7, .9]) hang(g, kind, (i + t) * w, 3 + at(t), k++, dark); g.restore();
}
// Pictures between the heading and the words on the right, as many as fit.
export function banner(g, m, x0, x1, dark, redraw, whole = false) {
  const names = whole ? ['snowman', 'hearts', 'easteregg', 'sun', 'fireworks', 'pumpkin', 'turkey', 'xmastree'] : THEMES[m][0], S = 82, room = x1 - x0, n = Math.min(names.length, Math.floor(room / (S + 8))); if (n < 1) return;
  const gap = Math.min(S + 46, room / n), s = x0 + (room - gap * n) / 2 + (gap - S) / 2; for (let i = 0; i < n; i++) pic(g, names[i], s + i * gap, 49 + (i % 2 ? 4 : 0), S, dark, redraw, [-.07, .06, -.04, .08, -.06][i % 5]);
}
// In the top corner of a day, next to its number.
export function dayPic(g, x, y, w, h, yr, m, d, dark, redraw) { const l = holidaysOn(yr, m, d).slice(0, 2), s = Math.min(w * .5, h * .42, 66) * (l.length > 1 ? .7 : 1); l.forEach((e, i) => pic(g, e.pic, x + w - (s + 2) * (i + 1), y + 4, s, dark, redraw)); }
// Days that belong to another month are not written on, so they get a soft picture.
export function spare(g, x, y, w, h, m, i, dark, redraw) { const l = THEMES[m][0], s = Math.min(w, h) * .66; pic(g, l[i % l.length], x + (w - s) / 2, y + (h - s) / 2, s, dark, redraw, 0, .32); }
export const small = (g, m, x, y, s, dark, redraw) => pic(g, THEMES[m][0][0], x, y, s, dark, redraw);
