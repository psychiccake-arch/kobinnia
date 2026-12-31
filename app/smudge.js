// Smudging. A smudge is stored as its path, like a pen stroke, and re-applied to whatever lies under it.
// Everything on the page is described per pixel as "how much paper is blocked" (U) and "how much color is added" (E).
// Those two get smeared and the paper is put back underneath, so printed lines never smudge.
import { drawTemplate, size } from './templates.js';
import { drawItem, bounds } from './draw.js';
import { isPaint, reach } from './paint.js';

const ids = new WeakMap(), boxes = new WeakMap(); let nid = 0;
const oid = o => { let n = ids.get(o); if (!n) ids.set(o, n = ++nid); return n; };
const boxOf = it => { let b = boxes.get(it); if (!b) { b = bounds(it); const p = isPaint(it) ? reach(it) : ['p', 'i', 'k'].includes(it.t) ? 14 : 3; b = [b[0] - p, b[1] - p, b[2] + p, b[3] + p]; boxes.set(it, b); } return b; };
const meets = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const isDark = meta => meta.paper === 'Night';

// Neighboring smudges are worked out together, eight at a time.
export function plan(list) { const ops = []; for (const it of list) { if (it.t !== 'm') { ops.push({ it }); continue; } const l = ops.at(-1); l?.g && l.g.length < 8 ? l.g.push(it) : ops.push({ g: [it] }); } return ops; }
function groupBox(op, meta) { if (op.box) return op.box; const [W, H] = size(meta), b = op.g.map(boxOf); return op.box = [Math.max(0, Math.floor(Math.min(...b.map(v => v[0])))), Math.max(0, Math.floor(Math.min(...b.map(v => v[1])))), Math.min(W, Math.ceil(Math.max(...b.map(v => v[2])))), Math.min(H, Math.ceil(Math.max(...b.map(v => v[3]))))]; }

export function drawOps(g, meta, ops, n, mode, clip, k, redraw, only) {
  if (mode === 'page') drawTemplate(g, meta, redraw); else if (mode !== 'clear') { g.fillStyle = mode; g.fillRect(0, 0, ...size(meta)); }
  const dark = isDark(meta);
  for (let i = 0; i < n; i++) {
    const op = ops[i]; if (op.it) { if (meets(boxOf(op.it), clip) && (!only || only(op.it))) drawItem(g, op.it, dark, redraw); continue; }
    if (only) continue; const b = groupBox(op, meta); if (b[2] <= b[0] || b[3] <= b[1] || !meets(b, clip)) continue;
    const p = patch(meta, ops, i, k, mode === 'clear', redraw), at = [b[0], b[1], p.w / k, p.h / k];
    if (mode === 'clear') { g.save(); g.globalCompositeOperation = 'destination-out'; g.drawImage(p.hole, ...at); g.globalCompositeOperation = 'lighter'; g.drawImage(p.clear, ...at); g.restore(); } else g.drawImage(p[mode], ...at);
  }
}
const cache = new Map(), LIMIT = 6e6; let used = 0;
export function forgetSmudges() { for (const e of cache.values()) drop(e); cache.clear(); used = 0; }
const drop = e => { used -= e.w * e.h; for (const m of ['page', 'black', 'white', 'clear', 'hole']) if (e[m]) e[m].width = e[m].height = 0; };
function keyOf(meta, ops, i, k, clear) {
  const op = ops[i], b = groupBox(op, meta); let s = (clear ? 'c' : 'p') + k + '|' + op.g.map(oid).join() + '|';
  for (let j = 0; j < i; j++) { const o = ops[j]; if (o.it) { if (meets(boxOf(o.it), b)) s += oid(o.it) + ','; } else if (meets(groupBox(o, meta), b)) s += '(' + (o.key ||= keyOf(meta, ops, j, k, false)) + ')'; }
  return s + JSON.stringify([meta.tpl, meta.paper, meta.accent, meta.opt, meta.land]);
}
function patch(meta, ops, i, k, clear, redraw) {
  const key = keyOf(meta, ops, i, k, clear), hit = cache.get(key); if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const s = new Smear(meta, ops, i, groupBox(ops[i], meta), k, () => { forgetSmudges(); redraw?.(); }); for (const it of ops[i].g) s.run(it, {});
  const e = { w: s.w, h: s.h }; for (const m of clear ? ['clear', 'hole'] : ['page', 'black', 'white']) { e[m] = document.createElement('canvas'); e[m].width = s.w; e[m].height = s.h; e[m].getContext('2d').putImageData(s.image(0, 0, s.w, s.h, m), 0, 0); }
  cache.set(key, e); used += e.w * e.h; for (const [q, old] of cache) { if (used <= LIMIT || cache.size < 3) break; if (old !== e) { drop(old); cache.delete(q); } } return e;
}
// How sharp to keep finished smudges. The live smudge must use the same answer, or it can't reuse the ones already worked out.
function sharpness(ops, meta, want) {
  let k = [.35, .75, 1.5].find(v => v >= want * .9) || 1.5, area = 0;
  for (const op of ops) if (op.g) { const b = groupBox(op, meta); area += Math.max(0, (b[2] - b[0]) * (b[3] - b[1])); } while (k > .4 && area * k * k > LIMIT * .8) k = k > .75 ? .75 : .35; // very smudgy pages drop to a softer copy
  return k;
}
export function drawSmudged(g, meta, list, mode, redraw) {
  const m = g.getTransform(), ops = plan(list), [W, H] = size(meta), k = sharpness(ops, meta, Math.hypot(m.a, m.b));
  drawOps(g, meta, ops, ops.length, mode, [0, 0, W, H], k, redraw);
}

