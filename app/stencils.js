// Stencils: a shape or letter that keeps pen and paint inside it. Each stroke remembers the stencil it was made through.
// Saved by name on pages: never rename, remove or reshape a released one.
import { heartPath } from './scrap.js';
const TAU = Math.PI * 2, poly = (n, r, a = -Math.PI / 2) => 'M' + [...Array(n)].map((_, i) => { const q = a + i / n * TAU, R = typeof r === 'function' ? r(i) : r; return (50 + Math.cos(q) * R).toFixed(1) + ' ' + (50 + Math.sin(q) * R).toFixed(1); }).join('L') + 'Z';
const disc = (x, y, r) => `M${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}Z`, ring = (n, d, r) => [...Array(n)].map((_, i) => disc(+(50 + Math.cos(i / n * TAU - 1.57) * d).toFixed(1), +(50 + Math.sin(i / n * TAU - 1.57) * d).toFixed(1), r)).join('');
const SHAPES = {
  heart: ['Heart', null], star: ['Star', poly(10, i => i % 2 ? 20 : 49)], circle: ['Circle', disc(50, 50, 48)], moon: ['Moon', 'M60 4A47 47 0 1 0 96 66 38 38 0 0 1 60 4Z'], cloud: ['Cloud', disc(26, 60, 21) + disc(48, 42, 26) + disc(74, 56, 22) + 'M26 62H76V80H26Z'],
  flower: ['Flower', ring(5, 27, 20) + disc(50, 50, 16)], daisy: ['Daisy', ring(9, 34, 12.5) + disc(50, 50, 26)], leaf: ['Leaf', 'M50 2C92 30 84 74 53 84V98H47V84C16 74 8 30 50 2Z'], tree: ['Tree', 'M50 2L76 34H63L86 62H68L95 86H57V98H43V86H5L32 62H14L37 34H24Z'], butterfly: ['Butterfly', 'M50 34C60 4 98 2 96 30 95 46 84 52 74 53 92 56 90 86 72 88 60 88 54 72 50 62 46 72 40 88 28 88 10 86 8 56 26 53 16 52 5 46 4 30 2 2 40 4 50 34Z'],
  sun: ['Sun', poly(32, i => i % 2 ? 33 : 49)], snowflake: ['Snowflake', [0, 60, 120].map(a => { const r = (x, y) => { const q = a * Math.PI / 180, dx = x - 50, dy = y - 50; return (50 + dx * Math.cos(q) - dy * Math.sin(q)).toFixed(1) + ' ' + (50 + dx * Math.sin(q) + dy * Math.cos(q)).toFixed(1); }; const p = l => 'M' + l.map(v => r(...v)).join('L') + 'Z'; return p([[46, 2], [54, 2], [54, 98], [46, 98]]) + p([[50, 26], [34, 12], [39, 7], [50, 17], [61, 7], [66, 12]]) + p([[50, 74], [66, 88], [61, 93], [50, 83], [39, 93], [34, 88]]); }).join('')],
  drop: ['Drop', 'M50 2C70 32 84 48 84 66A34 32 0 0 1 16 66C16 48 30 32 50 2Z'], diamond: ['Diamond', 'M50 2L92 50 50 98 8 50Z'], house: ['House', 'M50 4L97 48H84V96H16V48H3Z'], cat: ['Cat', 'M12 6L36 24H64L88 6V56C88 82 70 96 50 96S12 82 12 56Z'], bunny: ['Bunny', 'M34 2C46 4 47 26 46 38H54C53 26 54 4 66 2 80 4 76 30 68 42 84 50 88 62 84 76 78 92 64 98 50 98S22 92 16 76C12 62 16 50 32 42 24 30 20 4 34 2Z'], fish: ['Fish', 'M4 50C20 18 54 18 72 42L96 22V78L72 58C54 82 20 82 4 50Z'],
  arrow: ['Arrow', 'M4 38H56V14L97 50 56 86V62H4Z'], crown: ['Crown', 'M8 88L3 24 29 48 50 10 71 48 97 24 92 88Z'], speech: ['Speech bubble', 'M50 8C78 8 97 24 97 44S78 80 50 80Q44 80 38 79L18 96 23 73C10 67 3 56 3 44 3 24 22 8 50 8Z'], tag: ['Tag', 'M26 14H97V86H26L3 60V40Z'], bolt: ['Bolt', 'M62 2L16 56H44L36 98 84 40H54Z'], wave: ['Wave', 'M2 40C14 20 26 20 38 36S62 52 74 36 90 24 98 30V74C86 62 78 66 68 76S42 92 30 76 12 66 2 80Z']
};
export const STENCILS = Object.entries(SHAPES).map(([k, v]) => [k, v[0]]), LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&!?'];
export const stencilName = n => SHAPES[n]?.[0] || 'Letter ' + n.slice(2);
export function stencilPath(cl) { // null for letters, which need masking instead
  const s = SHAPES[cl.n]; if (!s) return null; const p = new Path2D(), m = new DOMMatrix().translateSelf(cl.x, cl.y).rotateSelf((cl.rot || 0) * 180 / Math.PI);
  if (s[1]) p.addPath(new Path2D(s[1]), m.scaleSelf(cl.w / 100, cl.h / 100).translateSelf(-50, -50)); else { const h = new Path2D(); heartPath(h, cl.w * .98, cl.h * .95); p.addPath(h, m); } return p;
}
export function fillLetter(g, cl) { // the letter, stretched to fill the stencil's box
  g.save(); g.translate(cl.x, cl.y); g.rotate(cl.rot || 0); g.font = '900 100px Nunito'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; const t = cl.n.slice(2), m = g.measureText(t), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || 60, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 70, k = Math.min(cl.w / w, cl.h / h); g.scale(k, k); g.fillText(t, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2); g.restore();
}
let tmp = null;
// Draw something through a stencil. mul is the blend mode the finished paint should use.
export function through(g, cl, mul, draw) {
  const p = stencilPath(cl); if (p) { g.save(); g.clip(p); draw(g); g.restore(); return; }
  const m = g.getTransform(), s = Math.hypot(m.a, m.b), r = Math.hypot(cl.w, cl.h) / 2 + 2, k = Math.min(s, 1600 / r / 2), n = Math.max(1, Math.ceil(r * 2 * k)); tmp ||= document.createElement('canvas'); tmp.width = tmp.height = n;
  const q = tmp.getContext('2d'); q.setTransform(k, 0, 0, k, (r - cl.x) * k, (r - cl.y) * k); q.save(); draw(q); q.restore(); q.globalCompositeOperation = 'destination-in'; fillLetter(q, cl); g.save(); if (mul) g.globalCompositeOperation = 'multiply'; g.drawImage(tmp, cl.x - r, cl.y - r, n / k, n / k); g.restore();
}
let sheet = null;
export function drawStencil(g, cl) { // the plastic sheet she paints through
  const m = g.getTransform(), k = Math.hypot(m.a, m.b), pad = Math.max(26, cl.w * .14), w = cl.w + pad * 2, h = cl.h + pad * 2; sheet ||= document.createElement('canvas'); sheet.width = Math.min(2400, Math.ceil(w * k)); sheet.height = Math.min(2400, Math.ceil(h * k));
  const q = sheet.getContext('2d'), kx = sheet.width / w, at = { ...cl, x: w / 2, y: h / 2, rot: 0 }; q.setTransform(kx, 0, 0, sheet.height / h, 0, 0); q.fillStyle = 'rgba(240,196,90,.42)'; q.beginPath(); q.roundRect(1, 1, w - 2, h - 2, 14); q.fill(); q.strokeStyle = 'rgba(150,105,20,.8)'; q.lineWidth = 1.6; q.stroke();
  const p = stencilPath(at); if (p) { q.lineWidth = 3; q.stroke(p); } q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; if (p) q.fill(p); else fillLetter(q, at); // outline first, so lines inside the shape get punched away
  g.drawImage(sheet, cl.x - w / 2, cl.y - h / 2, w, h);
}
