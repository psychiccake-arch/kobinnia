// Turns page items into pixels.
import { size, drawTemplate, drawOver, isDark } from './templates.js';
import { stickerBitmap } from './stickers.js';
import { version } from './mine.js';
import { get } from './store.js';
import { MORE } from './tapes.js';
import { drawSmudged } from './smudge.js';
import { drawPaper, drawFlap, drawFramed, isRibbon, drawRibbon, isScrap, scrapBitmap } from './scrap.js';
import { through } from './stencils.js';
import { drawVoice } from './voice.js';
import { quad, isPaint, mixes, drawPaint } from './paint.js';

const bares = new WeakMap(), paths = new WeakMap(), pics = new Map();
function build(it) {
  const s = it.pts, n = s.length / 3, p = new Path2D(), P = i => [s[i * 3], s[i * 3 + 1], s[i * 3 + 2]];
  if (it.k !== 'pen') {
    p.moveTo(s[0], s[1]);
    if (n === 1) p.lineTo(s[0] + .01, s[1]);
    else if (it.k === 'shape' || n === 2) for (let i = 1; i < n; i++) p.lineTo(s[i * 3], s[i * 3 + 1]);
    else { for (let i = 1; i < n - 1; i++) { const a = P(i), b = P(i + 1); p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } const e = P(n - 1); p.lineTo(e[0], e[1]); }
    return p;
  }
  const rad = v => Math.max(.4, it.w / 2 * (.3 + 1.4 * v)), out = [];
  if (n < 3) for (let i = 0; i < n; i++) out.push(P(i));
  else {
    out.push(P(0)); let from = P(0);
    for (let i = 1; i < n - 1; i++) {
      const c = P(i), nx = P(i + 1), to = i === n - 2 ? nx : c.map((v, k) => (v + nx[k]) / 2);
      const steps = Math.min(8, Math.max(2, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4)));
      for (let q = 1; q <= steps; q++) { const t = q / steps, u = 1 - t; out.push(from.map((v, k) => u * u * v + 2 * u * t * c[k] + t * t * to[k])); }
      from = to;
    }
  }
  out.forEach((a, i) => { const r = rad(a[2]); p.moveTo(a[0] + r, a[1]); p.arc(a[0], a[1], r, 0, 6.2832); if (i) quad(p, out[i - 1], a, rad(out[i - 1][2]), r); });
  return p;
}
export function wrap(g, text, w) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/(?<= )/)) {
      if (line && g.measureText((line + word).trimEnd()).width > w) { lines.push(line.trimEnd()); line = ''; }
      let rest = word;
      while (g.measureText(rest.trimEnd()).width > w && rest.length > 1) { let k = rest.length - 1; while (k > 1 && g.measureText(rest.slice(0, k)).width > w) k--; lines.push(rest.slice(0, k)); rest = rest.slice(k); }
      line += rest;
    }
    lines.push(line);
  }
  return lines;
}
const meas = document.createElement('canvas').getContext('2d');
export function textHeight(it) { meas.font = `${it.size}px "${it.font}", Nunito`; return wrap(meas, it.text, it.w).length * it.size * 1.3; }

// The box made just wide enough for its words. The side the words line up on stays where it is.
export function fitText(it) { meas.font = `${it.size}px "${it.font}", Nunito`; const w = Math.max(20, Math.ceil(Math.max(...wrap(meas, it.text, it.w).map(l => meas.measureText(l.trimEnd()).width))) + 2), d = it.al === 'c' ? 0 : (w - it.w) / 2 * (it.al === 'r' ? -1 : 1), r = it.rot || 0; return { ...it, w, x: it.x + d * Math.cos(r), y: it.y + d * Math.sin(r) }; }

