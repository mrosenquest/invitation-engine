// The list on a video game night: what the host could use, and what guests are bringing. The pages for it are in src/deck.js.
// Nothing here emails anyone, and taking something off can be undone.
import { gaming } from './util.js';
import { all, one, run } from './db.js';
import { GEAR, deckView } from './deck.js';

export const planView = deckView;
const MOST_ITEMS = 80, MOST_EACH = 20;
export const PLAN_SAID = { added: "It's on the page for everyone to see.", edited: 'Changed.', in: "You're down for it.", out: 'Taken back. No explaining to do.', stale: "Somebody changed this while you were typing, so yours wasn't saved. Here's how it stands now.", off: 'Taken off. It can be put back.', back: "It's back on.", lots: "That's as much as one list can hold. Take something off first." };

export async function loadPlan(db, ev) {
  ev.items = await all(db, 'SELECT * FROM items WHERE event_id = ? ORDER BY id', ev.id);
  const people = await all(db, 'SELECT p.* FROM item_people p JOIN items i ON i.id = p.item_id WHERE i.event_id = ? ORDER BY p.at', ev.id);
  for (const x of ev.items) x.people = people.filter((y) => y.item_id === x.id);
}
// The list as one person sees it. A name only shows if that guest is on the guest list. The host sees them all.
export function planFor(ev, s, { g, host } = {}) {
  if (!gaming(ev.details)) return null;
  const boss = ev.owner_name || s.host, act = !!(host || (g && g.status !== 'no')) && !ev.cancelled && !ev.over, who = new Map(ev.guests.map((x) => [x.id, x]));
  const name = (x) => x && (host || (ev.show_names && x.listed) || x.id === g?.id) ? x.name : '';
  const items = ev.items.filter((i) => Object.hasOwn(GEAR, i.kind)).map((i) => {
    const people = i.people.filter((p) => who.has(p.guest_id)).map((p) => { const x = who.get(p.guest_id); return { name: name(x), plus: x.plus_ones, maybe: x.status === 'maybe', me: x.id === g?.id }; }), own = host ? !!i.host : !!g && i.by === g.id;
    return { id: i.id, kind: i.kind, title: i.title, note: i.note, state: i.state, rev: i.rev, ask: !!i.host, by: i.host ? boss : name(who.get(i.by)), maybe: who.get(i.by)?.status === 'maybe', people, in: !!g && i.people.some((p) => p.guest_id === g.id), own, edit: act && (host || own) };
  });
  return { items, games: true, act, host: !!host, boss };
}
// For invites, and for other engines. Before someone replies they see what the host asked for, and nothing at all if the address is hidden.
export function publicPlan(ev, s, replied) {
  const p = planFor(ev, s); if (!p || (!replied && ev.hide_location)) return [];
  return p.items.filter((i) => i.state !== 'off' && (replied || i.ask)).map(({ kind, title, state, ask, note, by, maybe, people }) => replied ? { kind, title, state, ask, note, by, maybe, people: people.map(({ name, plus, maybe }) => ({ name, plus, maybe })) } : { kind, title, state, ask });
}

const text = (v, max) => (typeof v === 'string' ? v : '').replace(/[\0\x08\x0b\x0c\x7f]/g, '').trim().slice(0, max), line = (v, max) => text(v, max * 2).replace(/\s+/g, ' ').slice(0, max);
// One door for everybody. `g` is the guest doing it, or nothing when it's the host. Returns what to say and which thing it's about.
export async function change(db, ev, f, g) {
  const host = !g, act = f.get('do'), title = line(f.get('title'), 100), note = text(f.get('note'), 500); if (ev.cancelled || ev.over || !gaming(ev.details) || (g && g.status === 'no')) return {};
  if (act === 'add') {
    const kind = f.get('kind'); if (typeof kind !== 'string' || !Object.hasOwn(GEAR, kind) || !title) return {};
    if (ev.items.length >= MOST_ITEMS || (g && ev.items.filter((x) => x.by === g.id).length >= MOST_EACH)) return { said: 'lots' };
    const row = await one(db, "INSERT INTO items (event_id, kind, title, note, state, host, by, created) VALUES (?,?,?,?,'set',?,?,?) RETURNING id", ev.id, kind, title, note, host ? 1 : 0, g ? g.id : null, Date.now());
    return { said: 'added', id: row.id };
  }
  const i = ev.items.find((x) => x.id === +f.get('item')); if (!i || !Object.hasOwn(GEAR, i.kind)) return {};
  const id = i.id, own = host || i.by === g.id;
  if (act === 'back') { if (i.state !== 'off' || !own || (g && i.off === 'h')) return {}; await run(db, "UPDATE items SET state = 'set', off = '', rev = rev + 1 WHERE id = ?", id); return { said: 'back', id }; }
  if (i.state === 'off') return { said: 'stale', id };
  // Only what the host asked for can be taken on, and only by a guest.
  if (act === 'in') { if (host || !i.host) return {}; await run(db, 'INSERT INTO item_people (item_id, guest_id, at) VALUES (?,?,?) ON CONFLICT DO NOTHING', id, g.id, Date.now()); return { said: 'in', id }; }
  if (act === 'out') { if (host) return {}; await run(db, 'DELETE FROM item_people WHERE item_id = ? AND guest_id = ?', id, g.id); return { said: 'out', id }; }
  if (!own) return {};
  if (act === 'off') { await run(db, "UPDATE items SET was = state, state = 'off', off = ?, rev = rev + 1 WHERE id = ?", host ? 'h' : 'g', id); return { said: 'off', id }; }
  if (act === 'edit' && title) { const got = await run(db, 'UPDATE items SET title = ?, note = ?, rev = rev + 1 WHERE id = ? AND rev = ?', title, note, id, +f.get('rev')); return { said: got.meta.changes ? 'edited' : 'stale', id }; }
  return {};
}
// Anyone who can't make it lets go of what they'd taken on, and what they were bringing comes off the list.
export const letGo = (db, ev) => db.batch([
  db.prepare("UPDATE items SET was = state, state = 'off', off = 'g', rev = rev + 1 WHERE event_id = ?1 AND state <> 'off' AND by IN (SELECT id FROM guests WHERE event_id = ?1 AND status = 'no')").bind(ev.id),
  db.prepare("DELETE FROM item_people WHERE guest_id IN (SELECT id FROM guests WHERE event_id = ? AND status = 'no')").bind(ev.id)]);
// Before a guest is deleted. What they were bringing goes too.
export const forgetPlanOf = async (db, ids) => { for (const id of ids) await run(db, 'DELETE FROM items WHERE by = ?', id); };
export const purgePlan = (db, id) => [db.prepare('DELETE FROM item_people WHERE item_id IN (SELECT id FROM items WHERE event_id = ?)').bind(id), db.prepare("UPDATE items SET note = '' WHERE event_id = ? AND host = 0").bind(id)];
