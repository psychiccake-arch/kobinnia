// Voice notes. iPads and Android tablets record in different formats that the other may not play,
// so the sound is kept as plain samples, squeezed 4 to 1 (IMA ADPCM), and turned into a WAV file to play it.
import * as db from './store.js';
import { uid } from './merge.js';
import { el, btn, icon, sheet, toast } from './ui.js';
export const RATE = 22050, LIMIT = 180;
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], MOVE = [-1, -1, -1, -1, 2, 4, 6, 8];
const next = (s, code) => { const q = STEP[s.i]; let d = q >> 3; if (code & 4) d += q; if (code & 2) d += q >> 1; if (code & 1) d += q >> 2; s.v = Math.max(-32768, Math.min(32767, s.v + (code & 8 ? -d : d))); s.i = Math.max(0, Math.min(88, s.i + MOVE[code & 7])); return s.v; };
export function squeeze(f) { // samples from -1 to 1
  const s = { v: 0, i: 0 }, out = new Uint8Array(Math.ceil(f.length / 2));
  for (let k = 0; k < f.length; k++) { const q = STEP[s.i]; let d = Math.round(Math.max(-1, Math.min(1, f[k])) * 32767) - s.v, c = 0; if (d < 0) { c = 8; d = -d; } if (d >= q) { c |= 4; d -= q; } if (d >= q >> 1) { c |= 2; d -= q >> 1; } if (d >= q >> 2) c |= 1; next(s, c); out[k >> 1] |= k % 2 ? c << 4 : c; }
  return out;
}
export function unsqueeze(b, n) { const s = { v: 0, i: 0 }, out = new Int16Array(n); for (let k = 0; k < n; k++) out[k] = next(s, k % 2 ? b[k >> 1] >> 4 : b[k >> 1] & 15); return out; }
const to64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }, from64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export function wav(a) {
  const pcm = unsqueeze(from64(a.voice), a.n), h = new DataView(new ArrayBuffer(44)), str = (at, s) => [...s].forEach((c, i) => h.setUint8(at + i, c.charCodeAt(0))), size = pcm.length * 2;
  str(0, 'RIFF'); h.setUint32(4, 36 + size, true); str(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, a.rate, true); h.setUint32(28, a.rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); str(36, 'data'); h.setUint32(40, size, true);
  return new Blob([h, pcm], { type: 'audio/wav' });
}

// Everything the microphone gave, as one mono clip at RATE, brought up to a comfortable volume.
async function tidy(parts, rate) {
  const n = parts.reduce((t, p) => t + p.length, 0), out = Math.floor(n / rate * RATE); if (out < RATE * .4) return null;
  const o = new OfflineAudioContext(1, out, RATE), b = o.createBuffer(1, n, rate), c = b.getChannelData(0); let at = 0; for (const p of parts) { c.set(p, at); at += p.length; }
  const s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start(); const f = (await o.startRendering()).getChannelData(0).slice(); let top = 0; for (const v of f) top = Math.max(top, Math.abs(v));
  if (top < .0005) return null; const k = Math.min(6, .92 / top); for (let i = 0; i < f.length; i++) f[i] *= k; return f;
}
const peaks = (f, n = 34) => { const q = Math.floor(f.length / n), l = [...Array(n)].map((_, i) => { let t = 0; for (let k = i * q; k < (i + 1) * q; k++) t += f[k] * f[k]; return Math.sqrt(t / q); }), top = Math.max(...l, .001); return l.map(v => Math.round(Math.max(.08, v / top) * 100) / 100); };

