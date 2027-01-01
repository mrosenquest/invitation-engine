// Schema creates itself on first use, so a fresh clone needs no setup commands.
import { loadPlan, publicPlan } from './trips.js';
import { loadCosts, publicEstimate } from './costs.js';
import { rid, validTz, startOf, endOf, details, gaming, DETAILS, REPEATS, validDate, might } from './util.js';
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL, location TEXT NOT NULL,
    hide_location INTEGER NOT NULL, show_names INTEGER NOT NULL, plus_ones INTEGER NOT NULL, min_people INTEGER NOT NULL, hours REAL NOT NULL, tz TEXT NOT NULL, theme TEXT NOT NULL, vibe TEXT NOT NULL DEFAULT '', details TEXT NOT NULL DEFAULT '{}',
    chosen INTEGER, cancelled INTEGER NOT NULL DEFAULT 0, seq INTEGER NOT NULL DEFAULT 0, purged INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS options (id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE, date TEXT NOT NULL, time TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS guests (id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE, token TEXT UNIQUE NOT NULL, name TEXT NOT NULL, email TEXT,
    engine INTEGER NOT NULL DEFAULT 0, status TEXT, plus_ones INTEGER NOT NULL, note TEXT NOT NULL, reminded INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, UNIQUE(event_id, email))`,
  `CREATE TABLE IF NOT EXISTS votes (guest_id INTEGER NOT NULL REFERENCES guests(id) ON DELETE CASCADE, option_id INTEGER NOT NULL REFERENCES options(id) ON DELETE CASCADE, answer TEXT NOT NULL, PRIMARY KEY (guest_id, option_id))`,
  `CREATE TABLE IF NOT EXISTS outbox (id INTEGER PRIMARY KEY, event_id INTEGER REFERENCES events(id) ON DELETE CASCADE, guest_id INTEGER REFERENCES guests(id) ON DELETE CASCADE, email TEXT NOT NULL, subject TEXT NOT NULL,
    body TEXT NOT NULL, ics TEXT, tries INTEGER NOT NULL DEFAULT 0, next INTEGER NOT NULL, error TEXT, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS followers (id INTEGER PRIMARY KEY, series TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL, token TEXT UNIQUE NOT NULL, UNIQUE(series, email))`,
  `CREATE TABLE IF NOT EXISTS passes (token TEXT PRIMARY KEY, email TEXT NOT NULL, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS hosts (email TEXT PRIMARY KEY, name TEXT NOT NULL, alerts INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL)`,
  // Guests who asked to see open events. owner is whose guest they were: '' for the site's owner, or a friend's email.
  `CREATE TABLE IF NOT EXISTS known (email TEXT NOT NULL, owner TEXT NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (email, owner))`,
  // Asking to come. status: new, yes, no, or undone if they thought better of it.
  `CREATE TABLE IF NOT EXISTS asks (id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE, email TEXT NOT NULL, name TEXT NOT NULL, note TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created INTEGER NOT NULL, UNIQUE(event_id, email))`,
  `CREATE TABLE IF NOT EXISTS invites (id INTEGER PRIMARY KEY, url TEXT UNIQUE NOT NULL, token TEXT NOT NULL, data TEXT NOT NULL, reply TEXT NOT NULL, checked INTEGER NOT NULL, gone INTEGER NOT NULL DEFAULT 0)`,
  // What's on a trip's plan. state: idea, set or off. by: the guest who added it, or null if that was the host, or someone who's gone. off: who took it off.
  `CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE, kind TEXT NOT NULL, title TEXT NOT NULL, day INTEGER NOT NULL DEFAULT 0, time TEXT NOT NULL DEFAULT '', cost TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '', room INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL, was TEXT NOT NULL DEFAULT '', off TEXT NOT NULL DEFAULT '', host INTEGER NOT NULL DEFAULT 0, host_in INTEGER NOT NULL DEFAULT 0, by INTEGER REFERENCES guests(id) ON DELETE SET NULL, done INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS item_people (item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE, guest_id INTEGER NOT NULL REFERENCES guests(id) ON DELETE CASCADE, at INTEGER NOT NULL, PRIMARY KEY (item_id, guest_id))`,
  // What changed and when, so people can be told once, in one go. by: a guest's id, or 0 for the host.
  `CREATE TABLE IF NOT EXISTS item_news (id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE, item_id INTEGER REFERENCES items(id) ON DELETE CASCADE, at INTEGER NOT NULL, by INTEGER, did TEXT NOT NULL, was TEXT NOT NULL DEFAULT '')`,
  // The host's own numbers for a trip. A line with an item_id is about something on the plan, and was is what the plan said at the time. Amounts are in cents.
  `CREATE TABLE IF NOT EXISTS costs (id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE, item_id INTEGER UNIQUE REFERENCES items(id) ON DELETE CASCADE, label TEXT NOT NULL, low INTEGER, high INTEGER, per TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1, role TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'guess', pays TEXT NOT NULL DEFAULT '', was TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL)`,
  // How often the public pages got opened. Never who by. See visits.js.
  `CREATE TABLE IF NOT EXISTS visits (day TEXT NOT NULL, page TEXT NOT NULL, source TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, page, source))`,
  // Templates hosts made for themselves. owner: '' for whoever runs the site, or a friend's email. data is JSON, and only clean() in shelf.js says what's in it.
  `CREATE TABLE IF NOT EXISTS templates (k TEXT PRIMARY KEY, owner TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL, changed INTEGER NOT NULL)`,
];
const PRIVATE = new Set(['map', 'link', 'dest', 'miles', ...DETAILS.filter((d) => d[3]).map((d) => d[0])]);
let ready = false;
// Columns added after 1.0, so an engine that's already running picks them up on its next visit.
const ADDED = [['events', 'vibe', "TEXT NOT NULL DEFAULT ''"], ['events', 'details', "TEXT NOT NULL DEFAULT '{}'"],
  ['events', 'repeat', "TEXT NOT NULL DEFAULT ''"], ['events', 'series', 'TEXT'], ['events', 'next_slug', 'TEXT'],
  ['passes', 'phone', 'INTEGER NOT NULL DEFAULT 0'], ['passes', 'fresh', 'INTEGER NOT NULL DEFAULT 0'],
  // An event with no owner belongs to whoever runs the site. A friend's event carries their email and name.
  ['events', 'owner', 'TEXT'], ['events', 'owner_name', 'TEXT'], ['outbox', 'sender', 'TEXT'], ['outbox', 'reply', 'TEXT'],
  // ticket: they've bought it, or paid the host back. nudged: they've had the one email about it.
  ['guests', 'ticket', 'INTEGER NOT NULL DEFAULT 0'], ['guests', 'nudged', 'INTEGER NOT NULL DEFAULT 0'],
  // fixed: how many times they've corrected their email address. Three is the most, so it can't be used to write to strangers.
  ['guests', 'fixed', 'INTEGER NOT NULL DEFAULT 0'],
  // listed: they were told other guests can see names, and didn't opt out. Anyone who wasn't told stays off the list.
  ['guests', 'listed', 'INTEGER NOT NULL DEFAULT 0'],
  // moved: the date they said yes or maybe to, kept when the host picks a new one, until they say whether that works too.
  ['guests', 'moved', "TEXT NOT NULL DEFAULT ''"],
  // open: '' for only who's invited, 'known' for this host's past guests, 'all' for anyone invited to something here. area: roughly where.
  ['events', 'open', "TEXT NOT NULL DEFAULT ''"], ['events', 'area', "TEXT NOT NULL DEFAULT ''"],
  // shareable: guests get their own link to pass along. via: the guest whose link this person used. Gone if that guest deletes their reply.
  ['events', 'shareable', 'INTEGER NOT NULL DEFAULT 0'], ['guests', 'via', 'INTEGER REFERENCES guests(id) ON DELETE SET NULL'],
  // last: a trip's last day, if it's more than one. seen: when a guest last pressed "Got it". told: when the host last emailed the changes.
  ['options', 'last', "TEXT NOT NULL DEFAULT ''"], ['guests', 'seen', 'INTEGER NOT NULL DEFAULT 0'], ['events', 'told', 'INTEGER NOT NULL DEFAULT 0'],
  // place and nights: for stops along the way. budget: how the host wants costs worked out, as JSON. See costs.js.
  ['items', 'place', "TEXT NOT NULL DEFAULT ''"], ['items', 'nights', 'INTEGER NOT NULL DEFAULT 0'], ['events', 'budget', "TEXT NOT NULL DEFAULT '{}'"],
  // mins and ends: how long a role takes, and whether it's only the first and last day. days: which days someone took, or blank for all of them.
  ['items', 'mins', 'INTEGER NOT NULL DEFAULT 0'], ['items', 'ends', 'INTEGER NOT NULL DEFAULT 0'], ['items', 'host_days', "TEXT NOT NULL DEFAULT ''"], ['item_people', 'days', "TEXT NOT NULL DEFAULT ''"],
  // checked: the host has had a last look, so it can be shared. Anything made before there was one counts as looked at. place: a friend's own place, as JSON.
  ['events', 'checked', 'INTEGER NOT NULL DEFAULT 1'], ['hosts', 'place', "TEXT NOT NULL DEFAULT ''"]];
async function build(db) {
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  const tables = [...new Set(ADDED.map(([t]) => t))], cols = await Promise.all(tables.map(async (t) => (await db.prepare(`PRAGMA table_info(${t})`).all()).results.map((x) => x.name)));
  for (const [t, col, type] of ADDED) {
    if (!cols[tables.indexOf(t)].includes(col)) await db.prepare(`ALTER TABLE ${t} ADD COLUMN ${col} ${type}`).run().catch((e) => { if (!/duplicate column/i.test(e.message)) throw e; });
  }
}
// Only remembers that setup finished, never the setup in progress. On Cloudflare, work started for one visitor stops if they
// leave, and anyone else waiting on it would get an error. Running it twice does no harm.
export const ensure = async (db) => { if (!ready) { await build(db); ready = true; } };
export const all = async (db, q, ...a) => (await db.prepare(q).bind(...a).all()).results;
export const one = (db, q, ...a) => db.prepare(q).bind(...a).first();
export const run = (db, q, ...a) => db.prepare(q).bind(...a).run();

export async function settings(db, cf) {
  const s = Object.fromEntries((await all(db, 'SELECT k, v FROM settings')).map((r) => [r.k, r.v]));
  if (!s.secret) {
    await run(db, `INSERT OR IGNORE INTO settings VALUES ('secret', ?)`, rid(48));
    s.secret = (await one(db, `SELECT v FROM settings WHERE k = 'secret'`)).v;
  }
  s.host ||= 'Your host'; s.keep_days ||= '30';
  if (!validTz(s.tz)) s.tz = validTz(cf?.timezone) ? cf.timezone : 'America/Chicago';
  return s;
}
export const setting = (db, k, v) => run(db, 'INSERT INTO settings VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2', k, v);

// Head counts, spots and whether it's over, worked out from an event's dates and replies.
export function tally(ev) {
  ev.final = ev.options.find((x) => x.id === ev.chosen) || null;
  const heads = (f) => ev.guests.filter(f).reduce((n, x) => n + 1 + x.plus_ones, 0);
  for (const x of ev.options) { x.yes = heads((y) => y.votes[x.id] === 'yes'); x.maybe = heads((y) => y.votes[x.id] === 'maybe'); }
  ev.going = heads((x) => x.status === 'yes'); ev.maybes = heads((x) => x.status === 'maybe');
  ev.spots = +ev.details.spots || 0; ev.left = ev.spots && ev.final ? Math.max(0, ev.spots - ev.going) : null;
  ev.last = ev.final ? endOf(ev.final, ev.tz, ev.hours) : Math.max(...ev.options.map((x) => endOf(x, ev.tz, ev.hours)));
  ev.over = Date.now() > ev.last;
  // The date to show and sort by: the one that's set, or the next one still possible.
  ev.soon = ev.final || ev.options.find((x) => endOf(x, ev.tz, ev.hours) >= Date.now()) || ev.options[0];
  return ev;
}
export const bySoon = (a, b) => startOf(a.soon, a.tz) - startOf(b.soon, b.tz);
export async function load(db, where, val) {
  const ev = await one(db, `SELECT * FROM events WHERE ${where === 'id' ? 'id' : 'slug'} = ?`, val);
  if (!ev) return null;
  const [o, g, v, k] = await db.batch([
    db.prepare('SELECT * FROM options WHERE event_id = ? ORDER BY date, time').bind(ev.id),
    db.prepare('SELECT * FROM guests WHERE event_id = ? ORDER BY created').bind(ev.id),
    db.prepare('SELECT v.* FROM votes v JOIN guests g ON g.id = v.guest_id WHERE g.event_id = ?').bind(ev.id),
    db.prepare("SELECT * FROM asks WHERE event_id = ? AND status = 'new' ORDER BY created").bind(ev.id)]);
  try { ev.details = details(JSON.parse(ev.details)); } catch { ev.details = {}; }
  ev.options = o.results; ev.guests = g.results; ev.asks = k.results;
  for (const x of ev.guests) x.votes = {};
  const by = Object.fromEntries(ev.guests.map((x) => [x.id, x]));
  for (const x of v.results) by[x.guest_id].votes[x.option_id] = x.answer;
  if (ev.details.trip || gaming(ev.details)) await loadPlan(db, ev);
  // Made before hosts were asked about this. If guests are already bringing things, the list stays.
  if (gaming(ev.details) && !ev.details.gear && ev.items.length) ev.details.gear = 'yes';
  if (ev.details.trip) await loadCosts(db, ev);
  return tally(ev);
}
// Makes the next one in a repeating series. One transaction, and only if it hasn't been made already.
export async function makeNext(db, ev, date) {
  const slug = rid(10), cols = 'title, description, location, hide_location, show_names, plus_ones, min_people, hours, tz, theme, vibe, details, repeat, owner, owner_name, open, area, shareable';
  const r = await db.batch([
    db.prepare(`INSERT INTO events (slug, series, created, ${cols}) SELECT ?1, COALESCE(series, slug), ?2, ${cols} FROM events WHERE id = ?3 AND next_slug IS NULL AND repeat <> ''`).bind(slug, Date.now(), ev.id),
    db.prepare('INSERT INTO options (event_id, date, time) SELECT id, ?2, ?3 FROM events WHERE slug = ?1').bind(slug, date, ev.final.time),
    db.prepare('UPDATE events SET chosen = (SELECT id FROM options WHERE event_id = events.id) WHERE slug = ?1').bind(slug),
    db.prepare('UPDATE events SET next_slug = ?1, series = COALESCE(series, slug) WHERE id = ?2 AND EXISTS (SELECT 1 FROM events WHERE slug = ?1)').bind(slug, ev.id)]);
  if (!r[0].meta.changes) return null;
  // The ticket deadline moves along with the date.
  if (ev.details.buyby) { const move = Date.parse(date) - Date.parse(ev.final.date), to = new Date(Date.parse(ev.details.buyby) + move).toISOString().slice(0, 10); if (validDate(to)) await run(db, 'UPDATE events SET details = ? WHERE slug = ?', JSON.stringify({ ...ev.details, buyby: to }), slug); }
  return load(db, 'slug', slug);
}
export const isRepeat = (v) => REPEATS.some(([k]) => k === v);
// What a guest (or a guest's own engine) is allowed to see. Emails and notes never appear here. `replied` is the guest's own
// reply, or false. Who else is coming is only for people who might come themselves.
export function publicView(ev, s, origin, replied) {
  return {
    protocol: 1, url: `${origin}/e/${ev.slug}`, title: ev.title, description: ev.description, vibe: ev.vibe, host: ev.owner_name || s.host, site: ev.owner_name ? s.host : '', theme: ev.theme, tz: ev.tz, hours: ev.hours,
    details: Object.fromEntries(Object.entries(ev.details).filter(([k]) => replied || (k !== 'pay' && (!ev.hide_location || !PRIVATE.has(k))))),
    location: ev.hide_location && !replied ? '' : ev.location, locationHidden: !!(ev.hide_location && !replied && (ev.location || ev.details.map)),
    plusOnes: !!ev.plus_ones, minPeople: ev.min_people, open: ev.open, spots: ev.spots, left: ev.left, cancelled: !!ev.cancelled, over: ev.over, repeat: ev.repeat, next: ev.next_slug ? `${origin}/e/${ev.next_slug}` : '',
    options: ev.options.map(({ id, date, time, last, yes, maybe }) => ({ id, date, time, last: last || '', yes, maybe })), chosen: ev.chosen, going: ev.going, maybes: ev.maybes, replies: ev.guests.length,
    trip: ev.details.trip || '', plan: publicPlan(ev, s, replied), estimate: publicEstimate(ev, ev.owner_name || s.host, replied || !ev.hide_location),
    showNames: !!ev.show_names, names: replied && ev.show_names && might(ev, replied) ? ev.guests.filter((g) => g.listed).filter((g) => ev.final ? g.status !== 'no' : true).map((g) => ({ name: g.name, status: ev.final ? g.status : null, plus: g.plus_ones })) : [],
  };
}
// What someone who wasn't invited sees of an open event. No link, address, directions, head count or names, and not
// the host's own description, since that was written for people who were invited.
export const askView = (ev, s) => ({ ...publicView({ ...ev, hide_location: 1 }, s, '', false), url: '', next: '', description: '', location: ev.area, locationHidden: false, going: 0, maybes: 0, replies: 0, spots: 0, left: null, minPeople: 0, open: '', names: [], plan: [], estimate: null, options: ev.options.map((o) => ({ ...o, yes: 0, maybe: 0 })) });
// Open events this person may ask about. Being on somebody's list comes from replying to them, and from saying yes to seeing these.
export async function openTo(db, email, s, id) {
  const rows = await all(db, `SELECT e.id FROM events e WHERE e.open <> '' AND e.checked = 1 AND e.cancelled = 0 AND e.purged = 0 AND COALESCE(e.owner, ?2) <> ?1
    AND EXISTS (SELECT 1 FROM known k WHERE k.email = ?1 AND (e.open = 'all' OR k.owner = COALESCE(e.owner, '')))
    AND NOT EXISTS (SELECT 1 FROM guests g WHERE g.event_id = e.id AND g.email = ?1)
    AND NOT EXISTS (SELECT 1 FROM asks a WHERE a.event_id = e.id AND a.email = ?1 AND a.status IN ('yes', 'no')) AND (?3 = 0 OR e.id = ?3) ORDER BY e.id DESC LIMIT 40`, email, (s.email || '').toLowerCase(), id || 0);
  const out = []; for (const r of rows) { const ev = await load(db, 'id', r.id), ask = ev.asks.find((a) => a.email === email); if (!ev.over && !(ev.final && startOf({ ...ev.final, time: ev.final.time || '23:59' }, ev.tz) < Date.now()) && (ask || ev.left !== 0)) out.push({ ev, ask }); }
  return out.sort((a, b) => bySoon(a.ev, b.ev));
}
export const replyView = (g) => ({ name: g.name, status: g.status, plusOnes: g.plus_ones, note: g.note, votes: g.votes, ticket: !!g.ticket, listed: !!g.listed });