const masks = new Map();
function mask(R) { let m = masks.get(R); if (m) return m; const n = 2 * R + 1; m = new Float32Array(n * n); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const t = Math.max(0, Math.min(1, (1 - Math.hypot(x, y) / (R + .5)) * 1.7)); m[(y + R) * n + x + R] = t * t * (3 - 2 * t); } if (masks.size > 30) masks.clear(); masks.set(R, m); return m; }

export class Smear {
  // ops[0..n) is what lies underneath, box the area in page units, k pixels per unit, tile the lazy-loading step.
  constructor(meta, ops, n, box, k, redraw, tile = 1e6) {
    Object.assign(this, { meta, ops, n, box, k, redraw, tile, w: Math.max(1, Math.ceil((box[2] - box[0]) * k)), h: Math.max(1, Math.ceil((box[3] - box[1]) * k)), got: new Set(), solid: new Set(), dirty: null }); const px = this.w * this.h;
    this.E = new Uint16Array(px * 3); this.U = new Uint16Array(px * 3); this.P = new Uint8ClampedArray(px * 3); this.T = new Uint8Array(px);
  }
  grab(x, y, w, h, mode, only) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), { k, box } = this; g.setTransform(k, 0, 0, k, -box[0] * k - x, -box[1] * k - y); const a = box[0] + x / k, b = box[1] + y / k; drawOps(g, this.meta, this.ops, only && mode === 'page' ? 0 : this.n, mode, [a, b, a + w / k, b + h / k], this.pk || k, this.redraw, only); return g.getImageData(0, 0, w, h).data; }
  need(x0, y0, x1, y1, solid) { const t = this.tile, set = solid ? this.solid : this.got; for (let j = Math.floor(Math.max(0, y0) / t); j * t < Math.min(this.h, y1); j++) for (let i = Math.floor(Math.max(0, x0) / t); i * t < Math.min(this.w, x1); i++) { const q = i + ',' + j; if (!set.has(q)) { set.add(q); this.load(i * t, j * t, solid); } } }
  load(x, y, solid) {
    const w = Math.min(this.tile, this.w - x), h = Math.min(this.tile, this.h - y), only = solid ? it => it.t !== 's' : null, black = this.grab(x, y, w, h, 'black', only), white = this.grab(x, y, w, h, 'white', only), page = solid ? null : this.grab(x, y, w, h, 'page', () => false);
    if (solid && !this.SE) { this.SE = new Uint16Array(this.E.length); this.SU = new Uint16Array(this.U.length); } const E = solid ? this.SE : this.E, U = solid ? this.SU : this.U;
    for (let j = 0; j < h; j++) for (let i = 0, a = j * w * 4, b = ((y + j) * this.w + x) * 3; i < w; i++, a += 4, b += 3) for (let c = 0; c < 3; c++) { E[b + c] = black[a + c] << 8; U[b + c] = Math.max(0, 255 - white[a + c] + black[a + c]) << 8; if (page) this.P[b + c] = page[a + c]; }
  }
  // Apply a smudge (or, for er, an eraser rub over smudged paint). st remembers where it got to, so a live stroke can go on.
  run(it, st) {
    const { k, box } = this, p = it.pts, r = Math.max(1.5, it.w / 2 * k), R = Math.ceil(r), gap = Math.max(1, r * (it.er ? .3 : .05)), part = gap / (r * .12), rate = (.75 + .22 * (it.a ?? .7)) ** part, lay = 1 - .62 ** part; // small steps, each laying down a little, so thin lines smear smoothly
    const at = (x, y) => it.er ? this.wipe(Math.round(x), Math.round(y), r, R) : this.stamp(Math.round(x), Math.round(y), R, rate, lay, st), X = i => (p[i] - box[0]) * k, Y = i => (p[i + 1] - box[1]) * k;
    if (!st.i) { st.i = 3; st.left = gap; at(X(0), Y(0)); }
    for (; st.i < p.length; st.i += 3) { const x = X(st.i - 3), y = Y(st.i - 3), dx = X(st.i) - x, dy = Y(st.i) - y, d = Math.hypot(dx, dy); let t = st.left; for (; t <= d; t += gap) at(x + dx * t / d, y + dy * t / d); st.left = t - d; }
  }
  mark(x0, y0, x1, y1) { const d = this.dirty, a = [Math.max(0, x0), Math.max(0, y0), Math.min(this.w, x1), Math.min(this.h, y1)]; if (a[2] <= a[0] || a[3] <= a[1]) return; this.dirty = d ? [Math.min(d[0], a[0]), Math.min(d[1], a[1]), Math.max(d[2], a[2]), Math.max(d[3], a[3])] : a; }
  stamp(cx, cy, R, rate, lay, st) {
    this.need(cx - R, cy - R, cx + R + 1, cy + R + 1); const { w, h, E, U, T } = this, n = 2 * R + 1, M = mask(R), first = !st.B, B = st.B ||= new Float32Array(n * n * 6), keep = 1 - rate;
    for (let j = Math.max(-R, -cy); j <= R && cy + j < h; j++) for (let i = Math.max(-R, -cx); i <= R && cx + i < w; i++) {
      const q = (j + R) * n + i + R, m = M[q] * lay; if (!m) continue; const px = (cy + j) * w + cx + i, a = px * 3, b = q * 6;
      if (first) { for (let c = 0; c < 3; c++) { B[b + c] = E[a + c]; B[b + 3 + c] = U[a + c]; } continue; }
      let big = 0; for (let c = 0; c < 3; c++) { let d = E[a + c], v = B[b + c] = B[b + c] * rate + d * keep, ch = (v - d) * m; E[a + c] = d + ch; big = Math.max(big, Math.abs(ch)); d = U[a + c]; v = B[b + 3 + c] = B[b + 3 + c] * rate + d * keep; ch = (v - d) * m; U[a + c] = d + ch; big = Math.max(big, Math.abs(ch)); }
      if (big > 24) T[px] = 1;
    }
    this.mark(cx - R, cy - R, cx + R + 1, cy + R + 1);
  }
  wipe(cx, cy, r, R) {
    this.need(cx - R, cy - R, cx + R + 1, cy + R + 1); this.need(cx - R, cy - R, cx + R + 1, cy + R + 1, true); const { w, h, E, U, T, SE, SU } = this;
    for (let j = Math.max(-R, -cy); j <= R && cy + j < h; j++) for (let i = Math.max(-R, -cx); i <= R && cx + i < w; i++) { const m = Math.min(1, r - Math.hypot(i, j) + .5); if (m <= 0) continue; const px = (cy + j) * w + cx + i, a = px * 3; for (let c = 0; c < 3; c++) { E[a + c] += (SE[a + c] - E[a + c]) * m; U[a + c] += (SU[a + c] - U[a + c]) * m; } T[px] = 1; }
    this.mark(cx - R, cy - R, cx + R + 1, cy + R + 1);
  }
  image(x0, y0, w, h, mode) {
    const o = new ImageData(w, h), D = o.data, { E, U, P, T } = this;
    for (let j = 0; j < h; j++) for (let i = 0, a = j * w * 4; i < w; i++, a += 4) {
      const px = (y0 + j) * this.w + x0 + i, b = px * 3; if (!T[px]) continue; if (mode === 'hole') { D[a + 3] = 255; continue; }
      if (mode === 'clear') { const al = Math.max(U[b], U[b + 1], U[b + 2]) / 256; if (al < .5) continue; for (let c = 0; c < 3; c++) D[a + c] = (al - U[b + c] / 256 + E[b + c] / 256) / al * 255; D[a + 3] = al; continue; }
      for (let c = 0; c < 3; c++) { const back = mode === 'page' ? P[b + c] : mode === 'white' ? 255 : 0; D[a + c] = back * (1 - U[b + c] / 65280) + E[b + c] / 256; } D[a + 3] = 255;
    }
    return o;
  }
}
// The smudge under her finger right now: works on small squares of the page as they are reached.
export function liveSmudge(page, list, k) {
  const [W, H] = size(page.meta), ops = plan(list), s = new Smear(page.meta, ops, ops.length, [0, 0, W, H], k, null, 192), c = document.createElement('canvas'), st = {}; c.width = s.w; c.height = s.h; const g = c.getContext('2d');
  s.pk = sharpness(ops, page.meta, k);
  return { canvas: c, w: s.w / k, h: s.h / k, run(it) { s.run(it, st); const d = s.dirty; if (d) { g.putImageData(s.image(d[0], d[1], d[2] - d[0], d[3] - d[1], 'page'), d[0], d[1]); s.dirty = null; } } };
}