export const TAPES = ['stripes', 'dots', 'gingham', 'hearts', 'waves', 'plain', ...Object.keys(MORE)];
export function drawTape(g, it) {
  const [x1, y1, x2, y2] = it.pts, L = Math.max(10, Math.hypot(x2 - x1, y2 - y1)), h = it.w;
  g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1)); g.globalAlpha *= .88;
  g.beginPath(); const z = 5, k = h / z; g.moveTo(0, -h / 2); g.lineTo(L, -h / 2);
  for (let i = 1; i <= z; i++) { g.lineTo(L - (i % 2 ? 4 : 0), -h / 2 + (i - .5) * k); g.lineTo(L, -h / 2 + i * k); }
  g.lineTo(0, h / 2); for (let i = z; i > 0; i--) { g.lineTo(4, -h / 2 + (i - .5) * k); g.lineTo(0, -h / 2 + (i - 1) * k); }
  g.closePath(); g.fillStyle = it.c; g.fill(); g.clip(); g.fillStyle = g.strokeStyle = 'rgba(255,255,255,.62)';
  const s = it.pat; if (Object.hasOwn(MORE, s)) MORE[s](g, L, h);
  if (s === 'stripes') { g.lineWidth = h * .17; for (let x = -h; x < L + h; x += h * .42) { g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + h * .6, -h / 2); g.stroke(); } }
  if (s === 'dots') for (let x = h * .2, i = 0; x < L + h; x += h * .28, i++) { g.beginPath(); g.arc(x, i % 2 ? h * .22 : -h * .22, h * .1, 0, 7); g.fill(); }
  if (s === 'gingham') { g.globalAlpha *= .75; const q = h / 4; for (let x = 0; x < L; x += q * 2) g.fillRect(x, -h / 2, q, h); g.fillRect(0, -h / 2, L, q); g.fillRect(0, 0, L, q); }
  if (s === 'hearts') for (let x = h * .4; x < L; x += h * .7) { const r = h * .2; g.beginPath(); g.moveTo(x, r * 1.3); g.bezierCurveTo(x - r * 2.4, -r * .3, x - r, -r * 1.8, x, -r * .5); g.bezierCurveTo(x + r, -r * 1.8, x + r * 2.4, -r * .3, x, r * 1.3); g.fill(); }
  if (s === 'waves') { g.lineWidth = h * .09; for (const o of [-.25, 0, .25]) { g.beginPath(); for (let x = 0; x <= L; x += 4) g.lineTo(x, h * o + Math.sin(x / h * 7) * h * .08); g.stroke(); } }
  g.restore();
}
export function picture(id, redraw) {
  const hit = pics.get(id); if (hit) { if (!hit.ok) hit.cbs.add(redraw); return hit.ok ? hit.img : null; }
  const rec = { cbs: new Set([redraw]) }; pics.set(id, rec);
  get('a_' + id).then(d => {
    if (!d) return pics.delete(id); // not downloaded yet
    rec.img = new Image(); rec.img.onload = () => { rec.ok = true; rec.cbs.forEach(f => f && f()); rec.cbs.clear(); }; rec.img.src = d.src;
  }, () => pics.delete(id));
  return null;
}
// A bucket fill: closed loops around its own middle. Rubbed-out paths (e) are in page units, like on paint.
const fills = new WeakMap(), holed = new WeakMap(), fillPath = it => { let p = fills.get(it.p); if (!p) { fills.set(it.p, p = new Path2D()); for (const l of it.p) { p.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) p.lineTo(l[i], l[i + 1]); p.closePath(); } } return p; };
function drawFill(g, it) {
  const body = q => { q.translate(it.x, it.y); q.rotate(it.rot || 0); q.scale(it.w / it.bw, it.w / it.bw); q.fillStyle = it.c; q.fill(fillPath(it), 'evenodd'); }; g.globalAlpha *= it.a ?? 1; if (!it.e) return body(g);
  const m = g.getTransform(), k = Math.min(3, Math.hypot(m.a, m.b)), b = bounds(it); let h = holed.get(it);
  if (!h || h.k !== k) { h = { k, c: document.createElement('canvas') }; h.c.width = Math.max(1, Math.ceil((b[2] - b[0]) * k)); h.c.height = Math.max(1, Math.ceil((b[3] - b[1]) * k)); const q = h.c.getContext('2d'); q.setTransform(k, 0, 0, k, -b[0] * k, -b[1] * k); q.save(); body(q); q.restore(); q.globalCompositeOperation = 'destination-out'; q.lineCap = q.lineJoin = 'round'; for (const [r, ...p] of it.e) { q.lineWidth = r * 2; q.beginPath(); q.moveTo(p[0], p[1]); if (p.length < 4) q.lineTo(p[0] + .01, p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); } holed.set(it, h); }
  g.drawImage(h.c, b[0], b[1], b[2] - b[0], b[3] - b[1]);
}
export function drawItem(g, it, dark, redraw) {
  if (it.cl) { const { cl, ...bare } = it; let b = bares.get(it); if (!b) bares.set(it, b = bare); return through(g, cl, !dark && mixes(it), q => drawItem(q, b, dark, redraw)); }
  g.save();
  if (it.t === 's' && isPaint(it)) drawPaint(g, it, dark);
  else if (it.t === 'f') drawFill(g, it);
  else if (isRibbon(it)) drawRibbon(g, it);
  else if (it.t === 's') {
    let p = paths.get(it); if (!p) paths.set(it, p = build(it));
    if (it.k === 'pen') { g.fillStyle = it.c; g.fill(p); }
    else {
      g.strokeStyle = it.c; g.lineWidth = it.w; g.lineCap = g.lineJoin = 'round';
      if (it.k === 'hi') { g.globalAlpha *= dark ? .4 : .5; if (!dark && mixes(it)) g.globalCompositeOperation = 'multiply'; }
      g.stroke(p);
    }
  } else if (it.t === 'w') drawTape(g, it);
  else {
    g.translate(it.x, it.y); g.rotate(it.rot || 0);
    if (it.t === 't') {
      g.font = `${it.size}px "${it.font}", Nunito`; g.fillStyle = it.c; g.textBaseline = 'middle';
      const al = it.al === 'c' ? 0 : it.al === 'r' ? .5 : -.5; if (it.al) g.textAlign = ['left', 'center', 'right'][al * 2 + 1]; // al: c is center, r is right, missing is left
      wrap(g, it.text, it.w).forEach((l, i) => g.fillText(it.al ? l.trimEnd() : l, it.w * al, -it.h / 2 + (i + .5) * it.size * 1.3));
    } else if (it.t === 'p') it.flap ? drawFlap(g, it, lifted.has(it.id)) : drawPaper(g, it);
    else if (it.t === 'v') drawVoice(g, it);
    else if (it.t === 'i' && it.fr) drawFramed(g, it, picture(it.asset, redraw));
    else {
      const b = it.t === 'k' ? isScrap(it.name) ? scrapBitmap(it.name, it.c, it.tx) : stickerBitmap(it.name, redraw, !!it.ne) : picture(it.asset, redraw);
      if (b && it.st && it.ne != null) { const v = version(it.asset, b, it.ne), w = it.w * v.width / b.naturalWidth, h = it.h * v.height / b.naturalHeight; g.imageSmoothingQuality = 'high'; g.drawImage(v, -w / 2, -h / 2, w, h); } // an added edge goes around the picture, so the picture stays put
      else if (b) { g.imageSmoothingQuality = 'high'; g.drawImage(b, -it.w / 2, -it.h / 2, it.w, it.h); }
      else if (it.t === 'i') { g.fillStyle = 'rgba(120,135,145,.2)'; g.fillRect(-it.w / 2, -it.h / 2, it.w, it.h); }
    }
  }
  g.restore();
}
// Things tucked under a flip-up note (in: its id) stay with it. They show only while it is lifted, and things stuck to its front hide then.
export const lifted = new Set();
export function everything(page) {
  const host = i => { const f = i.in && page.items[i.in]; return f && !f.d ? f : null; }, key = i => { const f = host(i); return f ? [f.z, f.id, 1, i.z] : [i.z, i.id, 0, 0]; }, keys = new Map(), list = Object.values(page.items).filter(i => !i.d); for (const i of list) keys.set(i, key(i));
  return list.sort((a, b) => { const p = keys.get(a), q = keys.get(b); return p[0] - q[0] || (p[1] < q[1] ? -1 : p[1] > q[1] ? 1 : p[2] - q[2] || p[3] - q[3] || (a.id < b.id ? -1 : 1)); });
}
const mid = i => { const b = bounds(i); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
export const onFront = (f, i) => i !== f && !i.in && !i.flap && i.z > f.z && hit(f, ...mid(i), 0);
export const under = (f, i) => !i.flap && hit(f, ...mid(i), 0);
export function sorted(page) {
  const list = everything(page), flaps = list.filter(i => i.flap); if (!flaps.length) return list; const up = flaps.filter(f => lifted.has(f.id));
  return list.filter(i => { const f = i.in && page.items[i.in]; if (f && !f.d) return lifted.has(f.id); return !up.some(u => onFront(u, i)); });
}
export function drawPage(g, page, skip, redraw) {
  g.save(); g.beginPath(); g.rect(0, 0, ...size(page.meta)); g.clip();
  const list = sorted(page).filter(it => !skip?.has(it.id)), dark = isDark(page.meta.paper);
  if (list.some(i => i.t === 'm')) drawSmudged(g, page.meta, list, 'page', redraw);
  else { drawTemplate(g, page.meta, redraw); for (const it of list) drawItem(g, it, dark, redraw); }
  drawOver(g, page.meta); g.restore();
}
export function thumb(canvas, page, width) {
  const [W, H] = size(page.meta); canvas.style.aspectRatio = W + '/' + H;
  const s = width * Math.min(2, devicePixelRatio || 1) / W; canvas.width = W * s; canvas.height = H * s;
  const paint = () => { const g = canvas.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0); drawPage(g, page, null, () => requestAnimationFrame(paint)); }; paint();
}

