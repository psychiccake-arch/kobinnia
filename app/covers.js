const rnd = s => () => (s = Math.imul(s ^ s >>> 15, 2246822507) + 0x6D2B79F5 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
export const COLORS = ['#1f4d4a', '#d9694f', '#e0a63a', '#5a9d78', '#3b82a0', '#7a67b8', '#c2578a', '#3a4256'];
export const PATTERNS = ['leaves', 'dots', 'waves', 'terrazzo', 'arches', 'checks', 'stars', 'plain'];
export const cover = (color, pat, land) => `url("${art(color, pat, land)}")`;
function art(color, pat, land) {
  const r = rnd(7), L = 'rgba(255,255,255,.26)', D = 'rgba(0,0,0,.13)'; let s = '';
  if (pat === 'leaves') for (let i = 0; i < 34; i++) s += `<g transform="translate(${r() * 300} ${r() * 400}) rotate(${r() * 360})"><path fill="${i % 3 ? L : D}" d="M0 0C-26-22-22-56 0-78 22-56 26-22 0 0Z"/><path d="M0 8V-60" stroke="${color}" stroke-width="2"/></g>`;
  if (pat === 'dots') for (let y = 0; y < 14; y++) for (let x = 0; x < 11; x++) s += `<circle cx="${x * 30 + (y % 2) * 15}" cy="${y * 30 + 6}" r="${(x + y) % 3 ? 4 : 8}" fill="${L}"/>`;
  if (pat === 'waves') for (let y = 0; y < 13; y++) s += `<path d="M-20 ${y * 34}q22-28 44 0t44 0 44 0 44 0 44 0 44 0 44 0 44 0" fill="none" stroke="${y % 2 ? L : D}" stroke-width="9"/>`;
  if (pat === 'terrazzo') for (let i = 0; i < 60; i++) { const a = 6 + r() * 15; s += `<path transform="translate(${r() * 300} ${r() * 400}) rotate(${r() * 360})" fill="${[L, D, '#f2b63c', '#f5efe2'][i % 4]}" d="M${-a} 0L0 ${-a * .8} ${a} ${a * .2} ${a * .1} ${a * .7}Z"/>`; }
  if (pat === 'arches') for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) for (let k = 0; k < 3; k++) s += `<path d="M${x * 80 - 5 + k * 12} ${y * 90 + 80}v-34a${35 - k * 12} ${35 - k * 12} 0 0 1 ${70 - k * 24} 0v34" fill="none" stroke="${k % 2 ? D : L}" stroke-width="7"/>`;
  if (pat === 'checks') for (let y = 0; y < 10; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) s += `<rect x="${x * 40 - 10}" y="${y * 40}" width="40" height="40" fill="${y % 2 ? L : D}"/>`;
  if (pat === 'stars') for (let i = 0; i < 46; i++) { const a = 4 + r() * 13; s += `<path transform="translate(${r() * 300} ${r() * 400})" fill="${i % 4 ? L : '#f2d27a'}" d="M0 ${-a}Q0 0 ${a} 0 0 0 0 ${a} 0 0 ${-a} 0 0 0 0 ${-a}Z"/>`; }
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${land ? 1400 : 1000}" height="${land ? 1000 : 1400}" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><rect width="300" height="400" fill="${color}"/>${s}<rect width="16" height="400" fill="rgba(0,0,0,.2)"/></svg>`)}`;
}

export const darkCover = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 115; };
const pics = new Map();
// The background of a cover she draws on: color, pattern and, if wanted, the name plate.
export function drawCover(g, o, redraw, land) {
  const W = land ? 1400 : 1000, H = land ? 1000 : 1400, px = (W - 1000) / 2, py = land ? -45 : 0; g.fillStyle = o.color; g.fillRect(0, 0, W, H);
  const k = o.color + o.pat + !!land; let p = pics.get(k);
  if (!p) { if (pics.size > 40) pics.clear(); p = { img: new Image(), wait: [] }; pics.set(k, p); p.img.onload = () => { p.ok = true; p.wait.forEach(f => f()); p.wait = []; }; p.img.src = art(o.color, o.pat, land); }
  if (p.ok) g.drawImage(p.img, 0, 0, W, H); else if (redraw) p.wait.push(redraw);
  if (!o.title) return;
  g.font = '92px Lora'; const lines = []; let line = '';
  for (let w of o.title.split(/\s+/)) { while (g.measureText(w).width > 640) { let n = w.length - 1; while (n > 1 && g.measureText(w.slice(0, n)).width > 640) n--; if (line) lines.push(line); line = ''; lines.push(w.slice(0, n)); w = w.slice(n); } const t = line ? line + ' ' + w : w; if (g.measureText(t).width > 640) { lines.push(line); line = w; } else line = t; }
  lines.push(line); g.fillStyle = '#fffdf8'; g.beginPath(); g.roundRect(165 + px, 185 + py, 710, lines.length * 112 + 66, 22); g.fill();
  g.fillStyle = '#20302f'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, 520 + px, 274 + py + i * 112));
}
