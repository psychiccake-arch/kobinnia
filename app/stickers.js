// Original sticker art on a 100 x 100 canvas. Newer ones are in stickers2.js and stickers3.js, and the painted ones in stickers4.js.
import { more, MORE_WORDS, GROUPS } from './stickers2.js';
import { seasons, SEASON_GROUPS } from './stickers3.js';
import { holidays, HOLIDAY_GROUP } from './stickers5.js';
import { painted, PAINTED_GROUPS } from './stickers4.js';
const D = '#33404a';
const face = (x, y, s = 1) => `<g fill="${D}"><circle cx="${x - 9 * s}" cy="${y}" r="${2.6 * s}"/><circle cx="${x + 9 * s}" cy="${y}" r="${2.6 * s}"/></g><path d="M${x - 4 * s} ${y + 4 * s}q${4 * s} ${5 * s} ${8 * s} 0" fill="none" stroke="${D}" stroke-width="${2.2 * s}" stroke-linecap="round"/>`;
const petals = (n, r, d, col, cx = 50, cy = 50) => [...Array(n)].map((_, i) => `<circle cx="${cx + d * Math.cos(i / n * 6.283 - 1.57)}" cy="${cy + d * Math.sin(i / n * 6.283 - 1.57)}" r="${r}" fill="${col}"/>`).join('');
const star = (n, a, b, col, cx = 50, cy = 50) => `<path fill="${col}" stroke="${col}" stroke-width="5" stroke-linejoin="round" d="M${[...Array(n * 2)].map((_, i) => { const r = i % 2 ? b : a, t = i / n * Math.PI - Math.PI / 2; return (cx + r * Math.cos(t)).toFixed(1) + ' ' + (cy + r * Math.sin(t)).toFixed(1); }).join('L')}Z"/>`;
const heart = (c, t = '') => `<path ${t} fill="${c}" d="M50 86C10 58 12 20 33 18c9 0 15 6 17 13 2-7 8-13 17-13 21 2 23 40-17 68Z"/>`;
const leaf = (c, t) => `<path transform="${t}" fill="${c}" d="M0 0C-14-12-12-30 0-42 12-30 14-12 0 0Z"/>`;

