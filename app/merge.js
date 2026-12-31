// Conflict-free merging. Every item on a page carries its own edit time `u`,
// so two devices can edit the same page and both sets of changes survive.
let last = 0;
export const now = (after = 0) => (last = Math.max(Date.now(), last + 1, after + 1));
export const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20);

const newer = (a, b) => {
  if (!a) return b;
  if (!b) return a;
  if (a.u !== b.u) return a.u > b.u ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
};

export function merge(name, a, b) {
  if (!a) return b;
  if (!b) return a;
  if (name[0] === 'a') return b.del ? b : a; // pictures and fonts never change, fonts can be hidden
  if (name[0] === 'j') return newer(a, b);
  const items = { ...a.items };
  for (const id in b.items) items[id] = newer(items[id], b.items[id]);
  return { id: a.id, jid: a.jid, meta: newer(a.meta, b.meta), items };
}
