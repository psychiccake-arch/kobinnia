// Fonts she adds herself. Kept on her devices and in her Drive, never in the app's public code.
import * as db from './store.js';
import { uid } from './merge.js';
export const BUILT_IN = ['Nunito', 'Patrick Hand', 'Caveat', 'Lora', 'Pacifico'];
const mine = new Map();
export const list = () => [...BUILT_IN.map(n => ({ family: n, name: n })), ...[...mine.values()].filter(f => !f.del).sort((a, b) => a.name.localeCompare(b.name))];
export const nameOf = family => mine.get(family)?.name || (BUILT_IN.includes(family) ? family : 'Font');
async function use(d) {
  const family = 'kf-' + d.id, old = mine.get(family);
  if (!old) document.fonts.add(await new FontFace(family, `url(${d.src})`).load());
  mine.set(family, { family, name: d.name, id: d.id, del: d.del || old?.del });
  db.bus.dispatchEvent(new Event('fonts')); return family;
}
export const init = async () => { for (const d of await db.fonts()) await use(d).catch(() => {}); };
db.bus.addEventListener('remote', e => { if (e.detail.data.jid === 'fonts') use(e.detail.data).catch(() => {}); });
export async function add(file) {
  if (/\.zip$/i.test(file.name)) throw new Error('That is a zip file. Open it first (on iPad, tap it in the Files app), then pick the .ttf or .otf inside.');
  if (file.size > 10e6) throw new Error('That font is over 10 MB, which is too big to sync.');
  const src = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error("That file couldn't be read.")); r.readAsDataURL(file); });
  const name = file.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').replace(/ ?regular$/i, '').trim().slice(0, 50) || 'My font', d = { id: uid(), jid: 'fonts', name, src }; let family;
  try { family = await use(d); } catch { throw new Error(`"${file.name}" isn't a font this app can use. Pick a .ttf, .otf, .woff or .woff2 file.`); }
  await db.save('a_' + d.id, d); return family;
}
// Hides it from the list. The font itself stays, so pages already using it keep their look.
export async function hide(family) { const f = mine.get(family), d = await db.get('a_' + f.id); await db.save('a_' + f.id, { ...d, del: true }); f.del = true; }
