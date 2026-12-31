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