const ART = {
  heart: heart('#e2607a') + '<path d="M27 38q2-9 9-10" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/>',
  hearts: heart('#f0a3b5', 'transform="translate(-6 18) scale(.7)"') + heart('#d9694f', 'transform="translate(42 4) scale(.52)"'),
  star: star(5, 40, 20, '#f2b63c') + face(50, 52),
  sparkle: star(4, 40, 11, '#7a9fd6', 44, 54) + star(4, 16, 5, '#f2b63c', 80, 22),
  daisy: petals(9, 13, 25, '#ffffff') + petals(9, 11, 25, '#fdf3dc') + '<circle cx="50" cy="50" r="14" fill="#f2b63c"/>' + face(50, 49, .8),
  blossom: petals(5, 19, 21, '#ee9fb6') + '<circle cx="50" cy="50" r="10" fill="#c2578a"/>',
  tulip: '<path d="M50 92V50" stroke="#4d8f6b" stroke-width="6"/>' + leaf('#6fae88', 'translate(50 90) rotate(42)') + leaf('#4d8f6b', 'translate(50 90) rotate(-42)') + '<path fill="#d9694f" d="M28 14l12 12L50 8l10 18 12-12c8 30-4 44-22 44S20 44 28 14Z"/>',
  sprig: '<path d="M50 94Q46 50 54 10" stroke="#4d8f6b" stroke-width="4" fill="none"/>' + [[49, 82, 60], [49, 82, -60], [48, 60, 60], [48, 60, -60], [50, 38, 55], [50, 38, -55], [54, 20, 0]].map(([x, y, r]) => leaf(r > 0 ? '#6fae88' : '#4d8f6b', `translate(${x} ${y}) rotate(${r}) scale(.72)`)).join(''),
  cactus: '<path d="M50 66V22M50 52H28V36M50 44H72V28" stroke="#5a9d78" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path fill="#d58a1f" d="M30 64h40l-6 28H36Z"/><circle cx="50" cy="13" r="6" fill="#ee9fb6"/>',
  mushroom: '<path d="M38 52h24l5 34q-17 8-34 0Z" fill="#f7ead2"/><path d="M10 56C10 10 90 10 90 56q-40 10-80 0Z" fill="#d9543f"/><g fill="#fff"><circle cx="34" cy="38" r="7"/><circle cx="58" cy="28" r="6"/><circle cx="72" cy="46" r="6"/></g>' + face(50, 68, .8),
  sun: star(12, 44, 32, '#f7ca63') + '<circle cx="50" cy="50" r="26" fill="#f2b63c"/>' + face(50, 49),
  moon: '<path d="M62 10A42 42 0 1 0 90 68 36 36 0 0 1 62 10Z" fill="#f3d27a"/>' + star(4, 9, 3, '#7a67b8', 76, 32),
  cloud: '<path d="M26 74a18 18 0 0 1-2-36 25 25 0 0 1 47-6 21 21 0 0 1 5 42Z" fill="#b9d6ec"/>' + face(48, 54),
  rain: '<path d="M26 58a16 16 0 0 1-2-32 24 24 0 0 1 46-5 19 19 0 0 1 5 37Z" fill="#93a9bd"/><g stroke="#4a8fc0" stroke-width="6" stroke-linecap="round"><path d="M32 70l-5 14M52 70l-5 14M72 70l-5 14"/></g>',
  rainbow: ['#d9694f', '#f2b63c', '#6fae88', '#5b9ac9', '#8d79c7'].map((c, i) => `<path d="M${12 + i * 7} 70a${38 - i * 7} ${38 - i * 7} 0 0 1 ${76 - i * 14} 0" fill="none" stroke="${c}" stroke-width="7.5"/>`).join('') + '<g fill="#fff"><circle cx="18" cy="72" r="11"/><circle cx="33" cy="74" r="10"/><circle cx="68" cy="74" r="10"/><circle cx="83" cy="72" r="11"/></g><g fill="#dcebf5"><circle cx="18" cy="73" r="9"/><circle cx="33" cy="75" r="8"/><circle cx="68" cy="75" r="8"/><circle cx="83" cy="73" r="9"/></g>',
  snow: '<g stroke="#5b9ac9" stroke-width="6" stroke-linecap="round">' + [0, 60, 120].map(a => `<path transform="rotate(${a} 50 50)" d="M50 10V90M38 20l12 11 12-11M38 80l12-11 12 11" fill="none"/>`).join('') + '</g>',
  cat: '<path d="M18 14l20 14h24l20-14v44c0 40-64 40-64 0Z" fill="#6b7480"/><path d="M24 26l10 7-10 8ZM76 26l-10 7 10 8Z" fill="#ee9fb6"/><g fill="#fff"><circle cx="36" cy="52" r="7"/><circle cx="64" cy="52" r="7"/></g><g fill="#33404a"><circle cx="36" cy="52" r="4"/><circle cx="64" cy="52" r="4"/></g><path d="M46 63h8l-4 5Z" fill="#ee9fb6"/><path d="M50 68q-5 8-11 3M50 68q5 8 11 3" stroke="#33404a" stroke-width="2.5" fill="none"/>',
  dog: '<rect x="22" y="18" width="56" height="66" rx="27" fill="#dcae74"/><path d="M26 22C6 22 8 60 18 62q12-6 12-34ZM74 22c20 0 18 38 8 40q-12-6-12-34Z" fill="#a8703a"/><ellipse cx="50" cy="66" rx="17" ry="13" fill="#fbf0dd"/><g fill="#33404a"><circle cx="39" cy="46" r="4"/><circle cx="61" cy="46" r="4"/><ellipse cx="50" cy="60" rx="6" ry="4.5"/></g><path d="M50 64v4q-5 6-9 1M50 68q5 6 9 1" stroke="#33404a" stroke-width="2.4" fill="none"/>',
  wren: '<path d="M70 50L94 20l-8 38Z" fill="#8a5a34"/><ellipse cx="50" cy="56" rx="32" ry="25" fill="#b57c4a"/><circle cx="27" cy="38" r="17" fill="#b57c4a"/><path d="M12 36L0 41l13 4Z" fill="#f2b63c"/><path d="M22 66q16 18 42 10-20 4-34-16Z" fill="#f7ead2"/><path d="M44 50q24-6 34 12-22 12-34-12Z" fill="#8a5a34"/><circle cx="24" cy="35" r="3.4" fill="#33404a"/><path d="M42 80v13M54 80v13" stroke="#d58a1f" stroke-width="4"/>',
  butterfly: '<g fill="#8d79c7"><path d="M48 48C30 4 0 14 10 40q8 16 38 10ZM52 48C70 4 100 14 90 40q-8 16-38 10Z"/></g><g fill="#ee9fb6"><path d="M48 52C16 50 14 76 28 82q16 2 20-28ZM52 52c32-2 34 24 20 30q-16 2-20-28Z"/></g><rect x="46.500" y="30" width="7" height="50" rx="3.500" fill="#33404a"/>',
  coffee: '<path d="M70 42h8a12 12 0 0 1 0 28h-9" fill="none" stroke="#3b82a0" stroke-width="7"/><path d="M18 36h54v28a22 22 0 0 1-22 22H40a22 22 0 0 1-22-22Z" fill="#3b82a0"/><path d="M34 26q-6-7 0-14M54 26q-6-7 0-14" stroke="#a9b6be" stroke-width="5" stroke-linecap="round" fill="none"/>' + face(45, 56),
  cake: '<path d="M14 58h72v28H14Z" fill="#f2c7a0"/><path d="M14 52a10 10 0 0 1 10-10h52a10 10 0 0 1 10 10v10q-9 10-18 0-9 10-18 0-9 10-18 0-9 10-18 0Z" fill="#ee9fb6"/><path d="M50 42V26" stroke="#3b82a0" stroke-width="7"/><path d="M50 8q9 11 0 16-9-5 0-16Z" fill="#f2b63c"/>',
  strawberry: '<path d="M50 94C16 74 10 30 32 28h36c22 2 16 46-18 66Z" fill="#dc4f55"/><path d="M50 34L28 20l16 1 6-13 6 13 16-1Z" fill="#4d8f6b"/><g fill="#fbe3a2"><circle cx="35" cy="46" r="2.500"/><circle cx="50" cy="52" r="2.500"/><circle cx="65" cy="46" r="2.500"/><circle cx="42" cy="66" r="2.500"/><circle cx="58" cy="66" r="2.500"/><circle cx="50" cy="80" r="2.500"/></g>',
  avocado: '<path d="M50 6c16 0 18 24 28 42 14 30-6 46-28 46S8 78 22 48C32 30 34 6 50 6Z" fill="#4d8f6b"/><path d="M50 16c10 0 12 20 20 36 10 22-4 34-20 34S20 74 30 52c8-16 10-36 20-36Z" fill="#dbe8a4"/><circle cx="50" cy="64" r="14" fill="#96613a"/>',
  book: '<path d="M50 28C38 18 20 18 8 22v56c12-4 30-4 42 6 12-10 30-10 42-6V22c-12-4-30-4-42 6Z" fill="#3b82a0"/><path d="M50 26C40 18 26 17 14 20v50c12-3 26-1 36 7 10-8 24-10 36-7V20c-12-3-26-2-36 6Z" fill="#fbf7ec"/><path d="M50 28v48M22 32q10-2 20 3M22 44q10-2 20 3M78 32q-10-2-20 3M78 44q-10-2-20 3" stroke="#a9b6be" stroke-width="3" fill="none"/>',
  gift: '<rect x="16" y="44" width="68" height="44" rx="4" fill="#7a67b8"/><rect x="10" y="30" width="80" height="18" rx="4" fill="#8d79c7"/><path d="M50 30v58" stroke="#f2b63c" stroke-width="10"/><path d="M50 30C30 32 24 10 36 10c8 0 14 12 14 20 0-8 6-20 14-20 12 0 6 22-14 20Z" fill="#f2b63c"/>',
  balloon: '<path d="M50 70q-10 12 2 26" stroke="#6d777c" stroke-width="3" fill="none"/><path d="M43 74h14l-7-10Z" fill="#c24f3c"/><ellipse cx="50" cy="38" rx="28" ry="32" fill="#d9694f"/><path d="M34 32q2-12 11-15" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6" fill="none"/>',
  camera: '<path d="M34 26l6-10h20l6 10Z" fill="#33404a"/><rect x="8" y="24" width="84" height="58" rx="12" fill="#5b6470"/><rect x="8" y="42" width="84" height="16" fill="#d58a1f"/><circle cx="50" cy="52" r="21" fill="#fff"/><circle cx="50" cy="52" r="15" fill="#33404a"/><circle cx="45" cy="47" r="4.500" fill="#9cc6e4"/>',
  plane: '<path d="M94 6L4 46l28 12Z" fill="#9cc6e4"/><path d="M94 6L32 58l4 32Z" fill="#4a8fc0"/><path d="M94 6L42 62l32 18Z" fill="#6fb0dc"/>',
  suitcase: '<path d="M36 28V14h28v14" fill="none" stroke="#7a4d28" stroke-width="7"/><rect x="10" y="26" width="80" height="58" rx="10" fill="#c98a4b"/><path d="M28 26v58M72 26v58" stroke="#7a4d28" stroke-width="7"/>',
  house: '<path d="M20 46h60v44H20Z" fill="#fbe3c0"/><path d="M50 8L8 50h84Z" fill="#d9694f"/><rect x="42" y="62" width="17" height="28" fill="#3b82a0"/><rect x="26" y="56" width="11" height="11" fill="#9cc6e4"/><rect x="64" y="56" width="11" height="11" fill="#9cc6e4"/>',
  paw: '<g fill="#a8703a"><path d="M50 48c16 0 28 18 24 30-5 12-16 6-24 6s-19 6-24-6c-4-12 8-30 24-30Z"/><ellipse cx="20" cy="46" rx="9" ry="12"/><ellipse cx="38" cy="26" rx="9" ry="13"/><ellipse cx="62" cy="26" rx="9" ry="13"/><ellipse cx="80" cy="46" rx="9" ry="12"/></g>',
  pin: '<path d="M50 94C22 58 18 48 18 38a32 32 0 0 1 64 0c0 10-4 20-32 56Z" fill="#d9543f"/><circle cx="50" cy="38" r="13" fill="#fff"/>',
  check: '<circle cx="50" cy="50" r="40" fill="#4d8f6b"/><path d="M30 52l14 14 27-30" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  alert: '<path d="M50 12L92 84H8Z" fill="#f2b63c" stroke="#f2b63c" stroke-width="8" stroke-linejoin="round"/><path d="M50 38v22M50 73v1" stroke="#33404a" stroke-width="9" stroke-linecap="round"/>',
  arrow: '<path d="M10 66C24 26 56 24 80 44" stroke="#7a67b8" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M58 52l26-4-2-26" stroke="#7a67b8" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  note: '<path d="M10 10h80v58L68 90H10Z" fill="#fbe08a"/><path d="M90 68H68v22Z" fill="#e0b94a"/>',
  notepink: '<path d="M10 10h80v58L68 90H10Z" fill="#f7c4d0"/><path d="M90 68H68v22Z" fill="#de93a7"/>',
  noteblue: '<path d="M10 10h80v58L68 90H10Z" fill="#bcdcf0"/><path d="M90 68H68v22Z" fill="#86b5d3"/>'
};
const WORDS = [['Today', '#d9694f'], ['To do', '#3b82a0'], ['Important', '#d9543f'], ['Birthday', '#c2578a'], ['Appointment', '#7a67b8'], ['Payday', '#4d8f6b'], ['Bill due', '#a8703a'], ['Date night', '#c2578a'], ['Day off', '#4a8fc0'], ['Laundry', '#5b6470'], ['Groceries', '#4d8f6b'], ['Workout', '#d58a1f'], ['Call', '#3b82a0'], ['School', '#7a67b8'], ['Travel', '#4a8fc0'], ['Family', '#d9694f'], ['Self-care', '#8d79c7'], ['Yay!', '#d58a1f'], ...MORE_WORDS];
Object.assign(ART, more({ face, petals, star, heart, leaf }), seasons({ face, petals, star, heart, leaf }), holidays({ star, heart, leaf }));
for (const n in painted) ART[n] ||= painted[n]; // a function: the art is made when it is needed. Older art always keeps its name

