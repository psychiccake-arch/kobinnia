// Stickers she makes herself, from a drawing or cut out of a photo. Kept as pictures on her devices and in her Drive.
import * as db from './store.js';
import { uid } from './merge.js';
export const list = async () => (await db.stickers()).filter(s => !s.del).sort((a, b) => b.at - a.at);
// Trim empty space around the picture, shrink it if it is huge, and add a white cut edge if asked.
export function finish(src, edge) {
  const d = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, src.width, src.height).data; let a = 1e9, b = 1e9, c = -1, e = -1;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (d[(y * src.width + x) * 4 + 3] > 8) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); e = Math.max(e, y); }
  if (c < 0) return null; const w = c - a + 1, h = e - b + 1, k = Math.min(1, 760 / Math.max(w, h)), r = edge ? Math.max(5, Math.min(w, h) * k * .035) : 1, out = document.createElement('canvas'); out.width = Math.ceil(w * k + r * 2); out.height = Math.ceil(h * k + r * 2); const g = out.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (edge) { const m = document.createElement('canvas'); m.width = out.width; m.height = out.height; const q = m.getContext('2d'); q.drawImage(src, a, b, w, h, r, r, w * k, h * k); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, m.width, m.height); for (let t = 0; t < 6.28; t += .2) g.drawImage(m, Math.cos(t) * r * .92, Math.sin(t) * r * .92); for (let i = 0; i < 3; i++) g.drawImage(m, 0, 0); }
  g.drawImage(src, a, b, w, h, r, r, w * k, h * k); return out;
}
export async function save(c) { const s = { id: uid(), jid: 'stickers', at: Date.now(), w: c.width, h: c.height, src: c.toDataURL('image/png') }; await db.save('a_' + s.id, s); return s; }
// Only takes it off the list: pages that already use it keep it.
export const hide = async s => db.save('a_' + s.id, { ...s, del: true });

// ---------- white outline on or off ----------
// A saved sticker is one picture, with its white edge already in it or not. These work out the other version when it is needed, and never change the saved one.
const made = new Map(), sheetOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function peel(img) { // takes a cut edge back off. Returns null if there was none
  const W = img.naturalWidth, H = img.naturalHeight, r = Math.max(5, Math.min(W, H) * .035 / 1.07) * .92 + 1, p = Math.ceil(r) + 1, out = sheetOf(W + p * 2, H + p * 2), q = out.getContext('2d'); q.fillRect(0, 0, out.width, out.height); q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 4; i++) q.drawImage(img, p, p); // all that is outside the sticker
  const cut = r => { const c = sheetOf(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'destination-out'; for (let t = 0; t < 6.28; t += .1) g.drawImage(out, Math.cos(t) * r - p, Math.sin(t) * r - p); return c; }, px = c => c.getContext('2d').getImageData(0, 0, W, H).data;
  // It has an edge if the outer half of where one would be is all white.
  const a = cut(0), b = cut(r / 2), was = px(a), is = px(b); let n = 0, white = 0; for (let i = 3; i < was.length; i += 4) if (was[i] > 200 && is[i] < 60) { n++; white += Math.min(was[i - 1], was[i - 2], was[i - 3]) > 236; }
  const c = n && white / n > .95 ? cut(r) : null; for (const q of [a, b, out]) q.width = q.height = 0; return c;
}
// ne is how the outline is set on the page: 1 is none, 0 is white, nothing is the way it was saved.
function forms(id, img) {
  let m = made.get(id); if (m) { made.delete(id); made.set(id, m); return m; }
  const bare = peel(img); m = { had: !!bare, other: bare }; if (!bare) { const c = sheetOf(img.naturalWidth, img.naturalHeight); c.getContext('2d').drawImage(img, 0, 0); m.other = finish(c, true) || c; c === m.other || (c.width = c.height = 0); }
  made.set(id, m); if (made.size > 16) { const [k, v] = made.entries().next().value; v.other.width = v.other.height = 0; made.delete(k); } return m;
}
export const outlined = (id, img, ne) => ne == null ? forms(id, img).had : !ne;
export const version = (id, img, ne) => { if (ne == null) return img; const m = forms(id, img); return m.had === !ne ? img : m.other; };