// Geometry shared by select and erase.
export function bounds(it) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const add = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
  if (it.t === 's' || it.t === 'm') for (let i = 0; i < it.pts.length; i += 3) add(it.pts[i], it.pts[i + 1], it.w / 2);
  else if (it.t === 'w') { add(it.pts[0], it.pts[1], it.w / 2); add(it.pts[2], it.pts[3], it.w / 2); }
  else { const c = Math.abs(Math.cos(it.rot || 0)), s = Math.abs(Math.sin(it.rot || 0)), w = (it.w * c + it.h * s) / 2, h = (it.w * s + it.h * c) / 2; add(it.x - w, it.y - h, 0); add(it.x + w, it.y + h, 0); }
  if (it.cl) { const c = bounds({ ...it.cl, t: 'x' }); x0 = Math.max(x0, c[0]); y0 = Math.max(y0, c[1]); x1 = Math.max(x0, Math.min(x1, c[2])); y1 = Math.max(y0, Math.min(y1, c[3])); }
  return [x0, y0, x1, y1];
}
const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
export function hit(it, x, y, r) {
  if (it.cl && !hit({ ...it.cl, t: 'x' }, x, y, r)) return false;
  if (it.t === 's' || it.t === 'm') { const p = it.pts, d = r + it.w / 2; if (p.length === 3) return Math.hypot(p[0] - x, p[1] - y) < d; for (let i = 3; i < p.length; i += 3) if (seg(x, y, p[i - 3], p[i - 2], p[i], p[i + 1]) < d) return true; return false; }
  if (it.t === 'w') return seg(x, y, ...it.pts) < r + it.w / 2;
  const a = -(it.rot || 0), dx = x - it.x, dy = y - it.y, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a);
  if (it.t === 'f') {
    const k = it.bw / it.w, a = u * k, b = v * k, R = r * k; let inside = false, near = false; if (Math.abs(u) > it.w / 2 + r || Math.abs(v) > it.h / 2 + r) return false;
    for (const l of it.p) for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) { if (l[i + 1] > b !== l[j + 1] > b && a < (l[j] - l[i]) * (b - l[i + 1]) / (l[j + 1] - l[i + 1]) + l[i]) inside = !inside; if (R && seg(a, b, l[j], l[j + 1], l[i], l[i + 1]) < R) near = true; }
    if (!inside && !near) return false; return !it.e?.some(([z, ...p]) => { if (p.length < 4) return Math.hypot(p[0] - x, p[1] - y) < z - r; for (let i = 2; i < p.length; i += 2) if (seg(x, y, p[i - 2], p[i - 1], p[i], p[i + 1]) < z - r) return true; return false; });
  }
  return Math.abs(u) < it.w / 2 + r && Math.abs(v) < it.h / 2 + r;
}
// Cut the part of a stroke within r of (x,y). Returns null if untouched, else the leftover pieces.
export function cut(it, x, y, r) {
  if (!hit(it, x, y, r)) return null;
  const p = it.pts, d = r + it.w / 2, step = Math.max(1.5, r / 3), runs = []; let run = [];
  const put = (a, b, c) => { if (Math.hypot(a - x, b - y) < d) { if (run.length) runs.push(run); run = []; } else run.push(a, b, c); };
  put(p[0], p[1], p[2]);
  for (let i = 3; i < p.length; i += 3) { const n = Math.ceil(Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]) / step) || 1; for (let k = 1; k <= n; k++) { const t = k / n; if (k < n && Math.hypot(p[i] - x, p[i + 1] - y) > d + 40 && Math.hypot(p[i - 3] - x, p[i - 2] - y) > d + 40 && n < 20) continue; put(...[0, 1, 2].map(q => +(p[i - 3 + q] + (p[i + q] - p[i - 3 + q]) * t).toFixed(2))); } }
  if (run.length) runs.push(run);
  return runs.filter(a => a.length > 3);
}
// Move/scale/turn any item about a centre point.
export function transform(it, m) {
  const c = Math.cos(m.rot) * m.s, s = Math.sin(m.rot) * m.s, f = (x, y) => [m.cx + (x - m.cx) * c - (y - m.cy) * s + m.dx, m.cy + (x - m.cx) * s + (y - m.cy) * c + m.dy], o = { ...it }, r2 = v => Math.round(v * 100) / 100;
  if (it.t === 's' || it.t === 'w' || it.t === 'm') { const k = it.t === 'w' ? 2 : 3; o.pts = it.pts.slice(); for (let i = 0; i < o.pts.length; i += k) { const q = f(o.pts[i], o.pts[i + 1]); o.pts[i] = r2(q[0]); o.pts[i + 1] = r2(q[1]); } o.w = it.w * m.s; if (it.e) o.e = it.e.map(([r, ...q]) => { const n = [r * m.s]; for (let i = 0; i < q.length; i += 2) n.push(...f(q[i], q[i + 1]).map(r2)); return n; }); }
  else { [o.x, o.y] = f(it.x, it.y); o.w = it.w * m.s; o.h = it.h * m.s; o.rot = (it.rot || 0) + m.rot; if (it.size) o.size = it.size * m.s; if (it.q) o.q = it.q * m.s; if (it.e) o.e = it.e.map(([r, ...q]) => { const n = [r * m.s]; for (let i = 0; i < q.length; i += 2) n.push(...f(q[i], q[i + 1]).map(r2)); return n; }); }
  if (it.cl) { const [x, y] = f(it.cl.x, it.cl.y); o.cl = { ...it.cl, x: r2(x), y: r2(y), w: it.cl.w * m.s, h: it.cl.h * m.s, rot: (it.cl.rot || 0) + m.rot }; }
  return o;
}

// Fit everything on a page to the other shape. A page shrunk this way grows back if it is switched again.
export function reshape(items, meta, land, now) {
  const from = size(meta), to = size({ land }), list = Object.values(items).filter(i => !i.d); if (!list.length) return { items, fit: 0 };
  const map = s => ({ cx: 0, cy: 0, s, rot: 0, dx: (to[0] - from[0] * s) / 2, dy: (to[1] - from[1] * s) / 2 }), big = map(1.4);
  const grow = meta.fit && list.every(i => { const b = bounds(transform(i, big)); return b[0] > -20 && b[1] > -20 && b[2] < to[0] + 20 && b[3] < to[1] + 20; }), m = grow ? big : map(1 / 1.4), out = { ...items };
  for (const i of list) out[i.id] = { ...transform(i, m), u: now(i.u || 0) };
  return { items: out, fit: grow ? 0 : 1 };
}
