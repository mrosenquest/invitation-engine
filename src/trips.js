// Trips. An invite with a plan that everyone coming can add to, and that's allowed to change.
// Each thing on the plan is an idea, settled, or off. Nothing is ever lost: taking something off can be undone.
// Days are counted from the start of the trip, so when the dates move, the plan moves with them.
import { priced, h, Raw, clock, when, webLink, startOf, TIME, sharing, bits, might } from './util.js';
import { all, one, run } from './db.js';
import { insuranceView, toolsView } from './extras.js';
import { GEAR, deckView } from './deck.js';
import { ROLES, MINS, roleView, roleFields, roleGist, helpers, shared, short, readDays, styleBrief } from './roles.js';
import { driveView, drivers, MOST_HOURS } from './drive.js';
import { searchView, searchDates, spotFor, searches } from './search.js';

export const KINDS = {
  been: { name: 'Has anyone been before?', empty: 'Nobody has said so yet.', add: 'Add a tip', eg: 'Go early, and skip the gift shop', in: 'So has', join: 'Me too', leave: 'Take my name off', quick: ["I've been there before", "I've lived around there", "It's my first time"] },
  ride: { name: 'Rides and trains', empty: 'Nobody has offered a ride yet.', add: 'Add a ride or a train', eg: 'My car, leaving from the north side', room: 'How many can ride along?', left: 'seat', in: 'Riding along', join: 'Take a seat', leave: 'Give up my seat', quick: [] },
  stay: { name: "Where we'll sleep", empty: 'Nowhere yet.', add: 'Add a place to stay', eg: 'The cabin with the porch', room: 'How many does it sleep?', left: 'bed', in: 'Staying here', join: 'Count me in', leave: 'Give up my spot', quick: [] },
  do: { name: 'Things to do', empty: 'Nothing yet. Doing nothing is also a plan.', add: 'Add something to do', eg: 'The lighthouse, if the weather holds', in: 'Up for it', join: "I'm up for it", leave: "I'll skip it", quick: ['A long breakfast', 'A walk somewhere green', 'A nap, on purpose', 'The good bookshop', 'A night in with games'] },
  // For trips with roles. Its pages are in src/roles.js. `room` is how many people it wants, and more are welcome.
  role: { name: 'Roles', empty: 'No roles yet.', add: 'Add your own role', quick: [] },
  job: { name: "Who's handling what", empty: 'Nothing needs doing yet.', add: 'Add something that needs doing', eg: 'Book the campsite', in: 'On it', join: "I've got it", leave: 'Hand it back', quick: ['Snacks for the ride', 'The playlist', 'First aid kit', 'Phone chargers', 'Something to play'] },
  // Road trips only. Each person has at most one, and `room` is how many hours they'd drive at a stretch. Its page part is src/drive.js.
  drive: { name: 'Who can drive', quick: [] },
  // "I'll pitch in wherever." One each, with nothing attached.
  help: { name: 'Happy to help', quick: [] },
  // Status, memberships and discounts that stretch to friends. Entirely volunteered.
  perk: { name: 'Perks to share', empty: 'Airline or hotel status, a car club, a card with good insurance. If yours covers other people, say so here. Nobody has to.', add: 'Add a perk', eg: 'Free checked bags if we book together', room: 'How many people can it cover?', left: 'spot', in: 'Using it', join: 'Count me in', leave: "I don't need it", quick: ['Airline status', 'Hotel status', 'Rental car membership', 'Auto club discount', 'Airport lounge access'] },
};
// Things people volunteer about themselves. They're never on the calendar, never cost anything, and go when the person does.
const ASIDE = new Set(['perk', 'been', 'drive', 'help']), ALONE = new Set(['drive', 'help']), WORK = new Set(['job', 'role']);
const ROOMY = new Set(['ride', 'stay', 'perk']);
// Which kinds of thing an event can hold, if any. Video game nights use the same list for who's bringing what.
export const kindsOf = (d) => d?.trip ? KINDS : sharing(d) ? GEAR : null;
export const MOST_ITEMS = 80, MOST_EACH = 20;
export const PLAN_SAID = {
  added: "It's on the page for everyone to see.", nolink: "Added. The link didn't look right, so it was left out.", edited: 'Changed.', editednolink: "Changed. The link didn't look right, so it was left out.", in: "You're down for it.", out: 'Taken back.',
  still: 'Good. Nothing else to do.', full: 'That one filled up. Nothing of yours has changed.', stale: "Somebody changed this while you were typing, so yours wasn't saved. Here's how it stands now.", settled: 'Settled.', unsettled: 'Back to being an idea.',
  off: 'Taken off. It can be put back.', back: "It's back on.", done: 'Done. One less thing.', undone: 'Back on the list.', lots: "That's as much as one plan can hold. Take something off first.", told: 'On its way.', drive: 'Noted. Change it whenever you like.', help: "You're down as a helper.", nohelp: "You're off the helpers list.", days: 'Your days are saved.', nodays: 'Pick at least one day, or hand it back.', nodrive: 'Noted. It won\'t show, and nobody\'s told.', seen: '',
};

/* ---------- days ---------- */
const plus = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const nights = (o) => o.last ? Math.round((Date.parse(o.last) - Date.parse(o.date)) / 864e5) : 0;
export const span = (ev) => 1 + Math.max(0, ...(ev.final ? [ev.final] : ev.options).map(nights));
const dayName = (ev, n) => ev.final ? when({ date: plus(ev.final.date, n - 1) }) : `Day ${n}`;
// A day in as few letters as it takes, for listing several.
const dayShort = (ev, n) => { if (!ev.final) return `Day ${n}`; const b = bits(plus(ev.final.date, n - 1)); return `${b.dow} ${b.day}`; };
const listed = (a) => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0] || '';
const daysOf = (v) => String(v || '').split(',').map(Number).filter(Boolean);
const onText = (ev, i) => !i.day ? '' : i.day > span(ev) ? `Day ${i.day}, which is past the last day` : span(ev) === 1 ? '' : dayName(ev, i.day);
const whenText = (ev, i) => [onText(ev, i), clock(i.time)].filter(Boolean).join(', ') || 'no time yet';
const inOrder = (a, b) => (a.day || 99) - (b.day || 99) || ((a.time || '99') < (b.time || '99') ? -1 : a.time === b.time ? a.id - b.id : 1);

