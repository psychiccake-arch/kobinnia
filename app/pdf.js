// Turns pages into a PDF, one picture per page, without any outside service.
import { size } from './templates.js';
import * as D from './draw.js';
import { stickerBitmap } from './stickers.js';
import { isScrap } from './scrap.js';
const missing = new Set(), nap = ms => new Promise(r => setTimeout(r, ms));
// Photos and stickers load in the background: wait for them, but not forever for one that never reached this device.
async function ready(p) {
  const wait = Object.values(p.items).filter(i => !i.d && (i.t === 'i' || (i.t === 'k' && !isScrap(i.name)))), key = i => i.asset || i.name, left = () => wait.filter(i => !missing.has(key(i)) && !(i.t === 'i' ? D.picture(i.asset, () => {}) : stickerBitmap(i.name, () => {})));
  for (let n = 0; n < 60 && left().length; n++) await nap(50); left().forEach(i => missing.add(key(i)));
  if (p.meta.tpl === 'cover') { const c = document.createElement('canvas'); c.width = c.height = 1; let done = 0; D.drawPage(c.getContext('2d'), p, null, () => done = 1); for (let n = 0; n < 40 && !done; n++) await nap(20); }
}
export async function makePdf(pages, title, step, stopped) {
  const enc = new TextEncoder(), parts = [], at = [], c = document.createElement('canvas'), k = 1.6; let len = 0; const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }, obj = (n, head, body) => { at[n] = len; add(`${n} 0 obj\n${head}\n`); if (body) { add('stream\n'); add(body); add('\nendstream\n'); } add('endobj\n'); };
  add('%PDF-1.4\n'); add(new Uint8Array([37, 226, 227, 207, 211, 10])); const hex = 'FEFF' + [...title].flatMap(ch => ch.length > 1 ? [ch.charCodeAt(0), ch.charCodeAt(1)] : [ch.charCodeAt(0)]).map(v => v.toString(16).padStart(4, '0')).join('').toUpperCase();
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(3, `<< /Title <${hex}> /Producer (Kobinnia) >>`); const kids = [];
  for (let i = 0; i < pages.length; i++) {
    if (stopped()) return null; step(i); const p = pages[i], [W, H] = size(p.meta), n = 4 + i * 3; await ready(p); c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, 0, 0); D.drawPage(g, p, null, () => {});
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); if (!b) throw new Error('A page could not be turned into a picture.'); const img = new Uint8Array(await b.arrayBuffer()), w = W / 2, h = H / 2, draw = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`; kids.push(`${n} 0 R`);
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`); obj(n + 1, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>`, img); obj(n + 2, `<< /Length ${draw.length} >>`, draw); await nap(0);
  }
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${kids.join(' ')}] >>`); const x = len; add(`xref\n0 ${at.length}\n0000000000 65535 f \n`); for (let n = 1; n < at.length; n++) add(String(at[n]).padStart(10, '0') + ' 00000 n \n'); add(`trailer\n<< /Size ${at.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF\n`); c.width = c.height = 0; return new Blob(parts, { type: 'application/pdf' });
}
