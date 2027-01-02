// Templates a host makes for themselves. Each one has the same shape as the built-in ones in templates.js, so whatever can read one
// can read the other. Only what's listed in clean() gets in. A date, an address, directions, a price, a link and anything about a
// guest all belong to one night. Stairs and animals belong to the host's own place. None of them are kept here, and a field added to
// events later stays out until somebody adds it to the list on purpose.
import { rid, details, DETAILS } from './util.js';
import { plain } from './punctuation.js';
import { all, one, run } from './db.js';
import { SCENES, sceneFits } from './templates.js';

// What the address calls one: "my_" and its key, so it can never be mixed up with a built-in one.
export const MINE = /^my_[a-z0-9]{10}$/, MOST_KEPT = 40;
// Which answers a template can hold. At home, stairs and animals come from "Your place". Out somewhere, access is part of the plan.
const HOLDS = { in: ['space', 'flow', 'food', 'drinks', 'bring'], out: ['space', 'flow', 'food', 'drinks', 'access', 'bring', 'meet', 'after'] };
export const holds = (out) => DETAILS.map(([k]) => k).filter((k) => HOLDS[out ? 'out' : 'in'].includes(k));
// Other things worth keeping from one night to the next, checked by details() like everything else.
const KEEPS = { in: ['rules', 'scene', 'spots', 'tvs', 'consoles', 'systems', 'games', 'gear'], out: ['rules', 'scene', 'spots', 'tickets', 'tix', 'trip', 'style', 'solo'] };

const text = (v, max) => String(v ?? '').trim().slice(0, max), line = (v, max) => text(String(v ?? '').replace(/\s+/g, ' '), max);
const num = (v, lo, hi, or) => Number.isFinite(+v) && +v ? Math.min(hi, Math.max(lo, +v)) : or;
// Kept with keyboard quotes, like the built-in ones, so the same answer never shows up twice. Pages set them properly either way.
const answers = (v) => [...new Set((Array.isArray(v) ? v : String(v ?? '').split('\n')).map((x) => line(plain(x), 500)).filter(Boolean))].slice(0, 24);
export function clean(x = {}) {
  const out = x.out ? 1 : 0, side = out ? 'out' : 'in', can = holds(out), set = details(Object.fromEntries(KEEPS[side].map((k) => [k, String(x[k] ?? x.set?.[k] ?? '')])));
  const sort = (from, not = {}) => Object.fromEntries(can.map((k) => [k, answers(from?.[k]).filter((a) => !not[k]?.includes(a))]).filter(([, a]) => a.length)), d = sort(x.d);
  const { rules = '', scene = '', tickets = '', trip = '', style = '', ...rest } = set, fits = SCENES.some((s) => s[0] === scene && sceneFits(s, out));
  return { name: line(x.name, 100), line: line(x.line, 120), vibe: line(x.vibe, 160), about: text(x.about, 3000), theme: line(x.theme, 20), scene: fits ? scene : out ? 'stage' : 'cards',
    hours: num(x.hours, 0.5, 72, 3), min: num(x.min, 0, 500, 0), plus: x.plus ? 1 : 0, names: x.names ?? 1 ? 1 : 0, pass: x.pass ? 1 : 0, repeat: trip ? '' : line(x.repeat, 10), rules, d, more: sort(x.more, d), set: rest,
    ...(out && { out, tickets }), ...(trip && { trip, style, plan: (Array.isArray(x.plan) ? x.plan : []).filter((p) => p[0] === 'job' || p[0] === 'do').map(([k, t]) => [k, line(t, 100)]).filter(([, t]) => t).slice(0, 24) }) };
}
// From an event that's already happened, or from the builder's own form, which is the same form with the parts about one night left out.
// Only what the host put on a trip's plan comes along. What guests added was theirs.
export const fromEvent = (e, more = {}) => clean({ ...Object.fromEntries(Object.entries(e.details || {}).filter(([k]) => KEEPS.in.includes(k) || KEEPS.out.includes(k))), out: e.details?.out, d: e.details, name: e.title, vibe: e.vibe, about: e.description, theme: e.theme,
  hours: e.hours, min: e.min_people, plus: e.plus_ones, names: e.show_names, pass: e.shareable, repeat: e.repeat, plan: (e.items || []).filter((i) => i.host && i.state !== 'off').map((i) => [i.kind, i.title]), ...more });
// What the builder adds to that form: a line for the card, answers to offer without picking them, and how a trip's plan starts.
export const fromForm = (e, f) => { const all_ = (k) => answers(f.get(k)); return fromEvent(e, { line: f.get('line'), more: Object.fromEntries(holds(e.details.out).map((k) => [k, all_('m_' + k)])), plan: [...all_('plan_job').map((t) => ['job', t]), ...all_('plan_do').map((t) => ['do', t])] }); };

/* ---------- keeping them ----------
   owner is '' for whoever runs the site, or a friend's email. Every query here names the owner, so nobody can open anybody else's. */
const open = (r) => { try { return r && { ...clean(JSON.parse(r.data)), key: 'my_' + r.k }; } catch { return null; } }, bare = (key) => String(key).slice(3);
export const shelf = async (db, owner) => (await all(db, 'SELECT * FROM templates WHERE owner = ? ORDER BY changed DESC, k LIMIT ?', owner || '', MOST_KEPT)).map(open).filter(Boolean);
export const mine = async (db, owner, key) => MINE.test(key) ? open(await one(db, 'SELECT * FROM templates WHERE owner = ? AND k = ?', owner || '', bare(key))) : null;
// The count is part of the insert, so two taps at once can't go over.
export async function keep(db, owner, t, now = Date.now()) {
  const k = rid(10), r = await run(db, 'INSERT INTO templates (k, owner, data, created, changed) SELECT ?1, ?2, ?3, ?4, ?4 WHERE (SELECT COUNT(*) FROM templates WHERE owner = ?2) < ?5', k, owner || '', JSON.stringify(t), now, MOST_KEPT);
  return r.meta.changes ? 'my_' + k : null;
}
export const rewrite = (db, owner, key, t) => run(db, 'UPDATE templates SET data = ?, changed = ? WHERE owner = ? AND k = ?', JSON.stringify(t), Date.now(), owner || '', bare(key));
export const toss = (db, owner, key) => run(db, 'DELETE FROM templates WHERE owner = ? AND k = ?', owner || '', bare(key));
