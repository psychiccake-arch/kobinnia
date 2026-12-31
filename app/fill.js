// The paint bucket. Works out the closed area around a tap and turns it into a shape that sits under her lines.
import { size, TEMPLATES } from './templates.js';
import { isColoring } from './coloring.js';
import * as D from './draw.js';

const PLAIN = ['blank', 'watercolor', 'canvas', 'lined', 'narrow', 'dots']; // printed lines here are for writing on, not edges
function shot(page, meta, items) { const [W, H] = size(page.meta), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); D.drawPage(g, { ...page, meta, items }); return g.getImageData(0, 0, W, H).data; }
const like = (px, at, tol) => { const r = px[at * 4], g = px[at * 4 + 1], b = px[at * 4 + 2], n = px.length / 4, out = new Uint8Array(n); for (let i = 0, k = 0; i < n; i++, k += 4) if (Math.abs(px[k] - r) <= tol && Math.abs(px[k + 1] - g) <= tol && Math.abs(px[k + 2] - b) <= tol) out[i] = 1; return out; };
function spread(m, W, H, r) { // every pixel within r (a square) of a marked one
  const n = m.length, a = new Uint8Array(n), b = new Uint8Array(n);
  for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { const i = y * W + x; if (m[i]) last = x; if (x - last <= r) a[i] = 1; } last = 1e9; for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (m[i]) last = x; if (last - x <= r) a[i] = 1; } }
  for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { const i = y * W + x; if (a[i]) last = y; if (y - last <= r) b[i] = 1; } last = 1e9; for (let y = H - 1; y >= 0; y--) { const i = y * W + x; if (a[i]) last = y; if (last - y <= r) b[i] = 1; } } return b;
}
function flood(free, W, H, seed) {
  const out = new Uint8Array(free.length); if (!free[seed]) return { out, n: 0, edge: false }; const q = [seed]; out[seed] = 1; let n = 0, edge = false;
  while (q.length) { const i = q.pop(), x = i % W, y = (i - x) / W; n++; if (x < 2 || y < 2 || x > W - 3 || y > H - 3) edge = true; if (x && free[i - 1] && !out[i - 1]) { out[i - 1] = 1; q.push(i - 1); } if (x < W - 1 && free[i + 1] && !out[i + 1]) { out[i + 1] = 1; q.push(i + 1); } if (y && free[i - W] && !out[i - W]) { out[i - W] = 1; q.push(i - W); } if (y < H - 1 && free[i + W] && !out[i + W]) { out[i + W] = 1; q.push(i + W); } } return { out, n, edge };
}
const grow = (m, W, H, steps, may) => { for (let s = 0; s < steps; s++) { const w = spread(m, W, H, 1); for (let i = 0; i < m.length; i++) if (w[i] && !m[i] && may(i, s)) m[i] = 2; for (let i = 0; i < m.length; i++) if (m[i]) m[i] = 1; } };
function closeSpecks(m, W, H, max) { // tiny gaps inside the area
  const seen = new Uint8Array(m.length); for (let s = 0; s < m.length; s++) { if (m[s] || seen[s]) continue; const q = [s], all = []; seen[s] = 1; while (q.length) { const i = q.pop(), x = i % W; if (all.length <= max) all.push(i); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < m.length && !m[j] && !seen[j]) { seen[j] = 1; q.push(j); } } if (all.length <= max) for (const i of all) m[i] = 1; }
}
function outline(m, W, H) { // the edges of the area as closed loops
  const next = new Map(), add = (a, b) => { const l = next.get(a); l ? l.push(b) : next.set(a, [b]); }, V = W + 1, at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!m[y * W + x]) continue; const a = y * V + x; if (!at(x, y - 1)) add(a, a + 1); if (!at(x + 1, y)) add(a + 1, a + 1 + V); if (!at(x, y + 1)) add(a + V + 1, a + V); if (!at(x - 1, y)) add(a + V, a); }
  const loops = []; for (const [s] of next) { while (next.get(s)?.length) { const p = []; let v = s; do { p.push([v % V, v / V | 0]); const l = next.get(v); v = l.pop(); } while (v !== s && next.get(v)?.length); if (p.length > 7) loops.push(p); } } return loops;
}
function simpler(p, tol) { // fewer points, same shape
  const keep = new Uint8Array(p.length), half = p.length >> 1, go = [[0, half], [half, p.length]]; keep[0] = keep[half] = 1; const P = i => p[i % p.length];
  while (go.length) { const [a, b] = go.pop(); if (b - a < 2) continue; const [x, y] = P(a), dx = P(b)[0] - x, dy = P(b)[1] - y, L = Math.hypot(dx, dy); let far = 0, k = 0; for (let i = a + 1; i < b; i++) { const q = P(i), d = L ? Math.abs((q[0] - x) * dy - (q[1] - y) * dx) / L : Math.hypot(q[0] - x, q[1] - y); if (d > far) { far = d; k = i; } } if (far > tol) { keep[k] = 1; go.push([a, k], [k, b]); } } return p.filter((_, i) => keep[i]);
}
// Returns { item } for a new fill, { change } for something to recolor, plus whole: it covered the whole page.
export function fillAt(page, x, y) {
  const [W, H] = size(page.meta), X = Math.floor(x), Y = Math.floor(y); if (X < 0 || Y < 0 || X >= W || Y >= H) return null; let seed = Y * W + X; const list = D.sorted(page), top = [...list].reverse().find(i => i.t !== 'm' && D.hit(i, x, y, 0));
  if (top?.t === 's' && ['pen', 'fine', 'hi', 'shape'].includes(top.k)) return { change: top };
  const tpl = page.meta.tpl, bare = { ...page.meta, tpl: 'blank' }, art = isColoring(tpl); let got = null, free, print = null;
  if (!art) { const px = shot(page, bare, page.items); free = like(px, seed, 28); const wall = free.map(v => v ? 0 : 1); for (const g of [0, 4, 8]) { const f = g ? spread(wall, W, H, g).map(v => v ? 0 : 1) : free, r = flood(f, W, H, seed); if (r.n && !r.edge) { got = r; got.gap = g; break; } } }
  if (!got) { const plain = PLAIN.includes(tpl) || !TEMPLATES[tpl] && tpl !== 'cover', full = shot(page, plain ? bare : page.meta, page.items), only = plain ? null : shot(page, page.meta, {}); 
    if (only) { const b = shot(page, bare, {}), line = i => Math.abs(only[i * 4] - b[i * 4]) + Math.abs(only[i * 4 + 1] - b[i * 4 + 1]) + Math.abs(only[i * 4 + 2] - b[i * 4 + 2]) > (art ? 12 : 90); if (line(seed) && tpl !== 'cover') { let best = 99, to = seed; for (let v = -9; v < 10; v++) for (let u = -9; u < 10; u++) { const e = Math.hypot(u, v), i = seed + v * W + u; if (e < best && X + u >= 0 && X + u < W && Y + v >= 0 && Y + v < H && !line(i)) { best = e; to = i; } } seed = to; } } // tapped right on a printed line
    free = like(full, seed, plain ? 28 : 14); if (only) { print = new Uint8Array(W * H); for (let i = 0, k = 0; k < full.length; i++, k += 4) print[i] = Math.abs(full[k] - only[k]) + Math.abs(full[k + 1] - only[k + 1]) + Math.abs(full[k + 2] - only[k + 2]) < 20 ? 1 : 0; } got = flood(free, W, H, seed); got.gap = 0; }
  if (got.n < 12) return null; const m = got.out; if (got.gap) grow(m, W, H, got.gap, i => free[i]); grow(m, W, H, 2, (i, s) => !free[i] && (!print?.[i] || s === 0)); closeSpecks(m, W, H, 150);
  let area = 0, a = W, b = H, c = 0, d = 0; for (let i = 0; i < m.length; i++) if (m[i]) { area++; const u = i % W, v = i / W | 0; if (u < a) a = u; if (u > c) c = u; if (v < b) b = v; if (v > d) d = v; }
  if (top?.t === 'f' && area > .85 * top.n * (top.w / top.bw) ** 2) return { change: top };
  const cx = (a + c + 1) / 2, cy = (b + d + 1) / 2, p = outline(m, W, H).map(l => simpler(l, .8).flatMap(([u, v]) => [Math.round((u - cx) * 10) / 10, Math.round((v - cy) * 10) / 10])).filter(l => l.length > 5), item = { t: 'f', x: cx, y: cy, w: c - a + 1, h: d - b + 1, rot: 0, bw: c - a + 1, n: area, p };
  // Goes just above whatever already covers the area, and under the lines around it.
  const pts = []; for (let t = 0, i = 7; t < 6000 && pts.length < 70; t++) { i = (i + 104729) % m.length; const u = i % W, v = i / W | 0; if (m[i] && u > 4 && v > 4 && u < W - 5 && v < H - 5 && m[i - 4] && m[i + 4] && m[i - 4 * W] && m[i + 4 * W]) pts.push([u + .5, v + .5]); } if (!pts.length) pts.push([x, y]);
  const floor = list.findLastIndex(i => { const q = D.bounds(i); if (q[0] > c || q[2] < a || q[1] > d || q[3] < b) return false; return i.t === 'm' || pts.filter(([u, v]) => D.hit(i, u, v, 0)).length > pts.length * .25; });
  return { item, floor: floor < 0 ? null : list[floor], list, whole: got.edge && area > W * H * .6 };
}
