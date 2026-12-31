// The first-time walkthrough. Shown once per device, and any time from "How to use Kobinnia".
import { W, H } from './templates.js';
import { drawPage } from './draw.js';
import { drawCurl } from './curl.js';
import { el, btn, icon, sheet } from './ui.js';
export const seen = () => !!localStorage.getItem('tour');
export function tour(ed) {
  const now = new Date(), S = .2, k = S * 2, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pageArt = (m, accent) => { const c = el('canvas', { width: W * k, height: H * k }), g = c.getContext('2d'); g.scale(k, k); drawPage(g, { meta: { tpl: 'month', paper: 'White', accent, opt: { y: now.getFullYear(), m, d: 1 } }, items: {} }); return c; };
  const a = pageArt(now.getMonth(), '#d9694f'), b = pageArt((now.getMonth() + 1) % 12, '#3b82a0');
  // A small page with a pretend finger, drawn from t = 0 to 1 over and over.
  const demo = (label, fn) => { const c = el('canvas', { width: 300 * 2, height: 316 * 2, class: 'demo', role: 'img', 'aria-label': label }), g = c.getContext('2d'); c.play = t => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, 100, 28); g.save(); g.shadowColor = 'rgba(20,50,48,.3)'; g.shadowBlur = 16; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.restore(); fn(g, t); }; return c; };
  const finger = (g, x, y, down) => { g.save(); g.fillStyle = `rgba(31,77,74,${down ? .55 : .25})`; g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(x, y, down ? 58 : 74, 0, 7); g.fill(); g.stroke(); g.restore(); };
  const ease = (t, from, to) => { t = Math.min(1, Math.max(0, (t - from) / (to - from))); return t * t * (3 - 2 * t); };
  const turnDemo = demo('A finger drags the bottom corner and the page turns', (g, t) => { const q = ease(t, .15, .6), z = ease(t, .6, .8), x = W - 40 - q * 620; drawCurl(g, a, b, '#fff', z ? [W - 620 + (-2 * W + 620) * z, H - 190 * (1 - z)] : [W - q * 620, H - q * 190]); if (t < .62) finger(g, x, H - 40 - q * 190, t > .1); });
  const tapDemo = demo('A finger taps the bottom corner and arrows appear', (g, t) => { g.drawImage(a, 0, 0, W, H); const on = ease(t, .3, .38) * (1 - ease(t, .88, .96)); for (const [x, d] of [[90, 1], [W - 90, -1]]) { g.save(); g.globalAlpha = on; g.fillStyle = '#fff'; g.shadowColor = 'rgba(20,50,48,.4)'; g.shadowBlur = 14; g.beginPath(); g.arc(x, H - 90, 72, 0, 7); g.fill(); g.shadowBlur = 0; g.strokeStyle = '#1f4d4a'; g.lineWidth = 12; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 14 * d, H - 118); g.lineTo(x - 14 * d, H - 90); g.lineTo(x + 14 * d, H - 62); g.stroke(); g.restore(); } if (t < .4) finger(g, W - 60, H - 50, t > .16 && t < .28); });
  const row = (ic, t, d) => el('li', {}, icon(ic), el('div', {}, el('b', {}, t), el('span', {}, d)));
  const choice = el('div', { class: 'menu' }), drawChoice = () => choice.replaceChildren(...[['draw', 'Pencil and finger both write'], ['move', 'Only the pencil writes. A finger moves or turns the page'], ['smudge', 'The pencil draws and a finger smudges']].map(([v, l]) => btn(l, () => { ed.setFinger(v); drawChoice(); }, { on: ed.finger() === v }))); drawChoice();
  const steps = [
    ['Turn the page', 'Drag a bottom corner with your finger, like a real book. The right corner goes forward and the left goes back.', turnDemo],
    ['Or use the arrows', 'Tap a bottom corner with your finger and arrows appear. They hide again on their own, so they stay out of your way.', tapDemo],
    ['How do you want to write?', 'Two fingers always move and zoom the page. You can change this later in the … menu.', choice],
    ['Make it yours', '', el('ul', { class: 'tips' }, row('plus', 'Add a page', 'Calendars, trackers, lists and more'), row('paint', 'Paint', 'Watercolor, oils, chalk, glitter and more'), row('fill', 'Fill', 'Tap inside a shape to color it in. Try the coloring pages too'), row('smudge', 'Smudge', 'Rub anything on the page with a finger'), row('shape', 'Neat lines and shapes', 'Draw a line, circle, square, star or heart and hold still at the end. It tidies itself'), row('text', 'Type', 'Tap where the words should go. Add your own fonts there too'), row('sticker', 'Stickers', 'With packs for every season. Tape and photos are next to them'), row('voice', 'Voice note', 'Record up to 3 minutes and tap it on the page to listen'), row('scrap', 'Scrapbook', 'Patterned paper, ribbon, stamps, clips and seals'), row('select', 'Select', 'Tap something to move, resize or turn it'), row('undo', 'Undo', 'Fixes almost anything'))],
    ['It saves by itself', '', el('ul', { class: 'tips' }, row('cloud', 'Look for Synced', 'Once sync is set up, wait for the cloud to turn green before switching devices'), row('share', 'Share a page', 'Send it to Instagram, Messages or your photos'), row('find', 'Find things', 'Tap a date on a calendar with your finger to open that page. Bookmarks are in the … menu'), row('cal', 'Birthdays and dates', 'Add one once and it shows on every calendar'), row('bin', 'Deleted something?', 'It waits in Recently deleted, next to your journals'), row('more', 'See this again', 'Open the … menu and choose How to use Kobinnia'))]
  ];
  let i = 0, t0 = 0, raf = 0; const body = el('div', { class: 'tour', 'aria-live': 'polite' }), d = sheet('', body); d.classList.add('small');
  const show = n => {
    i = n; t0 = performance.now(); const [h, p, art] = steps[i]; d.querySelector('h2').textContent = h;
    body.replaceChildren(...[p && el('p', {}, p), art, el('footer', {}, i ? btn('Back', () => show(i - 1)) : btn('Skip', () => d.close()), el('small', {}, `${i + 1} of ${steps.length}`), btn(i === steps.length - 1 ? 'Start writing' : 'Next', () => i === steps.length - 1 ? d.close() : show(i + 1), { class: 'primary' }))].filter(Boolean));
    if (still) art.play?.(.5); body.querySelector('.primary').focus({ preventScroll: true });
  };
  const tick = n => { steps[i][2].play?.(Math.max(0, n - t0) / 3600 % 1); raf = requestAnimationFrame(tick); };
  d.addEventListener('close', () => { cancelAnimationFrame(raf); localStorage.setItem('tour', 1); }); show(0); if (!still) raf = requestAnimationFrame(tick);
}
