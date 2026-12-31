// The paint box. A paint stroke is stored as its path plus a brush name and a seed; the texture is
// worked out again from those, so it looks the same on every device and stays small to sync.
const TAU = 6.28319, fr = v => v - Math.floor(v), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Whole-number math only, so every browser gets exactly the same texture.
const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
const smoothstep = t => t * t * (3 - 2 * t);
const noise = (x, s) => { const i = Math.floor(x); return hash(i, s) + (hash(i + 1, s) - hash(i, s)) * smoothstep(x - i); };
const mix = (hex, d) => { const n = parseInt(hex.slice(1), 16), t = d > 0 ? 255 : 0, a = Math.abs(d); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (t - v) * a)).join()})`; };

// ---------- textures ----------
const tiles = new Map();
// A seamless 256-unit tile of grain. lo/hi set how much paint it lifts, cells set how fine it is.
function tile(cells, lo, hi, seed = 1, w = [.5, .3, .2]) {
  const key = [cells, lo, hi, seed, w].join(); let c = tiles.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256);
  const lay = (x, y, n, s) => { const u = x / 256 * n, v = y / 256 * n, i = Math.floor(u), j = Math.floor(v), a = smoothstep(u - i), b = smoothstep(v - j), h = (p, q) => hash((p % n) + (q % n) * 131, s); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const v = lay(x, y, cells, seed) * w[0] + lay(x, y, cells * 2, seed + 7) * w[1] + lay(x, y, 128, seed + 13) * w[2]; d.data[(y * 256 + x) * 4 + 3] = 255 * clamp((v - lo) / (hi - lo), 0, 1); }
  g.putImageData(d, 0, 0); tiles.set(key, c); return c;
}
const tooth = (lo, hi, seed) => tile(32, lo, hi, seed, [.14, .36, .5]); // fine paper grain
export function paper(g, kind, W = 1000, H = 1400) { // watercolor paper and canvas pages
  g.save();
  for (const [c, a] of kind === 'canvas' ? [[tooth(.45, .7, 5), .05]] : [[tooth(.42, .72, 3), .05]]) { g.globalAlpha = a; g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, W, H); }
  if (kind === 'canvas') { g.globalAlpha = .1; g.strokeStyle = '#6b6250'; g.lineWidth = 1.3; g.setLineDash([5, 3]); g.beginPath(); for (let i = 0; i < H; i += 6) { g.moveTo(i % 12 ? 0 : 4, i); g.lineTo(W, i); } for (let i = 0; i < W; i += 6) { g.moveTo(i, i % 12 ? 0 : 4); g.lineTo(i, H); } g.stroke(); }
  g.restore();
}
const solidTile = () => tile(4, -2, -1); // lifts evenly
const lift = (L, t, a) => { const g = L.g; g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = a; g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(...L.box); g.restore(); };
const sprites = new Map();
function soft(color, hard = 0) { const k = color + hard; let c = sprites.get(k); if (c) return c; if (sprites.size > 60) sprites.clear(); c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32), n = parseInt(color.slice(1), 16), rgb = [n >> 16, n >> 8 & 255, n & 255].join(); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.5 + hard / 2, `rgba(${rgb},${.45 + hard / 2})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); sprites.set(k, c); return c; }

