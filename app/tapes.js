// Extra washi tape patterns. Each draws from x = 0 to L, with y from -h/2 to h/2, over the tape color.
// Never change one that is already out: people have taped things down with it. Add a new one instead.
const LIGHT = 'rgba(255,255,255,.68)', SHADE = 'rgba(30,35,50,.17)';
const each = (L, first, step, fn) => { for (let x = first, i = 0; x < L + step; x += step, i++) fn(x, i); };
const dot = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); };
const fill = (g, c, fn) => { g.fillStyle = c; g.beginPath(); fn(); g.fill(); };
const line = (g, c, w, fn) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); fn(); g.stroke(); };
const spin = (g, x, y, a, fn) => { g.save(); g.translate(x, y); g.rotate(a); fn(); g.restore(); };
const star = (g, x, y, r, a = 0) => { for (let i = 0; i < 10; i++) { const q = a - Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * .45 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * d, y + Math.sin(q) * d); } g.closePath(); };
const leaf = (g, n) => { g.moveTo(0, 0); g.quadraticCurveTo(n * .5, -n * .42, n, 0); g.quadraticCurveTo(n * .5, n * .42, 0, 0); };

export const MORE = {
  plaid(g, L, h) { each(L, 0, h * .8, x => { g.fillStyle = SHADE; g.fillRect(x, -h / 2, h * .3, h); g.fillStyle = LIGHT; g.fillRect(x + h * .5, -h / 2, h * .06, h); }); g.fillStyle = SHADE; g.fillRect(0, -h * .15, L, h * .3); g.fillStyle = LIGHT; g.fillRect(0, -h * .34, L, h * .05); g.fillRect(0, h * .29, L, h * .05); },
  checkers(g, L, h) { const q = h / 4; g.fillStyle = LIGHT; each(L, 0, q, (x, i) => { for (let j = i % 2; j < 4; j += 2) g.fillRect(x, -h / 2 + j * q, q, q); }); },
  zigzag(g, L, h) { [[-.24, LIGHT], [0, SHADE], [.24, LIGHT]].forEach(([o, c]) => line(g, c, h * .09, () => each(L, -h * .2, h * .2, (x, i) => g.lineTo(x, h * o + (i % 2 ? h * .09 : -h * .09))))); },
  lattice(g, L, h) { line(g, LIGHT, h * .045, () => each(L, -h, h * .4, x => { g.moveTo(x, -h / 2); g.lineTo(x + h, h / 2); g.moveTo(x + h, -h / 2); g.lineTo(x, h / 2); })); },
  scallops(g, L, h) { for (const [y, c, o] of [[-.5, LIGHT, 0], [.5, SHADE, .2]]) fill(g, c, () => each(L, h * o, h * .4, x => dot(g, x, h * y, h * .2))); fill(g, LIGHT, () => each(L, h * .2, h * .4, x => dot(g, x, h * .04, h * .045))); },
  stitches(g, L, h) { line(g, LIGHT, h * .06, () => { for (const y of [-.32, .32]) each(L, h * .12, h * .36, x => { g.moveTo(x, h * y); g.lineTo(x + h * .18, h * y); }); each(L, h * .3, h * .45, x => { g.moveTo(x - h * .09, -h * .09); g.lineTo(x + h * .09, h * .09); g.moveTo(x + h * .09, -h * .09); g.lineTo(x - h * .09, h * .09); }); }); },
  bunting(g, L, h) { line(g, LIGHT, h * .05, () => { g.moveTo(0, -h * .3); g.lineTo(L, -h * .3); }); each(L, h * .08, h * .46, (x, i) => fill(g, i % 2 ? SHADE : LIGHT, () => { g.moveTo(x, -h * .28); g.lineTo(x + h * .38, -h * .28); g.lineTo(x + h * .19, h * .24); g.closePath(); })); },
  confetti(g, L, h) { const r = n => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }; each(L, h * .08, h * .15, (x, i) => { const y = h * ([-.32, .08, .34, -.12][i % 4] + r(i) * .1 - .05), c = i % 3 ? LIGHT : SHADE; if (i % 2) fill(g, c, () => dot(g, x, y, h * (.035 + r(i + 50) * .03))); else spin(g, x, y, r(i + 90) * 3, () => { g.fillStyle = c; g.fillRect(-h * .08, -h * .025, h * .16, h * .05); }); }); },
  stars(g, L, h) { each(L, h * .35, h * .62, (x, i) => { fill(g, LIGHT, () => star(g, x, h * (i % 2 ? .12 : -.12), h * .2, i % 2 ? .25 : -.2)); fill(g, SHADE, () => dot(g, x + h * .08, h * (i % 2 ? -.3 : .3), h * .045)); }); },
  moons(g, L, h) { each(L, h * .4, h * .9, x => { fill(g, LIGHT, () => { g.arc(x, 0, h * .25, .9, Math.PI * 2 - .9); g.quadraticCurveTo(x - h * .1, 0, x + Math.cos(.9) * h * .25, Math.sin(.9) * h * .25); }); fill(g, LIGHT, () => { star(g, x + h * .43, -h * .2, h * .08); star(g, x + h * .5, h * .2, h * .06); }); fill(g, SHADE, () => dot(g, x + h * .3, h * .08, h * .035)); }); },
  clouds(g, L, h) { each(L, h * .45, h * .85, (x, i) => { const y = h * (i % 2 ? .1 : -.08), c = [[-.2, .06, .11], [-.06, -.05, .15], [.12, 0, .13], [.23, .08, .09]]; for (const [o, col] of [[h * .05, SHADE], [0, LIGHT.replace('.68', '.95')]]) fill(g, col, () => { for (const [a, b, r] of c) dot(g, x + a * h, y + b * h + o, r * h); g.rect(x - h * .2, y + h * .04 + o, h * .43, h * .13); }); }); },
  flowers(g, L, h) { each(L, h * .36, h * .66, (x, i) => { const y = h * (i % 2 ? .1 : -.1); fill(g, LIGHT, () => { for (let k = 0; k < 5; k++) { const a = k * Math.PI * .4 - Math.PI / 2; dot(g, x + Math.cos(a) * h * .14, y + Math.sin(a) * h * .14, h * .095); } }); fill(g, 'rgba(90,60,20,.5)', () => dot(g, x, y, h * .07)); fill(g, SHADE, () => dot(g, x + h * .33, -y * 2.6, h * .045)); }); },
  leaves(g, L, h) { line(g, LIGHT, h * .04, () => { for (let x = 0; x <= L + 3; x += 3) g.lineTo(x, Math.sin(x / h * 3) * h * .07); }); each(L, h * .1, h * .27, (x, i) => spin(g, x, Math.sin(x / h * 3) * h * .07, i % 2 ? .85 : -.85, () => fill(g, i % 4 < 2 ? LIGHT : SHADE, () => leaf(g, h * .38)))); },
  paws(g, L, h) { each(L, h * .4, h * .72, (x, i) => spin(g, x, h * (i % 2 ? .14 : -.12), i % 2 ? .35 : -.25, () => fill(g, LIGHT, () => { g.ellipse(0, h * .07, h * .125, h * .1, 0, 0, Math.PI * 2); for (const [a, b] of [[-.15, -.04], [-.055, -.12], [.055, -.12], [.15, -.04]]) dot(g, a * h, b * h, h * .048); }))); }
};
