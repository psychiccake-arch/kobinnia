// Works out which shape a hand-drawn loop was meant to be, and returns a tidy version of it.
// Every candidate is laid over the drawing; the one that fits best wins, if it fits well enough.
const TAU = Math.PI * 2, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), rad = d => d * Math.PI / 180;
const turn = (p, t) => { const c = Math.cos(t), s = Math.sin(t); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
function even(p, n) { // n points spaced evenly along a path
  let len = 0; for (let i = 1; i < p.length; i++) len += dist(p[i], p[i - 1]); const step = len / (n - 1), out = [p[0]]; let left = step;
  for (let i = 1; i < p.length; i++) { const d = dist(p[i], p[i - 1]); for (; left <= d + 1e-9 && out.length < n; left += step) out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * left / d, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * left / d]); left -= d; } while (out.length < n) out.push(p.at(-1)); return out;
}
const segd = (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy); };
const toPath = (q, p) => { let m = 1e9; for (let i = 1; i < p.length; i++) m = Math.min(m, segd(q, p[i - 1], p[i])); return m; };
const close = p => [...p, p[0]];
const OVAL = close([...Array(40)].map((_, i) => [Math.cos(i / 40 * TAU), Math.sin(i / 40 * TAU)])), BOX = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], DIAMOND = [[0, -1], [1, 0], [0, 1], [-1, 0], [0, -1]];
const fitBox = p => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys); return p.map(q => [(q[0] - a) / (b - a) * 2 - 1, (q[1] - c) / (d - c) * 2 - 1]); };
const tip = (i, r = 1) => [Math.sin(i * TAU / 10) * r, -Math.cos(i * TAU / 10) * r], STAR = fitBox(close([...Array(10)].map((_, i) => tip(i, i % 2 ? .4 : 1)))), CROSSED = fitBox([0, 4, 8, 2, 6, 0].map(i => tip(i)));
const HEART = fitBox([...Array(49)].map((_, i) => { const t = i / 48 * TAU; return [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }));

// px: page units per screen pixel. Returns null, or { name, line: [[x, y], ...], sharp } in page units.
export function findShape(pts, px) {
  let p = []; for (let i = 0; i < pts.length; i += 3) p.push([pts[i], pts[i + 1]]); if (p.length < 8) return null;
  const end = p.at(-1); let k = p.length; while (k > 8 && dist(p[k - 1], end) < 14 * px) k--; p = even([...p.slice(0, k), end], 72); // drop the trembling while she held still
  let best = [1e9, 0, 71]; for (let i = 0; i < 12; i++) for (let j = 52; j < 72; j++) { const d = dist(p[i], p[j]) + (i + 71 - j) * .15 * px; if (d < best[0]) best = [d, i, j]; } // she may stop short, or run past the start
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]), W = Math.max(...xs) - Math.min(...xs), H = Math.max(...ys) - Math.min(...ys), gap = dist(p[best[1]], p[best[2]]); if (Math.max(W, H) < 58 * px || Math.min(W, H) < 22 * px || gap > .24 * Math.hypot(W, H)) return null;
  p = even(close(p.slice(best[1], best[2] + 1)), 72); const mid = [p.reduce((n, q) => n + q[0], 0) / 72, p.reduce((n, q) => n + q[1], 0) / 72], found = [];
  const box = t => { const r = p.map(q => turn([q[0] - mid[0], q[1] - mid[1]], -t)), a = Math.min(...r.map(q => q[0])), b = Math.max(...r.map(q => q[0])), c = Math.min(...r.map(q => q[1])), d = Math.max(...r.map(q => q[1])); return { t, cx: (a + b) / 2, cy: (c + d) / 2, w: (b - a) / 2, h: (d - c) / 2 }; };
  const put = (unit, b) => unit.map(q => { const r = turn([b.cx + q[0] * b.w, b.cy + q[1] * b.h], b.t); return [r[0] + mid[0], r[1] + mid[1]]; });
  const size = Math.sqrt(W * H), test = (name, line, extra = {}) => { const m = even(line, 48); let a = 0, b = 0; for (const q of p) a += toPath(q, line); for (const q of m) b += toPath(q, p); found.push({ name, line, err: Math.max(a / 72, b / 48) / size + (extra.cost || 0), ...extra }); };
  // The box is a touch too big because of wobble, so try slightly smaller ones as well.
  const slim = (b, s) => ({ ...b, w: b.w * s, h: b.h * s });
  for (let d = 0; d < 90; d += 7.5) { const b = box(rad(d > 45 ? d - 90 : d)); for (const s of [1, .95]) { test('oval', put(OVAL, slim(b, s)), { b: slim(b, s) }); test('box', put(BOX, slim(b, s)), { b: slim(b, s), sharp: 1 }); } }
  const b0 = box(0); for (const s of [1, .95]) for (const [n, u] of [['diamond', DIAMOND], ['star', STAR], ['crossed', CROSSED], ['heart', HEART]]) test(n, put(u, slim(b0, s)), { b: slim(b0, s), sharp: n !== 'heart' });
  let tri = null, area = 0; const q = p.filter((_, i) => i % 2 === 0); for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) for (let l = j + 1; l < q.length; l++) { const a = Math.abs((q[j][0] - q[i][0]) * (q[l][1] - q[i][1]) - (q[l][0] - q[i][0]) * (q[j][1] - q[i][1])); if (a > area) { area = a; tri = [q[i], q[j], q[l]]; } }
  if (tri) test('triangle', close(tri), { sharp: 1 }); found.sort((a, b) => a.err - b.err); const f = found[0]; if (f.err > .062) return null; return neat(f, put);
}
// Nearly round becomes round, nearly square becomes square, nearly level becomes level.
function neat(f, put) {
  const b = f.b && { ...f.b }; if (f.name === 'triangle') { const v = f.line.slice(0, 3).map(q => [...q]); for (let i = 0; i < 3; i++) { const a = v[i], c = v[(i + 1) % 3], dx = Math.abs(a[0] - c[0]), dy = Math.abs(a[1] - c[1]); if (dy < dx * .13) a[1] = c[1] = (a[1] + c[1]) / 2; else if (dx < dy * .08) a[0] = c[0] = (a[0] + c[0]) / 2; } const lv = [0, 1, 2].find(i => v[i][1] === v[(i + 1) % 3][1]); if (lv != null) { const a = v[lv], c = v[(lv + 1) % 3], top = v[(lv + 2) % 3], m = (a[0] + c[0]) / 2; if (Math.abs(top[0] - m) < Math.abs(a[0] - c[0]) * .12) top[0] = m; } return { ...f, line: close(v) }; }
  const same = Math.abs(b.w - b.h) < Math.max(b.w, b.h) * (f.name === 'oval' ? .14 : .11); if (same) b.w = b.h = (b.w + b.h) / 2; const at = turn([b.cx, b.cy], b.t); // turn about its own middle, so leveling does not move it
  if (f.name === 'oval' && same) b.t = 0; else if (Math.abs(b.t) < rad(9)) b.t = 0; else if (f.name === 'box' && same && Math.abs(Math.abs(b.t) - rad(45)) < rad(9)) b.t = rad(45); [b.cx, b.cy] = turn(at, -b.t);
  if (f.name === 'star' || f.name === 'crossed') { const w = Math.sin(TAU / 5), h = (1 + Math.cos(TAU / 10)) / 2; if (Math.abs(b.w / b.h - w / h) < .16) { const s = (b.w / w + b.h / h) / 2; b.w = w * s; b.h = h * s; } }
  const unit = { oval: close([...Array(72)].map((_, i) => [Math.cos(i / 72 * TAU - 1.57), Math.sin(i / 72 * TAU - 1.57)])), box: BOX, diamond: DIAMOND, star: STAR, crossed: CROSSED, heart: HEART }[f.name]; return { ...f, name: same && f.name === 'oval' ? 'circle' : same && f.name === 'box' ? 'square' : f.name, line: put(unit, b) };
}
// Points for a stroke along the shape. Corners get three points close together so they stay sharp.
export function strokePoints(f, press, step = 6) {
  const out = [], add = (x, y) => out.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10, press), l = f.line;
  for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], d = dist(a, b), n = Math.max(1, Math.round(d / step)), e = Math.min(.6, d / 4); if (i === 1) add(...a); if (f.sharp) add(a[0] + (b[0] - a[0]) * e / d, a[1] + (b[1] - a[1]) * e / d); for (let k = 1; k < n; k++) add(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); if (f.sharp) add(b[0] - (b[0] - a[0]) * e / d, b[1] - (b[1] - a[1]) * e / d); add(...b); } return out;
}