const why = e => e?.name === 'NotAllowedError' ? 'The microphone is turned off for Kobinnia. Allow it in this device\'s settings, then try again.' : e?.name === 'NotFoundError' ? 'No microphone was found on this device.' : "The microphone wouldn't start. Close other apps that use it, then try again.";
// add(details) puts the finished note on the page.
export function record(add) {
  stop(); let mic = null, clip = null, timer = 0, added = false, shut = false, turn = 0; const time = el('p', { class: 'vtime', role: 'timer' }, '0:00'), bars = el('canvas', { width: 640, height: 120, class: 'vbars', 'aria-hidden': 'true' }), say = el('p', { class: 'hint', 'aria-live': 'polite' }), foot = el('footer', {}), extra = el('div'), g = bars.getContext('2d'), loud = [];
  const wave = l => { g.clearRect(0, 0, 640, 120); g.fillStyle = '#4d8f6b'; l.forEach((v, i) => { const h = Math.max(4, v * 112); g.fillRect(i * 640 / l.length, 60 - h / 2, 640 / l.length * .6, h); }); };
  const ready = msg => { clip = null; loud.length = 0; time.textContent = '0:00'; g.clearRect(0, 0, 640, 120); say.textContent = msg || 'Up to 3 minutes. It goes on the page as a little button you can tap to listen.'; extra.replaceChildren(); foot.replaceChildren(btn('Start recording', start, { class: 'primary' })); };
  const start = async () => {
    const me = ++turn; foot.replaceChildren(btn('Starting…', () => {}, { disabled: true })); let ctx, stream;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); // both have to begin inside the tap on an iPad
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); await ctx.audioWorklet.addModule(new URL('mic.js', import.meta.url)); if (ctx.state !== 'running') await ctx.resume();
    } catch (e) { stream?.getTracks().forEach(t => t.stop()); ctx?.close(); if (!shut && me === turn) ready(why(e)); return; }
    if (shut || me !== turn) { stream.getTracks().forEach(t => t.stop()); return ctx.close(); }
    const node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' }), src = ctx.createMediaStreamSource(stream), m = mic = { ctx, stream, node, src, parts: [], got: 0, lock: null };
    node.port.onmessage = ({ data }) => { if (data === 'end') return m.end?.(); m.parts.push(data); m.got += data.length; let t = 0; for (const v of data) t += v * v; loud.push(Math.min(1, Math.sqrt(t / Math.max(1, data.length)) * 5)); if (loud.length > 64) loud.shift(); wave([...Array(64 - loud.length).fill(0), ...loud]); time.textContent = clock(m.got / ctx.sampleRate); if (m.got / ctx.sampleRate >= LIMIT) finish(); };
    src.connect(node); node.connect(ctx.destination); stream.getTracks()[0].onended = finish; navigator.wakeLock?.request('screen').then(l => m.off ? l.release() : m.lock = l, () => {});
    say.textContent = 'Recording…'; foot.replaceChildren(btn('Stop', finish, { class: 'primary' })); foot.firstChild.focus();
  };
  const release = m => { m.off = true; m.stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); m.src.disconnect(); m.node.disconnect(); m.ctx.close().catch(() => {}); m.lock?.release().catch(() => {}); };
  const finish = async () => {
    const m = mic; if (!m) return; mic = null; foot.replaceChildren(); say.textContent = 'One moment…';
    await new Promise(r => { m.end = r; m.node.port.postMessage('end'); setTimeout(r, 400); }); const rate = m.ctx.sampleRate; release(m); let f = null; try { f = await tidy(m.parts, rate); } catch {}
    if (!f) { if (!shut) ready('Nothing was heard. Check the microphone, then try again.'); return; }
    clip = { f, sec: f.length / RATE, pk: peaks(f) }; clip.a = { voice: to64(squeeze(f)), n: f.length, rate: RATE }; if (shut) return offer(); wave(clip.pk); time.textContent = clock(clip.sec); say.textContent = 'Listen first, or add it to the page.';
    const name = el('input', { type: 'text', class: 'wide', maxLength: 40, placeholder: 'Name (optional)', 'aria-label': 'Name (optional)' }), sound = new Audio(URL.createObjectURL(wav(clip.a))), hear = btn('Listen', () => sound.paused ? sound.play().catch(() => {}) : sound.pause()); clip.sound = sound; clip.name = () => name.value.trim();
    sound.onplay = () => { hear.textContent = 'Pause'; }; sound.onpause = () => { hear.textContent = 'Listen'; }; extra.replaceChildren(name); foot.replaceChildren(btn('Record again', () => { quiet(); ready(); start(); }), hear, btn('Add to page', async () => { await put(); d.close(); }, { class: 'primary' }));
  };
  const quiet = () => { if (clip?.sound) { clip.sound.pause(); URL.revokeObjectURL(clip.sound.src); } };
  const put = async () => { if (added) return; added = true; const c = clip, id = uid(); await db.save('a_' + id, { id, ...c.a }); added = add({ t: 'v', asset: id, sec: Math.round(c.sec * 10) / 10, pk: c.pk, name: c.name?.() || '', c: '#c9dfcf', w: 320, h: 84 }) !== false; if (!added) toast('Open a page first, then add the recording.', 'Add it', put, 60000); };
  const offer = () => { if (clip && !added) toast('That recording was not added.', 'Add it', put, 15000); };
  const away = () => { if (document.hidden) { finish(); clip?.sound?.pause(); } };
  const d = sheet('Voice note', time, bars, say, extra, foot); d.classList.add('small'); document.addEventListener('visibilitychange', away); d.addEventListener('close', () => { shut = true; turn++; document.removeEventListener('visibilitychange', away); quiet(); if (mic) finish(); else offer(); }); ready();
}

