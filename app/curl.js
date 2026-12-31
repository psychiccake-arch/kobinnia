// Draws a sheet of paper being turned. `P` is where the sheet's bottom-right corner has been pulled to:
// (W, H) is lying flat, (-W, H) is fully turned over the spine on the left.
import { W, H } from './templates.js';
export function drawCurl(g, sheet, under, paper, P) {
  let [px, py] = P; const D = Math.hypot(W, H);
  const d = Math.hypot(px, py - H); if (d > W) { px *= W / d; py = H + (py - H) * W / d; } // paper can't stretch or tear off the spine
  const e = Math.hypot(px, py); if (e > D) { px *= D / e; py *= D / e; }
  g.save(); g.drawImage(under, 0, 0, W, H);
  const len = Math.hypot(W - px, H - py);
  if (len < 1) { g.drawImage(sheet, 0, 0, W, H); return g.restore(); }
  const nx = (W - px) / len, ny = (H - py) / len, mx = (W + px) / 2, my = (H + py) / 2, side = p => (p[0] - mx) * nx + (p[1] - my) * ny;
  const half = s => { const r = [[0, 0], [W, 0], [W, H], [0, H]], o = []; r.forEach((a, i) => { const b = r[(i + 1) % 4], u = side(a) * s, v = side(b) * s; if (u >= 0) o.push(a); if (u * v < 0) { const t = u / (u - v); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
  const trace = pts => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); };
  const shade = (dist, stops) => { const q = g.createLinearGradient(mx, my, mx + nx * dist, my + ny * dist); stops.forEach(([o, a]) => q.addColorStop(o, `rgba(20,35,40,${a})`)); g.fillStyle = q; g.fillRect(-W, -H, 3 * W, 3 * H); };
  const kept = half(-1), gone = half(1), fade = Math.min(1, Math.max(0, (px + W) / (W * .45)));
  if (gone.length > 2) { g.save(); trace(gone); g.clip(); shade(Math.min(170, len * .5), [[0, .34 * fade], [.35, .12 * fade], [1, 0]]); g.restore(); }
  if (kept.length > 2) { g.save(); trace(kept); g.clip(); g.drawImage(sheet, 0, 0, W, H); g.restore(); }
  if (gone.length > 2) {
    const k = mx * nx + my * ny; g.globalAlpha = fade; g.save();
    trace(gone.map(p => { const s = 2 * side(p); return [p[0] - s * nx, p[1] - s * ny]; }));
    g.save(); g.shadowColor = 'rgba(20,35,40,.35)'; g.shadowBlur = 26; g.fillStyle = paper; g.fill(); g.restore(); g.clip();
    g.save(); g.transform(1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny, 2 * k * nx, 2 * k * ny); g.globalAlpha = .1 * fade; g.drawImage(sheet, 0, 0, W, H); g.restore(); // ink showing faintly through
    shade(-len / 2, [[0, .2], [.12, .03], [.3, 0], [.75, .02], [1, .1]]); g.restore();
  }
  g.restore();
}