export const NAMES = Object.keys(ART);
export const STICKER_GROUPS = [...Object.entries(PAINTED_GROUPS), ...Object.entries({ ...GROUPS, ...SEASON_GROUPS, ...HOLIDAY_GROUP }).map(([k, v]) => [k, v.split(' ')])];
export const WORD_NAMES = WORDS.map((_, i) => 'w' + i);
export const wordOf = n => /^w\d+$/.test(n) ? WORDS[+n.slice(1)] : null;
export const ratio = n => { const w = wordOf(n); return w ? (w[0].length * 15 + 46) / 50 : 1; };

const cache = new Map();
// Returns a canvas with a white die-cut edge (or none, if plain), or null until the art has loaded. The art is the same size either way.
export function stickerBitmap(name, ready, plain = false) {
  const key = name + (plain ? ' plain' : ''), hit = cache.get(key); if (hit) { if (hit.c) return hit.c; hit.cbs.push(ready); return null; }
  const w = wordOf(name); if (!w && !ART[name]) return null;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (w) {
    c.height = 150; c.width = Math.round(150 * ratio(name));
    if (!plain) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, c.width, 150, 75); g.fill(); }
    g.fillStyle = w[1]; g.beginPath(); g.roundRect(9, 9, c.width - 18, 132, 66); g.fill();
    g.fillStyle = '#fff'; g.font = '700 70px Nunito'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(w[0], c.width / 2, 79);
    cache.set(key, { c }); return c;
  }
  const rec = { cbs: [ready] }; cache.set(key, rec);
  const img = new Image();
  img.onload = () => {
    c.width = c.height = 400;
    if (!plain) { const s = document.createElement('canvas'); s.width = s.height = 400; const q = s.getContext('2d');
    q.drawImage(img, 26, 26, 348, 348); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, 400, 400);
    for (let a = 0; a < 6.28; a += .26) g.drawImage(s, Math.cos(a) * 13, Math.sin(a) * 13); s.width = s.height = 0; }
    g.drawImage(img, 26, 26, 348, 348);
    rec.c = c; rec.cbs.forEach(f => f && f());
  };
  img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="348" height="348" viewBox="0 0 100 100">${typeof ART[name] === 'function' ? ART[name]() : ART[name]}</svg>`);
  return null;
}