// ---------- listening ----------
let now = null;
export function stop() { if (!now) return; const n = now; now = null; n.sound.pause(); if (n.sound.src) URL.revokeObjectURL(n.sound.src); n.bar.remove(); }
export const playing = () => now?.id;
export async function play(it) {
  if (now?.id === it.id) return now.sound.paused ? now.sound.play().catch(() => {}) : now.sound.pause(); stop();
  const sound = new Audio(), n = now = { id: it.id, sound }, label = it.name || 'Voice note', time = el('span', { class: 'vt' }, clock(it.sec)), seek = el('input', { type: 'range', min: 0, max: it.sec, step: .1, value: 0, 'aria-label': 'Place in the recording', oninput: e => { sound.currentTime = +e.target.value; } }), go = btn('Play', () => play(it), { icon: 'play' });
  const show = on => { go.replaceChildren(icon(on ? 'pause' : 'play')); go.title = on ? 'Pause' : 'Play'; go.setAttribute('aria-label', go.title); };
  const keep = async () => { const a = await db.get('a_' + it.asset), file = new File([wav(a)], (label.replace(/[^\w ,-]/g, '').trim() || 'Voice note') + '.wav', { type: 'audio/wav' }), l = el('a', { href: URL.createObjectURL(file), download: file.name }); l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 9999); };
  n.bar = el('div', { class: 'player', role: 'group', 'aria-label': label }, go, el('div', {}, el('b', {}, label), seek), time, btn('Save a copy', keep, { icon: 'download' }), btn('Stop', stop, { icon: 'close' })); document.body.append(n.bar);
  sound.ontimeupdate = () => { seek.value = sound.currentTime; time.textContent = `${clock(sound.currentTime)} / ${clock(it.sec)}`; }; sound.onplay = () => show(true); sound.onpause = () => show(false); sound.onended = () => { show(false); setTimeout(() => { if (now === n && sound.ended) stop(); }, 4000); };
  const a = await db.get('a_' + it.asset); if (now !== n) return; if (!a?.voice) { stop(); return toast('This recording is still on its way from your other device. Try again once it says Synced.'); }
  sound.src = URL.createObjectURL(wav(a)); sound.play().catch(() => {}); // if the device wants another tap, the play button is right there
}
document.addEventListener('visibilitychange', () => { if (document.hidden) now?.sound.pause(); });

// ---------- on the page ----------
export const button = it => { const k = it.h / 84; return { x: -it.w / 2 + 44 * k, y: 0, r: 28 * k }; };
export function drawVoice(g, it) { // already moved to its middle and turned
  const k = it.h / 84, w = it.w / k; g.scale(k, k); g.fillStyle = it.c; g.beginPath(); g.roundRect(-w / 2, -42, w, 84, 42); g.fill(); g.strokeStyle = 'rgba(25,45,45,.22)'; g.lineWidth = 2; g.stroke();
  const x = -w / 2 + 44; g.fillStyle = '#1f4d4a'; g.beginPath(); g.arc(x, 0, 28, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 8, -13); g.lineTo(x + 14, 0); g.lineTo(x - 8, 13); g.closePath(); g.fill();
  const c = [1, 3, 5].map(i => parseInt(it.c.slice(i, i + 2), 16)), ink = c[0] * .3 + c[1] * .59 + c[2] * .11 < 130 ? '#fff' : '#20302f', l = -w / 2 + 86, room = w - 112; g.fillStyle = ink; g.textBaseline = 'alphabetic'; g.font = '700 20px Nunito'; let s = it.name || 'Voice note'; if (g.measureText(s).width > room - 46) { while (s.length > 1 && g.measureText(s + '…').width > room - 46) s = s.slice(0, -1); s = s.trimEnd() + '…'; } g.fillText(s, l, -9);
  g.font = '400 17px Nunito'; g.textAlign = 'right'; g.fillText(clock(it.sec), l + room, -9); g.textAlign = 'left'; g.globalAlpha *= .6; const q = room / it.pk.length; it.pk.forEach((v, i) => g.fillRect(l + i * q, 14 - v * 13, q * .55, v * 26));
}