// ---------- path helpers ----------
export function quad(p, a, b, ra, rb) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < .01) return;
  const nx = -dy / l, ny = dx / l; // wound the same way as arc(), so overlaps never cancel out
  p.moveTo(a[0] - nx * ra, a[1] - ny * ra); p.lineTo(b[0] - nx * rb, b[1] - ny * rb); p.lineTo(b[0] + nx * rb, b[1] + ny * rb); p.lineTo(a[0] + nx * ra, a[1] + ny * ra); p.closePath();
}
// Even samples along the smoothed path: x, y, pressure, distance so far, and the sideways direction.
function samples(pts, gap) {
  const n = pts.length / 3, P = i => pts.slice(i * 3, i * 3 + 3), raw = [P(0)];
  if (n === 2) raw.push(P(1));
  for (let i = 1, from = raw[0]; i < n - 1; i++) { const c = P(i), nx = P(i + 1), to = i === n - 2 ? nx : c.map((v, k) => (v + nx[k]) / 2), m = clamp(Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4), 1, 24); for (let q = 1; q <= m; q++) { const t = q / m, u = 1 - t; raw.push(from.map((v, k) => u * u * v + 2 * u * t * c[k] + t * t * to[k])); } from = to; }
  const out = [{ x: raw[0][0], y: raw[0][1], p: raw[0][2], l: 0 }]; let done = 0, next = gap;
  for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d && next <= done + d) { const t = (next - done) / d; out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, p: a[2] + (b[2] - a[2]) * t, l: next }); next += gap; } done += d; }
  if (out.length < 2) out.push({ ...out[0], x: out[0].x + .5, l: .5 });
  out.forEach((s, i) => { const a = out[Math.max(0, i - 2)], b = out[Math.min(out.length - 1, i + 2)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1; s.nx = -(b.y - a.y) / d; s.ny = (b.x - a.x) / d; });
  return out;
}
const rad = (L, s, lo = .45) => L.w / 2 * (lo + (1 - lo) * 2 * s.p);
// The solid shape of the stroke, in short pieces because one huge path is slow to fill. f nudges its width.
function body(L, f = () => 1, lo) {
  const out = []; let p = new Path2D(), last = null, lr = 0, n = 0;
  for (const s of L.s) {
    const r = Math.max(.3, rad(L, s, lo) * f(s)); if (last && s !== L.s.at(-1) && Math.hypot(s.x - last.x, s.y - last.y) < Math.min(r, lr) * .25) continue;
    if (++n > 24) { out.push(p); p = new Path2D(); p.moveTo(last.x + lr, last.y); p.arc(last.x, last.y, lr, 0, TAU); n = 0; }
    p.moveTo(s.x + r, s.y); p.arc(s.x, s.y, r, 0, TAU); if (last) quad(p, [last.x, last.y], [s.x, s.y], lr, r); last = s; lr = r;
  }
  out.push(p); return out;
}
const fill = (g, ps) => ps.forEach(p => g.fill(p));
const wob = (L, k, amt, every = .8) => s => 1 + amt * (noise(s.l / (L.w * every), L.seed + k) * 2 - 1) + amt * .5 * (noise(s.l / (L.w * .22), L.seed + k + 3) * 2 - 1);
// Thin the paint inside a shape. The pieces overlap, so they are joined on a spare canvas first.
let mask = null;
const rub = (L, ps, a) => { const g = L.g, c = g.canvas; mask ||= document.createElement('canvas'); mask.width = c.width; mask.height = c.height; const m = mask.getContext('2d'); m.setTransform(g.getTransform()); fill(m, ps); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = a; g.drawImage(mask, 0, 0); g.restore(); };
// Hairs of a brush: thin lines side by side, each a slightly different shade, some running dry.
function hairs(L, { n = clamp(L.w * .55, 7, 34), shade = .15, dry = 0, wide = 1.5, a = 1, spread = .94, flat, rag = 0 } = {}) {
  const g = L.g; n = Math.round(n); g.save(); g.lineCap = dry ? 'butt' : 'round'; g.lineJoin = 'round'; g.globalAlpha = a; g.lineWidth = Math.max(.6, L.w / n * wide);
  for (let i = 0; i < n; i++) {
    const o = ((i + .5) / n * 2 - 1) * spread + (hash(i, L.seed) - .5) / n; g.strokeStyle = mix(L.c, (hash(i, L.seed + 1) * 2 - 1) * shade); g.beginPath(); let on = false; const end = L.s.at(-1).l, cut = end > L.w ? rag * L.w : 0, from = cut * hash(i, L.seed + 2), to = end - cut * hash(i, L.seed + 3);
    for (const s of L.s) { if (s.l < from || s.l > to) continue; const off = o * rad(L, s, .6); if (dry && noise(s.l / (L.w * .9), L.seed + i * 17) < dry * (.75 + .5 * Math.abs(o))) { on = false; continue; } const x = s.x + (flat ? .72 : s.nx) * off, y = s.y + (flat ? -.69 : s.ny) * off; on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; }
    g.stroke();
  }
  g.restore();
}
function drops(L, per, { far = 1, min = .5, max = 1.4, pow = 1, stars, shade = 0 } = {}) {
  const g = L.g, gap = L.s[1].l || 1, tones = shade ? 5 : 1, paths = [...Array(tones)].map(() => new Path2D()); let k = 0, dot = 0;
  for (const s of L.s) { const m = per * gap * (.4 + 1.2 * s.p), cnt = Math.floor(m) + (hash(++k, L.seed) < fr(m)); for (let i = 0; i < cnt; i++) { const q0 = ++dot, a = hash(q0, L.seed + 1) * TAU, d = Math.sqrt(-2 * Math.log(1 - hash(q0, L.seed + 2) * .97)) * .42 * far * L.w / 2, r = min + (max - min) * hash(q0, L.seed + 3) ** pow, x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d, p = paths[Math.floor(hash(q0, L.seed + 4) * tones)]; if (stars && hash(q0, L.seed + 5) < stars) { const q = r * 3.4; p.moveTo(x, y - q); p.quadraticCurveTo(x, y, x + q, y); p.quadraticCurveTo(x, y, x, y + q); p.quadraticCurveTo(x, y, x - q, y); p.quadraticCurveTo(x, y, x, y - q); } else { p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); } } }
  paths.forEach((p, i) => { g.fillStyle = tones > 1 ? mix(L.c, (i / (tones - 1) * 2 - .7) * shade) : L.c; g.fill(p); });
}
function wet(L, blooms = .5, edge = .4) { // watercolor: pale middle, dark dried rim, settled pigment
  const g = L.g, e = Math.max(1.2, L.w * .045), f = wob(L, 1, .13), inner = k => s => Math.max(.02, f(s) - k * e / rad(L, s)); g.fillStyle = L.c; fill(g, body(L, f)); rub(L, body(L, inner(1)), edge * .6); rub(L, body(L, inner(2.6)), edge * .45);
  g.save(); g.globalCompositeOperation = 'destination-out'; const spot = soft('#000000'); let next = L.w * .4, i = 0; for (const s of L.s) if (s.l >= next) { next += L.w * .75; i++; if (hash(i, L.seed + 5) < blooms) { const r = L.w * (.3 + .5 * hash(i, L.seed + 6)), o = (hash(i, L.seed + 7) - .5) * L.w * .7; g.globalAlpha = .2 + .3 * hash(i, L.seed + 8); g.drawImage(spot, s.x + s.nx * o - r, s.y + s.ny * o - r, r * 2, r * 2); } } g.restore(); lift(L, tile(14, .4, .78, 3), .38); lift(L, tile(48, .5, .75, 9), .25);
}
const stamp = (L, img, every, a, size = 2, lo) => { let next = 0; for (const s of L.s) if (s.l >= next) { const r = rad(L, s, lo) * size / 2; next = s.l + r * every; L.g.globalAlpha = a; L.g.drawImage(img, s.x - r, s.y - r, r * 2, r * 2); } L.g.globalAlpha = 1; };
const loaded = (L, shade) => { if (L.s.at(-1).l < L.w * .6) return solid(L, .08); hairs(L, { shade: .04, wide: 2.8, rag: .45 }); hairs(L, { shade, wide: 1.7, rag: .5, a: .85 }); }; // a brush full of thick paint
const solid = (L, amt = .04, lo) => { L.g.fillStyle = L.c; fill(L.g, body(L, wob(L, 2, amt), lo)); };

