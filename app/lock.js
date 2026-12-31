// Passcodes for journals. This keeps casual eyes out of the app. The pages in Google Drive are not scrambled.
import * as db from './store.js';
import { now } from './merge.js';
import { el, btn, sheet, toast } from './ui.js';
const open = new Map(); // journals opened with their code, until the app has been away for a while
const hash = async (code, salt) => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']), b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, k, 256); return [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''); };
export const locked = j => !!j?.lock && open.get(j.id) !== j.lock.h;
export const forget = () => open.clear();
const digits = (label, go) => el('input', { type: 'password', class: 'wide', inputMode: 'numeric', autocomplete: 'off', 'aria-label': label, placeholder: label, maxLength: 20, onkeydown: e => { if (e.key === 'Enter') go(); } });
export function unlock(j) { // true once the right code is in
  if (!locked(j)) return Promise.resolve(true);
  return new Promise(done => {
    let ok = false, wrong = 0; const err = el('p', { class: 'err', role: 'alert' }), go = async () => {
      if (b.disabled) return; const v = box.value.replace(/\D/g, ''); if (!v) return; b.disabled = true; err.textContent = ''; const h = await hash(v, j.lock.s); if (h === j.lock.h || h === j.lock.r) { ok = true; open.set(j.id, j.lock.h); return d.close(); }
      wrong++; box.value = ''; err.textContent = wrong > 2 ? 'Still not right. You can also type the 10-digit recovery number you wrote down.' : 'That is not the passcode.'; setTimeout(() => { b.disabled = false; box.focus(); }, wrong > 4 ? 5000 : 300);
    }, box = digits('Passcode', () => go()), b = btn('Open', () => go(), { class: 'primary' });
    const d = sheet(j.title || 'Locked journal', box, err, el('footer', {}, b)); d.classList.add('small'); d.addEventListener('close', () => done(ok)); box.focus();
  });
}
const put = async (j, lock) => { const c = await db.get('j_' + j.id); await db.save('j_' + j.id, { ...c, lock, u: now(c.u) }); };
export function setLock(j, after) {
  const err = el('p', { class: 'err', role: 'alert' }), one = digits('New passcode', () => two.focus()), two = digits('Same passcode again', () => save());
  const save = async () => {
    const v = one.value; if (!/^\d{4,}$/.test(v)) return err.textContent = 'Use at least 4 numbers.'; if (v !== two.value) return err.textContent = 'The two passcodes are different.';
    const s = [...crypto.getRandomValues(new Uint8Array(12))].map(n => n.toString(36)).join(''), r = [...crypto.getRandomValues(new Uint8Array(10))].map(n => n % 10).join(''), lock = { s, h: await hash(v, s), r: await hash(r, s) }; await put(j, lock); open.set(j.id, lock.h);
    d.querySelector('.body').replaceChildren(el('p', {}, 'The passcode is on. If it is ever forgotten, this number opens the journal instead. It is only shown now, so write it down somewhere safe.'), el('p', { class: 'code' }, r.slice(0, 5) + ' ' + r.slice(5)), el('footer', {}, btn('I wrote it down', () => d.close(), { class: 'primary' })));
  };
  const d = sheet(j.lock ? 'Change passcode' : 'Add a passcode', el('p', {}, 'This keeps people from opening the journal in Kobinnia. The pages are still readable in the Google Drive account.'), el('div', { class: 'form' }, one, two), err, el('footer', {}, j.lock && btn('Remove passcode', async () => { await put(j, null); d.close(); toast('Passcode removed'); }, { class: 'danger' }), btn('Save passcode', save, { class: 'primary' }))); d.classList.add('small'); d.addEventListener('close', after); one.focus();
}