/* ---------- reading ---------- */
export async function loadPlan(db, ev) {
  const [i, p, n] = await db.batch(['SELECT * FROM items WHERE event_id = ? ORDER BY id', 'SELECT p.* FROM item_people p JOIN items i ON i.id = p.item_id WHERE i.event_id = ? ORDER BY p.at', 'SELECT * FROM item_news WHERE event_id = ? ORDER BY id'].map((q) => db.prepare(q).bind(ev.id)));
  ev.items = i.results; ev.news = n.results; for (const x of ev.items) x.people = p.results.filter((y) => y.item_id === x.id);
}
// What's different since a moment in time, one line per thing. Something that moved and moved back isn't news.
export function newsSince(ev, since, me) {
  const out = [], fresh = ev.news.filter((n) => n.at > since && (me === undefined || n.by !== me));
  // 'dates-told' is a move the host emailed everyone about as it happened, so there's nothing left for them to send.
  const dates = fresh.filter((n) => n.did === 'dates' || n.did === 'dates-told'); if (dates.length && ev.final && !(me === undefined && dates.at(-1).did === 'dates-told')) out.push({ text: `The dates: ${when(ev.final)}.${dates[0].was && dates[0].was !== when(ev.final) ? ` It was ${dates[0].was}.` : ''}` });
  for (const i of ev.items) {
    if (ALONE.has(i.kind)) continue;
    const mine = fresh.filter((n) => n.item_id === i.id); if (!mine.length) continue;
    const isNew = mine.some((n) => n.did === 'new'), moved = mine.find((n) => n.did === 'moved'), price = mine.find((n) => n.did === 'price'), at = whenText(ev, i);
    // Anyone who had a seat or a bed hears about it, even if they never pressed Got it after it was added.
    const had = me !== undefined && i.people.some((x) => x.guest_id === me);
    if (i.state === 'off') { if (!isNew || had) out.push({ id: i.id, text: `Off the plan: ${i.title}.${had && i.kind === 'ride' ? " You had a seat, so you'll need another way there." : ''}` }); continue; }
    const now = [moved && moved.was !== at && `Now ${at}. It was ${moved.was}.`, price && price.was !== (i.cost || 'not listed') && `Cost is now ${i.cost || 'not listed'}. It was ${price.was}.`].filter(Boolean).join(' ');
    if (isNew) out.push({ id: i.id, text: `${i.state === 'idea' ? 'New idea' : i.kind === 'job' ? 'Needs doing' : 'New'}: ${i.title}.` });
    else if (mine.some((n) => n.did === 'set') && i.state === 'set') out.push({ id: i.id, text: `Settled: ${i.title}${at === 'no time yet' ? '' : `, ${at}`}.` });
    else if (mine.some((n) => n.did === 'idea') && i.state === 'idea') out.push({ id: i.id, text: `Undecided again: ${i.title}.` });
    else if (mine.some((n) => n.did === 'back')) out.push({ id: i.id, text: `Back on the plan: ${i.title}.` });
    else if (now) out.push({ id: i.id, text: `${i.title}. ${now}` });
  }
  return out;
}
// The plan as one person sees it. A name only shows if that guest is on the guest list, and only to people who might come. The host sees them all.
export function planFor(ev, s, { g, host, see = !g || might(ev, g) } = {}) {
  const kinds = kindsOf(ev.details); if (!kinds) return null;
  const boss = ev.owner_name || s.host, act = !!(host || (g && g.status !== 'no')) && !ev.cancelled && !ev.over, who = new Map(ev.guests.map((x) => [x.id, x]));
  const name = (x) => x && (host || (see && ev.show_names && x.listed) || x.id === g?.id) ? x.name : '';
  const items = ev.items.filter((i) => Object.hasOwn(kinds, i.kind)).map((i) => {
    const people = [...(i.host_in ? [{ name: boss, plus: 0, maybe: false, me: !!host, days: daysOf(i.host_days) }] : []), ...i.people.filter((p) => who.has(p.guest_id)).map((p) => { const x = who.get(p.guest_id); return { name: name(x), plus: x.plus_ones, maybe: x.status === 'maybe', me: x.id === g?.id, days: daysOf(p.days) }; })];
    const heads = people.reduce((n, p) => n + 1 + p.plus, 0), join = g && i.people.find((p) => p.guest_id === g.id), own = host ? !!i.host : !!g && i.by === g.id;
    const shift = join && ev.news.find((n) => n.item_id === i.id && n.did === 'moved' && n.at > join.at);
    return { id: i.id, kind: i.kind, title: i.title, day: i.day, time: i.time, on: onText(ev, i), at: clock(i.time), late: i.day > span(ev), cost: i.cost, link: i.link, note: i.note, place: i.place, nights: i.nights, room: i.room, state: i.state, rev: i.rev, done: !!i.done, by: i.host ? boss : name(who.get(i.by)), left: i.room ? Math.max(0, i.room - heads) : null, over: i.room ? Math.max(0, heads - i.room) : 0,
      people, in: host ? !!i.host_in : !!join, own, edit: act && (host || own), back: act && (host || (own && i.off !== 'h')), moved: shift && shift.was !== whenText(ev, i) ? shift.was : '', ...(kinds === GEAR ? { ask: !!i.host, maybe: who.get(i.by)?.status === 'maybe' } : {}) };
  }).sort(inOrder);
  // A role says which days still need somebody, in words.
  const n = span(ev); for (const i of items) if (i.kind === 'role') {
    const r = ev.items.find((x) => x.id === i.id); i.mins = r.mins; i.ends = !!r.ends; i.left = null; i.over = 0;
    for (const x of i.people) if (x.days.length) x.on = listed(x.days.filter((d) => d <= n).map((d) => dayShort(ev, d))) || 'days that have moved';
    const gaps = short(i.room, n, i.people), some = i.ends || n === 1 || gaps.length === n;
    i.open = !i.room && i.people.length ? '' : !gaps.length ? '' : some ? (!i.people.length ? 'Nobody yet' : i.people.some((x) => x.days.length) ? 'Every day could use someone' : `${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][i.room - i.people.length]} more would help`) : `Still open: ${listed(gaps.map((d) => dayShort(ev, d)))}`;
  }
  for (const i of items) if (i.kind === 'help') i.maybe = who.get(ev.items.find((x) => x.id === i.id).by)?.status === 'maybe';
  // How many hours the people in each car would drive between them, one turn each. Maybes aren't counted on.
  if (ev.details.trip === 'road') for (const i of items) if (i.kind === 'ride') {
    const r = ev.items.find((x) => x.id === i.id), inside = new Set([r.host ? 0 : r.by, ...(r.host_in ? [0] : []), ...r.people.map((x) => x.guest_id)]);
    i.wheel = ev.items.filter((x) => x.kind === 'drive' && x.state === 'set' && inside.has(x.host ? 0 : x.by) && (x.host || ['yes', null].includes(who.get(x.by)?.status ?? null))).reduce((n, x) => n + x.room, 0);
  }
  if (ev.details.trip === 'road') for (const i of items) if (i.kind === 'drive') i.maybe = who.get(ev.items.find((x) => x.id === i.id).by)?.status === 'maybe';
  if (kinds === GEAR) return { items, games: true, act, host: !!host, boss, news: [] };
  return { items, trip: ev.details.trip, style: ev.details.style || '', shared: shared(items, ev.going + 1), miles: ev.details.miles || '', act, host: !!host, boss, solo: !!ev.details.solo, days: [...Array(span(ev))].map((_, i) => dayName(ev, i + 1)), news: g && act ? newsSince(ev, Math.max(g.seen, g.created), g.id) : [], ends: host && act ? looseEnds(ev, items) : [], find: act ? findFor(ev, g) : null };
}
// What a search starts from. Flights are for one party at a time, and a place to stay is for everybody.
function findFor(ev, g) {
  const d = searchDates(ev), where = ev.details.dest || ''; if (!d) return null;
  return { ...d, where, trip: ev.details.trip, camp: ev.details.scene === 'camp', people: Math.max(2, ev.going + 1), ev, edit: g ? '' : 'edit' };
}
// What the host might want to look at. Facts, not nagging.
function looseEnds(ev, items) {
  const on = items.filter((i) => i.state === 'set'), ideas = items.filter((i) => i.state === 'idea').length, free = on.filter((i) => i.kind === 'job' && !i.done && !i.people.length).length, late = items.filter((i) => i.state !== 'off' && i.late).length, going = ev.guests.filter((x) => x.status === 'yes');
  const without = (k) => on.some((i) => i.kind === k) ? going.filter((x) => !ev.items.some((i) => i.kind === k && i.state === 'set' && ((k === 'ride' && i.by === x.id) || i.people.some((p) => p.guest_id === x.id)))).map((x) => x.name) : [];
  const ride = without('ride'), bed = without('stay'), names = (a) => a.length > 4 ? `${a.slice(0, 3).join(', ')} and ${a.length - 3} more` : a.join(', ');
  const wheel = ev.details.trip === 'road' && ev.details.miles && !drivers({ items }).list.length;
  const open = ev.details.style === 'roles' ? on.filter((i) => i.kind === 'role' && i.open).map((i) => i.title) : [];
  return [open.length && `${open.length === 1 ? 'One role' : `${open.length} roles`} could use someone: ${names(open)}.`, wheel && "Nobody has said they'd drive yet.", ideas && `${ideas === 1 ? 'One idea' : `${ideas} ideas`} to decide on.`, free && `${free === 1 ? "One job nobody's" : `${free} jobs nobody has`} taken.`, late && `${late === 1 ? "One thing doesn't" : `${late} things don't`} fit the dates.`, ride.length && `Going, but not down for a ride: ${names(ride)}.`, bed.length && `Going, but not down for a place to sleep: ${names(bed)}.`].filter(Boolean);
}
// For invites, and for other engines. Before someone replies they see only what the host settled, and nothing at all if the address is hidden.
const OPEN = ['kind', 'title', 'day', 'on', 'at', 'cost', 'link', 'note', 'place', 'nights', 'room', 'left', 'over', 'state', 'done', 'by', 'ask', 'maybe', 'wheel', 'mins', 'ends', 'open'], BRIEF = ['kind', 'title', 'day', 'on', 'at', 'cost', 'state', 'ask'];
export function publicPlan(ev, s, replied) {
  const p = planFor(ev, s, { see: !!replied && might(ev, replied) }); if (!p || (!replied && ev.hide_location)) return [];
  const mine = new Set(ev.items.filter((i) => i.host).map((i) => i.id)), some = (i, keys) => Object.fromEntries(keys.map((k) => [k, i[k]]));
  return replied ? p.items.filter((i) => i.state !== 'off').map((i) => ({ ...some(i, OPEN), people: i.people.map(({ name, plus, maybe, on }) => ({ name, plus, maybe, on })) })) : p.items.filter((i) => i.state === 'set' && !WORK.has(i.kind) && !ASIDE.has(i.kind) && mine.has(i.id)).map((i) => some(i, BRIEF));
}
export const planText = (ev) => { if (!ev.details.trip) return ''; const on = (ev.items || []).filter((i) => i.state === 'set' && !WORK.has(i.kind) && !ASIDE.has(i.kind)).sort(inOrder); return on.length ? `THE PLAN SO FAR\n${on.map((i) => `- ${[onText(ev, i), clock(i.time)].filter(Boolean).join(', ')}${i.day && onText(ev, i) || i.time ? ': ' : ''}${i.title}${i.cost ? ` (${priced(i.cost)})` : ''}\n`).join('')}` : ''; };

/* ---------- changing it ---------- */
const note = (db, ev, item, by, did, was = '') => db.prepare('INSERT INTO item_news (event_id, item_id, at, by, did, was) VALUES (?,?,?,?,?,?)').bind(ev.id, item, Date.now(), by, did, was);
const text = (v, max) => (typeof v === 'string' ? v : '').replace(/[\0\x08\x0b\x0c\x7f]/g, '').trim().slice(0, max), line = (v, max) => text(v, max * 2).replace(/\s+/g, ' ').slice(0, max);
function readItem(f, kind, ev) {
  const typed = text(f.get('link'), 1000), link = typed && webLink(/^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : 'https://' + typed), day = Math.trunc(+f.get('day')) || 0;
  return { title: line(f.get('title'), 100), day: day >= 1 && day <= 90 ? day : 0, time: TIME.test(f.get('time')) ? f.get('time') : '', cost: line(f.get('cost'), 60), link, note: text(f.get('note'), 500), place: kind === 'stay' || kind === 'do' ? line(f.get('place'), 80) : '', nights: kind === 'stay' ? Math.min(60, Math.max(0, Math.trunc(+f.get('nights')) || 0)) : 0, mins: kind === 'role' && MINS.includes(+f.get('mins')) ? +f.get('mins') : 0, ends: kind === 'role' && f.get('ends') === '1' ? 1 : 0, room: kind === 'role' ? Math.min(8, Math.max(0, Math.trunc(+f.get('room')) || 0)) : ROOMY.has(kind) ? Math.min(60, Math.max(0, Math.trunc(+f.get('room')) || 0)) : 0, bad: !!typed && !link };
}
const HEADS = '(SELECT i.host_in + COALESCE((SELECT SUM(1 + g.plus_ones) FROM item_people p JOIN guests g ON g.id = p.guest_id WHERE p.item_id = i.id AND p.guest_id <> ?2), 0)';
// One door for everybody. `g` is the guest doing it, or nothing when it's the host. Returns what to say and which thing it's about.
export async function change(db, ev, f, g) {
  const host = !g, me = g ? g.id : 0, now = Date.now(), act = f.get('do'), kinds = kindsOf(ev.details), gear = kinds === GEAR; if (ev.cancelled || ev.over || !kinds || (g && g.status === 'no')) return {};
  if (act === 'seen') { if (g) await run(db, 'UPDATE guests SET seen = ? WHERE id = ?', now, g.id); return {}; }
  // One answer each. Saying no leaves nothing behind.
  if (act === 'drive') {
    const hours = Math.trunc(+f.get('hours')); if (ev.details.trip !== 'road' || f.get('hours') === null || !(hours >= 0 && hours <= MOST_HOURS)) return {};
    const q = [db.prepare(`DELETE FROM items WHERE event_id = ? AND kind = 'drive' AND ${host ? 'host = 1' : 'by = ?'}`).bind(ev.id, ...(host ? [] : [g.id]))];
    if (hours) q.push(db.prepare("INSERT INTO items (event_id, kind, title, note, room, state, host, by, created) VALUES (?,'drive','Can drive',?,?,'set',?,?,?)").bind(ev.id, line(f.get('note'), 200), hours, host ? 1 : 0, g ? g.id : null, now));
    await db.batch(q); return { said: hours ? 'drive' : 'nodrive', hash: '#f-drive' };
  }
  if (act === 'help') {
    if (!ev.details.style) return {};
    const q = [db.prepare(`DELETE FROM items WHERE event_id = ? AND kind = 'help' AND ${host ? 'host = 1' : 'by = ?'}`).bind(ev.id, ...(host ? [] : [g.id]))], on = !!f.get('on');
    if (on) q.push(db.prepare("INSERT INTO items (event_id, kind, title, state, host, by, created) VALUES (?,'help','Happy to help','set',?,?,?)").bind(ev.id, host ? 1 : 0, g ? g.id : null, now));
    await db.batch(q); return { said: on ? 'help' : 'nohelp', hash: '#f-help' };
  }
  if (act === 'add') {
    const kind = f.get('kind'); if (typeof kind !== 'string' || !Object.hasOwn(kinds, kind) || ALONE.has(kind) || (kind === 'role' && !ev.details.style) || (g && ev.details.solo)) return {};
    const i = readItem(f, kind, ev); if (!i.title) return {};
    if (ev.items.length >= MOST_ITEMS || (g && ev.items.filter((x) => x.by === g.id).length >= MOST_EACH)) return { said: 'lots' };
    // A ride or a job is a fact. Where to sleep and what to do are ideas until the host settles them.
    const state = gear || kind === 'ride' || WORK.has(kind) || ASIDE.has(kind) || (host && f.get('set')) ? 'set' : 'idea';
    const row = await one(db, 'INSERT INTO items (event_id, kind, title, day, time, cost, link, note, room, place, nights, mins, ends, state, host, by, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id', ev.id, kind, i.title, i.day, i.time, i.cost, i.link, i.note, i.room, i.place, i.nights, i.mins, i.ends, state, host ? 1 : 0, g ? g.id : null, now);
    await note(db, ev, row.id, me, 'new').run(); return { said: i.bad ? 'nolink' : 'added', id: row.id };
  }
  const i = ev.items.find((x) => x.id === +f.get('item')); if (!i || ALONE.has(i.kind) || !Object.hasOwn(kinds, i.kind)) return {};
  const id = i.id, own = host || i.by === g.id, mine = g && i.people.some((p) => p.guest_id === g.id), set = async (sql, ...a) => (await run(db, `UPDATE items SET ${sql}, rev = rev + 1 WHERE id = ?`, ...a, id)).meta.changes;
  if (act === 'back') { if (i.state !== 'off' || !own || (g && i.off === 'h')) return {}; await set("state = was, off = ''"); await note(db, ev, id, me, 'back').run(); return { said: 'back', id }; }
  if (i.state === 'off') return { said: 'stale', id };
  if (act === 'in' || act === 'still') {
    if (act === 'still' && !mine) return {};
    if (act === 'in' && i.kind === 'role') {
      // Roles take whoever offers, for the whole trip or for some of the days.
      const n = span(ev), some = !!f.get('some') && !i.ends, d = some ? readDays(f.getAll('days'), n) : []; if (some && !d.length && f.getAll('days').filter((x) => +x >= 1 && +x <= n).length === 0) return { said: 'nodays', id };
      if (host) await run(db, 'UPDATE items SET host_in = 1, host_days = ? WHERE id = ?', d.join(','), id); else await run(db, 'INSERT INTO item_people (item_id, guest_id, at, days) VALUES (?1,?2,?3,?4) ON CONFLICT DO UPDATE SET days = ?4, at = ?3', id, me, now, d.join(','));
      return { said: some ? 'days' : 'in', id };
    }
    if (gear && (host || !i.host)) return {}; // Only what the host asked for can be taken on, and only by a guest.
    if (act === 'in' && (i.kind === 'ride' || ASIDE.has(i.kind)) && (host ? i.host : i.by === me)) return {};
    // Room is checked inside the write, so two people can't take the last seat.
    const fits = `EXISTS (SELECT 1 FROM items i WHERE i.id = ?1 AND i.state <> 'off' AND (i.room = 0 OR i.state = 'idea' OR ${HEADS}) + ?3 <= i.room))`;
    const got = act === 'still' ? await run(db, 'UPDATE item_people SET at = ? WHERE item_id = ? AND guest_id = ?', now, id, me)
      : host ? await run(db, `UPDATE items SET host_in = 1 WHERE id = ?1 AND host_in = 0 AND ${fits}`, id, 0, 1) : await run(db, `INSERT INTO item_people (item_id, guest_id, at) SELECT ?1, ?2, ?4 WHERE ${fits} ON CONFLICT DO NOTHING`, id, me, 1 + g.plus_ones, now);
    return { said: act === 'still' ? 'still' : got.meta.changes || mine || (host && i.host_in) ? 'in' : 'full', id };
  }
  if (act === 'out') { if (host) await run(db, 'UPDATE items SET host_in = 0 WHERE id = ?', id); else await run(db, 'DELETE FROM item_people WHERE item_id = ? AND guest_id = ?', id, me); return { said: 'out', id }; }
  if (act === 'done' || act === 'undone') { if (!WORK.has(i.kind) || !(own || mine)) return {}; await set('done = ?', act === 'done' ? 1 : 0); return { said: act, id }; }
  if (!own) return {};
  if (act === 'off') { await set("was = state, state = 'off', off = ?", host ? 'h' : 'g'); await note(db, ev, id, me, 'off').run(); return { said: 'off', id }; }
  if (act === 'settle' || act === 'unsettle') { const to = act === 'settle' ? 'set' : 'idea'; if (!host || gear || i.state === to) return {}; await set('state = ?', to); await note(db, ev, id, me, to).run(); return { said: act + 'd', id }; }
  if (act === 'edit') {
    const n = readItem(f, i.kind, ev); if (!n.title) return {};
    const got = await run(db, 'UPDATE items SET title = ?, day = ?, time = ?, cost = ?, link = ?, note = ?, room = ?, place = ?, nights = ?, mins = ?, ends = ?, rev = rev + 1 WHERE id = ? AND rev = ?', n.title, n.day, n.time, n.cost, n.link, n.note, n.room, n.place, n.nights, n.mins, n.ends, id, +f.get('rev'));
    if (!got.meta.changes) return { said: 'stale', id };
    const q = []; if (n.day !== i.day || n.time !== i.time) q.push(note(db, ev, id, me, 'moved', whenText(ev, i))); if (n.cost !== i.cost) q.push(note(db, ev, id, me, 'price', i.cost || 'not listed'));
    if (q.length) await db.batch(q); return { said: n.bad ? 'editednolink' : 'edited', id };
  }
  return {};
}
export const startPlan = (db, id, plan) => plan.length ? db.batch(plan.map(([kind, title, state]) => db.prepare('INSERT INTO items (event_id, kind, title, state, host, created) VALUES (?,?,?,?,1,?)').bind(id, kind, title, state || (kind === 'job' ? 'set' : 'idea'), Date.now()))) : null;
// Puts the usual roles on a trip that has none yet, whether it's new or just switched over. Any that were ever there are left alone.
export const startRoles = (db, id, now = Date.now()) => db.batch(ROLES.map(([title, note, room, mins, ends]) => db.prepare("INSERT INTO items (event_id, kind, title, note, room, mins, ends, state, host, created) SELECT ?1, 'role', ?2, ?3, ?4, ?5, ?6, 'set', 1, ?7 WHERE NOT EXISTS (SELECT 1 FROM items WHERE event_id = ?1 AND kind = 'role' AND created < ?7)").bind(id, title, note, room, mins, ends || 0, now)));
export const datesMoved = (db, ev, was, told) => ev.details.trip ? note(db, ev, null, 0, told ? 'dates-told' : 'dates', was).run() : null;
// Cars a guest put on the plan that other people have seats in. Nobody should be left standing on a curb.
export const carsOf = (ev, g) => (ev.items || []).filter((i) => i.kind === 'ride' && i.by === g.id && i.state !== 'off').map((i) => ({ title: i.title, who: i.people.map((p) => ev.guests.find((x) => x.id === p.guest_id)?.name).filter(Boolean), host: !!i.host_in })).filter((c) => c.who.length || c.host);
// What goes home with the person who offered it.
const LEAVES = "'ride', 'perk', 'been', 'drive', 'help', 'console', 'game', 'extra'";
// Anyone who can't make it lets go of what they'd taken, and a car whose driver isn't coming comes off the plan.
export async function letGo(db, ev) {
  const no = "(SELECT id FROM guests WHERE event_id = ?1 AND status = 'no')", cars = `event_id = ?1 AND kind IN (${LEAVES}) AND state <> 'off' AND by IN ${no}`;
  await db.batch([db.prepare(`INSERT INTO item_news (event_id, item_id, at, by, did, was) SELECT event_id, id, ?2, by, 'off', '' FROM items WHERE ${cars}`).bind(ev.id, Date.now()),
    db.prepare(`UPDATE items SET was = state, state = 'off', off = 'g', rev = rev + 1 WHERE ${cars}`).bind(ev.id), db.prepare(`DELETE FROM item_people WHERE guest_id IN ${no}`).bind(ev.id)]);
}
// Before a guest is deleted. Their ideas go too. What the host had settled stays, because people are counting on it, without the note or the name.
export async function forgetPlanOf(db, ids) {
  for (const id of ids) await db.batch([
    db.prepare("INSERT INTO item_news (event_id, item_id, at, by, did, was) SELECT event_id, id, ?2, NULL, 'off', '' FROM items WHERE by = ?1 AND kind = 'ride' AND state <> 'off'").bind(id, Date.now()),
    db.prepare("UPDATE items SET title = 'A ride', note = '', link = '', was = CASE state WHEN 'off' THEN was ELSE state END, state = 'off', off = 'h', rev = rev + 1 WHERE by = ? AND kind = 'ride'").bind(id),
    db.prepare("DELETE FROM items WHERE by = ? AND kind <> 'ride' AND (state <> 'set' OR kind IN ('perk', 'been', 'drive', 'help', 'console', 'game', 'extra'))").bind(id), db.prepare("UPDATE items SET note = '', link = '', rev = rev + 1 WHERE by = ? AND state = 'set'").bind(id), db.prepare('UPDATE item_news SET by = NULL WHERE by = ?').bind(id)]);
}
export const purgePlan = (db, id) => [db.prepare('DELETE FROM item_people WHERE item_id IN (SELECT id FROM items WHERE event_id = ?)').bind(id), db.prepare('DELETE FROM item_news WHERE event_id = ?').bind(id), db.prepare("UPDATE items SET note = '', link = '' WHERE event_id = ? AND host = 0").bind(id)];

/* ---------- showing it ---------- */
const fold = (id, title, said, body, open) => h`<details class="fold part"${open && new Raw(' open')}><summary><h3>${title}</h3><small>${said || 'Nothing yet'}</small></summary><div id="f-${id}">${body}</div></details>`;
const form = (at, act, i, button, cls = '') => h`<form method="post" action="${at}"><input type="hidden" name="do" value="${act}"><input type="hidden" name="item" value="${i.id}"><button${cls && h` class="${cls}"`}>${button}<span class="sr">: ${i.title}</span></button></form>`;
const crowd = (people) => { const named = people.filter((p) => p.name || p.me), rest = people.length - named.length; return [...named.map((p) => `${p.me ? 'you' : p.name}${p.plus ? ` +${p.plus}` : ''}${p.maybe ? ' (maybe)' : ''}`), rest && (rest === 1 ? `${named.length ? 'one more' : 'one'} guest` : `${rest}${named.length ? ' more' : ''} guests`)].filter(Boolean).join(', '); };
const free = (i) => i.left === null || i.left === undefined || i.state !== 'set' ? '' : i.over ? `${i.over} more than there's room for` : i.left ? `${i.left} ${KINDS[i.kind].left}${i.left === 1 ? '' : 's'} left` : 'Full';
function fields(k, p, i = {}) {
  const K = KINDS[k], rooms = k === 'ride' ? 12 : 20;
  return h`<label>What is it?<input name="title" required maxlength="100" value="${i.title}" placeholder="${K.eg}"></label>
  ${k === 'perk' && h`<p class="hint">Never put a member number or a password here. Most perks only work on the same booking, and some have rules about who can use them, so check before anyone counts on it.</p>`}${k !== 'job' && !ASIDE.has(k) && h`<div class="two">${p.days.length > 1 ? h`<label>Day<select name="day"><option value="0">Not sure</option>${p.days.map((d, n) => h`<option value="${n + 1}"${i.day === n + 1 && new Raw(' selected')}>${d}</option>`)}${i.day > p.days.length && h`<option value="${i.day}" selected>Day ${i.day}</option>`}</select></label>` : h`<input type="hidden" name="day" value="1">`}<label>Time<input type="time" name="time" value="${i.time}"></label></div>`}
  ${K.room && h`<label>${K.room}<select name="room"><option value="0">Not sure</option>${[...Array(rooms)].map((_, n) => h`<option value="${n + 1}"${(i.room ?? (k === 'ride' ? 3 : 0)) === n + 1 && new Raw(' selected')}>${n + 1}</option>`)}${i.room > rooms && h`<option value="${i.room}" selected>${i.room}</option>`}</select></label>`}
  ${(k === 'stay' || k === 'do') && p.trip !== 'day' && h`<label>Near which town? <small>if it isn't the main one</small><input name="place" maxlength="80" value="${i.place}"></label>`}${k === 'stay' && p.days.length > 2 && h`<label>How many nights?<select name="nights"><option value="0">Until the end</option>${p.days.slice(1).map((_, n) => h`<option value="${n + 1}"${i.nights === n + 1 && new Raw(' selected')}>${n + 1}</option>`)}</select></label>`}
  ${k !== 'job' && !ASIDE.has(k) && h`<label>Cost per person <small>optional</small><input name="cost" maxlength="60" value="${i.cost}" placeholder="About $40"></label>`}
  <label>Link <small>optional</small><input name="link" maxlength="1000" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" value="${i.link}" placeholder="https://"></label>
  <label>Anything to add? <small>optional</small><textarea name="note" rows="2" maxlength="500">${i.note}</textarea></label>`;
}
// A search for one thing on the plan: where to sleep in a town along the way, or the place itself.
function lookUp(i, f) {
  const where = i.place || f.where; if (!where) return '';
  const links = i.kind === 'do' ? [[`Look up ${i.title}`, 'Google', `https://www.google.com/search?q=${encodeURIComponent(`${i.title} ${where} official site tickets`)}`]] : searches('stay', { ...f, ...spotFor(f.ev, i), where });
  return h`<p class="row left">${links.map(([t, by, u]) => h`<a class="btn" href="${u}" rel="noreferrer nofollow">${i.kind === 'do' ? t : `${t} in ${where}`} <small>on ${by}</small></a>`)}</p>`;
}
function thing(i, p, at, o) {
  const K = KINDS[i.kind], idea = i.state === 'idea', who = crowd(i.people || []), info = [[i.on, i.at].filter(Boolean).join(', '), i.place, i.nights > 0 && `${i.nights} ${i.nights === 1 ? 'night' : 'nights'}`, i.cost && `${priced(i.cost)}`].filter(Boolean).join('. ');
  const driver = (i.kind === 'ride' || ASIDE.has(i.kind)) && i.own, can = p.act && !driver && !i.done, full = !i.in && !idea && i.left === 0;
  return h`<li id="i${i.id}"${i.done && h` class="done"`}>${o.at === i.id && o.said && h`<p class="banner" role="status">${o.said}</p>`}<h4>${i.title}</h4><p class="hint">${idea ? 'An idea' : i.kind === 'been' ? 'Ask them' : i.kind === 'perk' ? 'To share' : i.kind === 'job' ? (i.done ? 'Done' : who ? 'Taken care of' : 'Nobody yet') : 'Settled'}${i.by !== undefined && h`. Added by ${i.own ? 'you' : i.by || 'a guest'}`}</p>
  ${info && h`<p>${info}.</p>`}${i.note && h`<p class="pre">${i.note}</p>`}${i.link && h`<p><a class="tap" href="${i.link}" rel="noreferrer nofollow">More at ${new URL(i.link).hostname.replace(/^www\./, '')}</a></p>`}
  ${(who || free(i)) && h`<p>${who && h`<b>${idea ? 'Works for' : K.in}:</b> ${who}. `}${free(i) && `${free(i)}.`}</p>`}
  ${p.act && !i.link && p.find && (i.kind === 'do' || i.place) && lookUp(i, p.find)}
  ${i.moved && i.in && p.act && h`<p class="banner">This moved after you said yes. It was ${i.moved}. Still good?</p>`}
  ${p.act && h`<div class="row left">${i.moved && i.in && form(at, 'still', i, 'Still works', 'solid')}${can && (i.in ? form(at, 'out', i, idea ? 'Not for me after all' : K.leave, 'link') : !full && form(at, 'in', i, idea ? 'Works for me' : i.kind === 'job' && who ? "I'll help" : K.join, p.host || (i.kind === 'job' && who) ? '' : 'solid'))}${i.kind === 'job' && (i.in || i.own || p.host) && form(at, i.done ? 'undone' : 'done', i, i.done ? 'Not done after all' : "It's done", i.done ? 'link' : '')}${p.host && (i.kind === 'stay' || i.kind === 'do') && (idea ? form(at, 'settle', i, 'Go with this', 'solid') : form(at, 'unsettle', i, 'Undecided again', 'link'))}</div>
  ${i.edit && h`<details><summary>Change it<span class="sr">: ${i.title}</span></summary><form method="post" action="${at}"><input type="hidden" name="do" value="edit"><input type="hidden" name="item" value="${i.id}"><input type="hidden" name="rev" value="${i.rev}">${fields(i.kind, p, i)}<button>Save</button></form>${form(at, 'off', i, 'Take it off the plan', 'link')}</details>`}`}</li>`;
}
// The whole plan. `p` comes from planFor, or from another engine, which can look but not touch.
export function planView(p, { at = '', said = '', on, brief } = {}) {
  if (p.games) return deckView(p, { at, said, on, brief });
  if (p.find?.edit) p.find.edit = at.replace(/plan$/, 'edit');
  const live = p.items.filter((i) => i.state !== 'off'), off = p.items.filter((i) => i.state === 'off' && i.back && !ALONE.has(i.kind)), drove = said && [PLAN_SAID.drive, PLAN_SAID.nodrive].includes(said), add = p.act && (p.host || !p.solo), o = { at: on, said };
  const dated = live.filter((i) => i.state === 'set' && !WORK.has(i.kind) && !ASIDE.has(i.kind)), groups = [...new Set(dated.map((i) => i.on || ''))], loose = p.style === 'loose', lines = (k) => live.filter((i) => i.kind === k && (!loose || k !== 'role' || i.people?.length));
  const helped = said && [PLAN_SAID.help, PLAN_SAID.nohelp].includes(said) && said;
  const gist = (k) => k === 'role' ? lines(k).map(roleGist).join('. ') : lines(k).map((i) => `${i.title}${ASIDE.has(k) && (i.own || i.by) ? ` (${[i.own ? 'you' : i.by, ...(i.people || []).filter((x) => x.name || x.me).map((x) => x.me ? 'you' : x.name)].join(', ')})` : ''}${free(i) ? `, ${free(i).toLowerCase()}` : i.state === 'idea' ? ' (an idea)' : ''}`).join('. ');
  const some = Object.keys(KINDS).filter((k) => !ALONE.has(k)).filter((k) => k === 'role' ? (p.style === 'roles' && !brief) || (loose && lines(k).length > 0) : lines(k).length || (!brief && (loose ? k === 'ride' || k === 'job' : k !== 'stay' || p.trip !== 'day')));
  if (brief) return live.length ? h`<section id="plan"><h2>The plan so far</h2><ul class="plan-days">${[...live].map((i) => h`<li>${[i.on, i.at].filter(Boolean).join(', ')}${(i.on || i.at) && ': '}${i.title}${i.cost && `. ${priced(i.cost)}`}</li>`)}</ul><p class="hint">The rest shows once you've replied. It can change as people weigh in, and you'll see what did.</p>${styleBrief(p.style) && h`<p>${styleBrief(p.style)}</p>`}</section>` : h`<section id="plan"><h2>The plan</h2>${styleBrief(p.style) && h`<p>${styleBrief(p.style)}</p>`}<p>It shows once you've replied. It can change as people weigh in, and you'll see what did.</p></section>`;
  return h`<section id="plan"><h2>The plan</h2>${said && !drove && !helped && !live.some((i) => i.id === on) && h`<p class="banner" role="status">${said}</p>`}
  ${p.act && h`<p class="hint">${p.host ? "Everyone who's replied can see this. You settle the ideas." : `Everyone who's replied can see this${add ? ' and add to it' : ''}. ${p.boss} settles the ideas. Your name shows next to what you take, unless you're off the guest list, and then it says "a guest".`}</p>`}
  ${p.style && helpers(p, at, helped)}${p.ends?.length > 0 && h`<div class="ends"><h3>Loose ends</h3><ul>${p.ends.map((t) => h`<li>${t}</li>`)}</ul></div>`}
  ${dated.length > 0 && !loose && fold('days', groups.some(Boolean) ? 'Day by day' : 'Settled so far', dated.map((i) => i.title).join('. '), groups.map((d) => h`${(d || groups.length > 1) && h`<h4>${d || 'No day yet'}</h4>`}<ul class="plan-days">${dated.filter((i) => (i.on || '') === d).map((i) => h`<li>${i.at && h`<b>${i.at}</b> `}${i.title}${i.cost && `. ${priced(i.cost)}`}</li>`)}</ul>`), true)}
  ${some.map((k) => { const K = KINDS[k], quick = add ? K.quick.filter((t) => !p.items.some((i) => i.title === t)).slice(0, 5) : []; return fold('p-' + k, k === 'job' && loose ? 'The list' : K.name, gist(k), h`${k === 'role' && !loose && h`<p class="hint">Take one for the whole trip, or just some days. ${p.shared}</p>`}${lines(k).length ? h`<ul class="things">${[...lines(k).filter((i) => i.state === 'set' && !i.done), ...lines(k).filter((i) => i.state === 'idea'), ...lines(k).filter((i) => i.state === 'set' && i.done)].map((i) => k === 'role' ? roleView(i, p, at, o) : thing(i, p, at, o))}</ul>` : h`<p>${K.empty}</p>`}
  ${p.find && !loose && !WORK.has(k) && !ASIDE.has(k) && searchView(k, p.find, p.items.filter((i) => i.kind === 'perk' && i.state !== 'off').map((i) => `${i.title}${i.own ? ' (yours)' : i.by ? ` (${i.by})` : ''}`))}
  ${quick.length > 0 && h`<form method="post" action="${at}" class="quick"><input type="hidden" name="do" value="add"><input type="hidden" name="kind" value="${k}"><p class="hint">One tap adds it${p.host ? '' : WORK.has(k) || ASIDE.has(k) ? '' : ' as an idea'}.</p><div>${quick.map((t) => h`<button name="title" value="${t}">${t}</button>`)}</div></form>`}
  ${add && !(k === 'role' && loose) && h`<details class="adder"><summary>${K.add}</summary><form method="post" action="${at}"><input type="hidden" name="do" value="add"><input type="hidden" name="kind" value="${k}">${k === 'role' ? roleFields() : fields(k, p)}${p.host && (k === 'stay' || k === 'do') && h`<label class="check"><input type="checkbox" name="set" value="1"><span>This one's settled</span></label>`}<button class="solid">Add it</button></form></details>`}`, (k === 'role' && !loose) || lines(k).some((i) => i.id === on || (i.moved && i.in))) + (k === 'ride' && p.trip === 'road' ? driveView(p, { at, said: drove && said, edit: p.host && at.replace(/plan$/, 'edit') }) : ''); }).map((x) => new Raw(x))}
  ${p.act && p.trip !== 'day' && !loose && insuranceView()}${p.act && !loose && toolsView(p.trip !== 'day')}
  ${off.length > 0 && h`<details><summary>Off the plan (${off.length})</summary><ul class="things">${off.map((i) => h`<li id="i${i.id}"><h4>${i.title}</h4>${form(at, 'back', i, 'Put it back')}</li>`)}</ul></details>`}</section>`;
}
export const newsView = (p, at) => p?.news.length > 0 && h`<section class="tix news"><h2>Since you last looked</h2><ul>${p.news.map((n) => h`<li>${n.id ? h`<a href="#i${n.id}">${n.text}</a>` : n.text}</li>`)}</ul><form method="post" action="${at}"><input type="hidden" name="do" value="seen"><button>Got it</button></form></section>`;
// For the host: an update that's already written, sent only when they press the button.
export const tellView = (ev, at) => { const n = newsSince(ev, Math.max(ev.told, Math.min(...ev.guests.map((g) => g.created)))); return n.length > 0 && h`<section><h2>Tell everyone what's changed</h2><p>Guests see changes when they open their page. These haven't been emailed to anyone, so send one when it's worth it.</p><form method="post" action="${at}"><label>Your update<textarea name="text" rows="${Math.min(12, n.length + 4)}" required maxlength="3000">${updateText(n)}</textarea></label><button>Email this to everyone coming${ev.guests.some((g) => g.email && g.status === 'maybe') && ', and the maybes'}</button></form></section>`; };
const updateText = (n) => `A few things on the plan have changed:\n\n${n.map((x) => `- ${x.text}`).join('\n')}\n\nThe whole plan is on your page, at the link below.`;