// name, group, starting size, draw, options (mul: mixes like see-through paint, pad: how far it can fly)
const mul = true;
export const BRUSHES = {
  water: ['Watercolor', 'Watercolor', 46, L => wet(L), { mul }],
  wash: ['Soft wash', 'Watercolor', 90, L => { stamp(L, soft(L.c), .3, .16, 2.5); lift(L, tile(14, .42, .8, 3), .4); }, { mul, pad: .4 }],
  salt: ['Salted watercolor', 'Watercolor', 70, L => { wet(L, .9, .5); lift(L, tile(26, .55, .62, 21, [.45, .35, .2]), .72); }, { mul }],
  splat: ['Splatter', 'Watercolor', 90, L => drops(L, .16, { far: 1.5, min: 1, max: L.w * .11, pow: 4 }), { mul, pad: 1.8 }],
  gouache: ['Gouache', 'Paint', 34, L => { solid(L); hairs(L, { shade: .07, a: .5 }); }],
  acrylic: ['Acrylic', 'Paint', 40, L => loaded(L, .16)],
  oil: ['Oil', 'Paint', 46, L => { loaded(L, .3); L.c = mix2(L.c, .5); hairs(L, { n: 7, shade: .1, a: .55, wide: .3, dry: .5, rag: .6 }); }],
  knife: ['Palette knife', 'Paint', 60, L => { hairs(L, { shade: .2, wide: 2.4, flat: 1, spread: 1, rag: .25 }); hairs(L, { shade: .32, wide: .9, flat: 1, dry: .5, a: .8 }); }],
  dry: ['Dry brush', 'Paint', 50, L => { hairs(L, { shade: .12, dry: .46, wide: 1.4, rag: .6 }); lift(L, tooth(.45, .62, 9), .8); }],
  fan: ['Fan brush', 'Paint', 70, L => hairs(L, { n: 13, shade: .16, dry: .2, wide: .42, spread: 1.05, rag: .5 })],
  ink: ['Ink brush', 'Ink and markers', 20, L => { const end = L.s.at(-1).l, t = Math.min(L.w * 2.6, end * .45); L.g.fillStyle = L.c; fill(L.g, body(L, s => end < L.w ? 1 : Math.max(.06, Math.sqrt(Math.min(1, s.l / t, (end - s.l) / t))), .15)); }],
  marker: ['Art marker', 'Ink and markers', 30, L => { solid(L, 0, .9); hairs(L, { shade: .08, a: .35 }); }, { mul }],
  glow: ['Glow', 'Ink and markers', 16, L => { stamp(L, soft(L.c), .3, .34, 4.6); L.g.fillStyle = mix(L.c, .78); fill(L.g, body(L, () => .55)); }, { pad: 2 }],
  air: ['Airbrush', 'Spray', 90, L => stamp(L, soft(L.c), .2, .11, 2.6), { pad: .5 }],
  spray: ['Spray paint', 'Spray', 80, L => drops(L, clamp(L.w * .11, 2, 12), { far: 1.15, min: .4, max: 1.5 }), { pad: 1 }],
  sponge: ['Sponge', 'Spray', 80, L => { let next = 0, i = 0; const p = new Path2D(); for (const s of L.s) if (s.l >= next) { next += L.w * .45; i++; for (let k = 0; k < 16; k++) { const a = hash(k + i * 31, L.seed) * TAU, d = Math.sqrt(hash(k + i * 31, L.seed + 1)) * L.w * .42, r = L.w * (.05 + .1 * hash(k + i * 31, L.seed + 2)), x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); } } L.g.fillStyle = L.c; L.g.fill(p); lift(L, tile(24, .46, .54, 17, [.35, .35, .3]), .95); }, { pad: .3 }],
  pastel: ['Pastel', 'Chalk and pencil', 34, L => { solid(L, .1); lift(L, tooth(.36, .62, 11), .92); }],
  charcoal: ['Charcoal', 'Chalk and pencil', 26, L => { solid(L, .16); lift(L, tile(20, .36, .6, 19, [.3, .3, .4]), .9); L.g.globalAlpha = .5; drops(L, .25, { far: 1.5, min: .3, max: .9 }); }, { pad: .8 }],
  crayon: ['Crayon', 'Chalk and pencil', 16, L => { solid(L, .12); lift(L, tooth(.47, .56, 23), .88); }],
  cpencil: ['Colored pencil', 'Chalk and pencil', 8, L => { solid(L, .1, .3); lift(L, tooth(.38, .68, 29), .82); }],
  glitter: ['Glitter', 'Fun', 50, L => { solid(L, .1); lift(L, solidTile(), .7); drops(L, clamp(L.w * .035, .5, 4), { far: 1, min: .6, max: 2, shade: .75, stars: .06 }); }, { pad: .6 }],
  confetti: ['Confetti', 'Fun', 110, L => { const base = L.c; [0, 1, 2, 3].forEach(i => { L.c = turn(base, i * 75); L.seed += 11; drops(L, .025, { far: 1.4, min: 2, max: 7 }); }); }, { pad: 1.6 }]
};
const hex = v => '#' + v.map(x => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')).join(''), rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const mix2 = (c, d) => hex(rgb(c).map(v => v + (255 - v) * d));
function turn(c, deg) { const a = deg * Math.PI / 180, C = Math.cos(a), S = Math.sin(a), [r, g, b] = rgb(c); return hex([r * (.213 + C * .787 - S * .213) + g * (.715 - C * .715 - S * .715) + b * (.072 - C * .072 + S * .928), r * (.213 - C * .213 + S * .143) + g * (.715 + C * .285 + S * .14) + b * (.072 - C * .072 - S * .283), r * (.213 - C * .213 - S * .787) + g * (.715 - C * .715 + S * .715) + b * (.072 + C * .928 + S * .072)]); }
export const PAINTS = ['#1d1f24', '#5a3a28', '#a4552a', '#c98b3c', '#f2c230', '#f28c28', '#e2492f', '#b3202c', '#e86a92', '#a83279', '#6a3d9a', '#33479e', '#2a7fc4', '#5fb8d9', '#1f8f8a', '#2f7d3b', '#8bb13c', '#f0d9c0', '#8a94a0', '#ffffff'];
export const isPaint = it => it.k in BRUSHES;
// See-through paint can only darken, so white and very pale colors go on like solid paint instead.
export const mixes = it => (it.k === 'hi' || !!BRUSHES[it.k]?.[4]?.mul) && Math.min(...rgb(it.c)) < 215;
export const reach = it => it.w * (.75 + (BRUSHES[it.k]?.[4]?.pad || 0)) + 4;

// ---------- layers ----------
function area(it) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const r = reach(it), p = it.pts; for (let i = 0; i < p.length; i += 3) { a = Math.min(a, p[i]); b = Math.min(b, p[i + 1]); c = Math.max(c, p[i]); d = Math.max(d, p[i + 1]); } a = Math.max(-300, a - r); b = Math.max(-300, b - r); return [a, b, Math.max(1, Math.min(1700, c + r) - a), Math.max(1, Math.min(1700, d + r) - b)]; }
function rubPath(g, e) { g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round'; for (const [r, ...q] of e) { g.lineWidth = r * 2; g.beginPath(); g.moveTo(q[0], q[1]); if (q.length < 3) g.lineTo(q[0] + .01, q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.stroke(); } }
function render(c, it, k, box) {
  c.width = Math.ceil(box[2] * k); c.height = Math.ceil(box[3] * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -box[0] * k, -box[1] * k);
  BRUSHES[it.k][3]({ g, box, w: it.w, c: it.c, seed: it.sd || 1, s: samples(it.pts, clamp(it.w * .08, 1.4, 6)) });
  if (it.e) { g.save(); rubPath(g, it.e); g.restore(); }
}
const kept = new Map(), LIMIT = 18e6; let used = 0, spare = null, liveK = 1.2;
const forget = it => { const h = kept.get(it); if (h) { kept.delete(it); used -= h.c.width * h.c.height; h.c.width = h.c.height = 0; } };
function layer(it, want) {
  const k = [.3, .6, 1.2, 2].find(v => v >= want * .95) || 2; let h = kept.get(it);
  if (h && h.k >= k) { kept.delete(it); kept.set(it, h); return h; }
  forget(it); h = { c: document.createElement('canvas'), k, box: area(it) }; render(h.c, it, k, h.box); kept.set(it, h); used += h.c.width * h.c.height;
  for (const old of kept.keys()) { if (used <= LIMIT || old === it) break; forget(old); } return h;
}
export function drawPaint(g, it, dark) {
  let h; if (it.id) { const m = g.getTransform(); h = layer(it, Math.hypot(m.a, m.b)); }
  else { const t = performance.now(); spare ||= document.createElement('canvas'); h = { c: spare, box: area(it) }; render(spare, it, liveK, h.box); const ms = performance.now() - t; if (ms > 14) liveK = Math.max(.5, liveK * .85); else if (ms < 5 && it.pts.length < 60) liveK = Math.min(1.2, liveK * 1.1); }
  g.globalAlpha *= it.a ?? 1; if (mixes(it) && !dark) g.globalCompositeOperation = 'multiply'; g.imageSmoothingQuality = 'high'; g.drawImage(h.c, ...h.box);
}
// Rubbing out part of a paint stroke: remember where the eraser went, and punch it out of the ready-made layer.
export function rubOut(it, x, y, r, going) {
  const e = (it.e || []).slice(), R = v => Math.round(v * 10) / 10; if (going && e.length) e[e.length - 1] = [...e.at(-1), R(x), R(y)]; else e.push([r, R(x), R(y)]);
  const n = { ...it, e }, h = kept.get(it); if (h) { kept.delete(it); kept.set(n, h); const g = h.c.getContext('2d'); g.save(); rubPath(g, [[r, ...e.at(-1).slice(1).slice(-4)]]); g.restore(); } return n;
}
