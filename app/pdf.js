// Turns pages into a PDF, one picture per page, without any outside service.
import { size } from './templates.js';
import * as D from './draw.js';
import { stickerBitmap } from './stickers.js';
import { loaded } from './fun.js';
import { isScrap } from './scrap.js';
const missing = new Set(), nap = ms => new Promise(r => setTimeout(r, ms));
// Photos and stickers load in the background: wait for them, but not forever for one that never reached this device.
async function ready(p) {
  const wait = Object.values(p.items).filter(i => !i.d && (i.t === 'i' || (i.t === 'k' && !isScrap(i.name)))), key = i => i.asset || i.name + (i.ne ? ' plain' : ''), left = () => wait.filter(i => !missing.has(key(i)) && !(i.t === 'i' ? D.picture(i.asset, () => {}) : stickerBitmap(i.name, () => {}, !!i.ne)));
  for (let n = 0; n < 60 && left().length; n++) await nap(50); left().forEach(i => missing.add(key(i)));
  if (p.meta.opt?.fun) { const c = document.createElement('canvas'); c.width = c.height = 1; D.drawPage(c.getContext('2d'), p, null, () => {}); for (let n = 0; n < 100 && !loaded(); n++) await nap(30); }
  if (p.meta.tpl === 'cover') { const c = document.createElement('canvas'); c.width = c.height = 1; let done = 0; D.drawPage(c.getContext('2d'), p, null, () => done = 1); for (let n = 0; n < 40 && !done; n++) await nap(20); }
}
// Paper sizes in inches. Everything but paint, photos and stickers is redrawn at the full size, so it stays sharp.
export const SHEETS = { book: ['Journal size', 0, 0], letter: ['Letter, 8.5 × 11 in', 8.5, 11], a4: ['A4', 8.27, 11.69], tabloid: ['Tabloid, 11 × 17 in', 11, 17], p18: ['Poster, 18 × 24 in', 18, 24], p24: ['Big poster, 24 × 36 in', 24, 36], a1: ['A1 poster', 23.39, 33.11] };
export const isPoster = s => SHEETS[s][1] > 11;
const TILE = 2400; // iPads refuse very large canvases, so big pages are made in pieces
export async function makePdf(pages, title, step, stopped, sheet = 'book') {
  const enc = new TextEncoder(); let parts = []; const at = [], c = document.createElement('canvas'); let len = 0, id = 3; const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }, obj = (n, head, body) => { at[n] = len; add(`${n} 0 obj\n${head}\n`); if (body) { add('stream\n'); add(body); add('\nendstream\n'); } add('endobj\n'); }, f3 = v => +v.toFixed(3);
  add('%PDF-1.4\n'); add(new Uint8Array([37, 226, 227, 207, 211, 10])); const hex = 'FEFF' + [...title].flatMap(ch => ch.length > 1 ? [ch.charCodeAt(0), ch.charCodeAt(1)] : [ch.charCodeAt(0)]).map(v => v.toString(16).padStart(4, '0')).join('').toUpperCase();
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(3, `<< /Title <${hex}> /Producer (Kobinnia) >>`); const kids = [];
  for (let i = 0; i < pages.length; i++) {
    if (stopped()) return null; step(i, 0); const p = pages[i], [W, H] = size(p.meta); await ready(p); let [, pw, ph] = SHEETS[sheet]; if (!pw) { pw = W / 144; ph = H / 144; } else if (W > H) [pw, ph] = [ph, pw];
    const fit = Math.min(pw * 72 / W, ph * 72 / H), k = SHEETS[sheet][1] ? Math.min(5, Math.max(1.6, fit * (isPoster(sheet) ? 200 : 220) / 72)) : 1.6, X = (pw * 72 - W * fit) / 2, Y = (ph * 72 - H * fit) / 2, fw = Math.ceil(W * k), fh = Math.ceil(H * k), tiles = []; let draw = '', res = '';
    for (let y = 0; y < fh; y += TILE) for (let x = 0; x < fw; x += TILE) tiles.push([x, y, Math.min(TILE + 2, fw - x), Math.min(TILE + 2, fh - y)]); // two pixels of overlap, so no seams show
    for (const [n, [x, y, w, h]] of tiles.entries()) {
      if (stopped()) return null; step(i, n / tiles.length); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.setTransform(k, 0, 0, k, -x, -y); D.drawPage(g, p, null, () => {}); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); if (!b) throw new Error('A page could not be turned into a picture.');
      const img = new Uint8Array(await b.arrayBuffer()), o = ++id, q = fit / k; obj(o, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>`, img); res += `/P${n} ${o} 0 R `; draw += `q ${f3(w * q)} 0 0 ${f3(h * q)} ${f3(X + x * q)} ${f3(ph * 72 - Y - (y + h) * q)} cm /P${n} Do Q\n`; await nap(0);
    }
    const body = ++id, n = ++id; obj(body, `<< /Length ${draw.length} >>`, draw); obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f3(pw * 72)} ${f3(ph * 72)}] /Resources << /XObject << ${res}>> >> /Contents ${body} 0 R >>`); kids.push(`${n} 0 R`);
    parts = [new Blob(parts)]; // hand finished pages to the browser, so a long journal at poster size does not fill the iPad's memory
  }
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${kids.join(' ')}] >>`); const x = len; add(`xref\n0 ${at.length}\n0000000000 65535 f \n`); for (let n = 1; n < at.length; n++) add(String(at[n]).padStart(10, '0') + ' 00000 n \n'); add(`trailer\n<< /Size ${at.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF\n`); c.width = c.height = 0; return new Blob(parts, { type: 'application/pdf' });
}
