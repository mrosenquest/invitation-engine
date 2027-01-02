import { typeset } from './punctuation.js';
// The optional "good to know" details on an invite: key, label, example, and whether it hides along with the address.
export const DETAILS = [
  ['space', 'The space', 'Backyard with a fire going, some chairs, some standing. Dress warm.'],
  ['flow', 'How it goes', 'People drift in from 7. Food around 7:30. Games after that. Winding down by 10.'],
  ['food', 'Food', 'Chili, one pot without meat. Bread. Too many cookies.'],
  ['drinks', 'Drinks, THC and staying sober', 'Seltzer and NA beer in the fridge, wine on the counter.'],
  ['animals', 'Animals', 'A dog who will want to meet you, and two cats who won\'t.'],
  ['access', 'Bathrooms and access', 'One bathroom on the main floor. Four steps up from the street, no elevator.'],
  ['bring', 'What to bring', 'Just yourself, or a game you want tested.'],
  ['after', 'Afterward', 'Pie at the place on the corner, for anyone who still has words left.'],
  // Everything from here down is "Getting there", and hides along with the address.
  ['meet', 'Meeting up', 'Under the big clock at 6:45. I\'ll be the one with the green scarf.', true],
  ['train', 'By train', 'Line, stop and which exit. Then the walk: which way to turn, how long it takes.', true],
  ['bus', 'By bus', 'Routes and the stop to get off at, one per line.', true],
  ['bike', 'By bike', 'Where to lock up, and the nearest bike share dock.', true],
  ['car', 'By car', 'Where parking is easy, and where it is not.', true],
  ['door', 'Finding the door', 'Side gate on the right, then follow the noise.', true],
  ['home', 'Getting home', 'What still runs late, and roughly how often.', true],
];
// Going out instead of staying in: which boxes make sense for which.
const HOME_ONLY = new Set(['animals', 'door']), OUT_ONLY = new Set(['after', 'meet']);
export const fits = (k, out) => !(out ? HOME_ONLY : OUT_ONLY).has(k);
// What guests see over each part. THC is only named when there's some on offer, so a pizza night doesn't bring it up.
const offersThc = (t) => /\b(thc|edibles?|weed|cannabis)\b/i.test(String(t || '').replace(/\b(no|without|free of) (thc|edibles?|weed|cannabis)\b/gi, ''));
export const label = (k, l, d) => k === 'space' && d?.out ? 'The place' : k === 'drinks' ? (offersThc(d?.drinks) ? 'Drinks and THC' : 'Drinks') : l;

// Tickets. The site never sells one or touches the money. It just says who's doing what, and by when.
export const TICKETS = [
  ['', 'No tickets needed'],
  ['own', 'Everyone buys their own'],
  ['book', 'Free, but everyone reserves a spot'],
  ['buy', "I'll buy, and people pay me back"],
  ['mine', 'I have them, and people pay me back'],
  ['door', 'Pay at the door'],
];
export const selfServe = (d) => d?.tickets === 'own' || d?.tickets === 'book';
export const hostBuys = (d) => d?.tickets === 'buy' || d?.tickets === 'mine';
// Money and deadlines are always said plainly. No jokes in here.
export function ticketFacts(d = {}, host, tz) {
  const t = d.tickets, day = d.buyby && when({ date: d.buyby }), late = d.buyby && d.buyby < new Date().toLocaleDateString('en-CA', { timeZone: validTz(tz) ? tz : 'UTC' });
  return [
    { own: 'Everyone buys their own ticket.', book: "It's free, but you need to reserve your own spot.", buy: `${host} is buying the tickets for whoever says yes.`, mine: `${host} already has the tickets.`, door: 'Pay at the door. Nothing to buy ahead.' }[t],
    d.price && `Cost per person: ${d.price}`,
    hostBuys(d) && (d.price ? `You'd pay ${host} back for yours. Say yes when you're sure, or maybe until then.` : `${host} hasn't said what yours would cost. Ask before you say yes.`),
    day && t && t !== 'door' && (late ? `The deadline was ${day}. Check with ${host} before you count on a ticket.` : selfServe(d) ? `Get yours by ${day}.` : `Say yes by ${day}.`),
  ].filter(Boolean);
}
// The same thing in a line or two, for right above the answer buttons. Somebody who skips to answering still sees it.
export function costLine(d = {}, host) {
  const t = d.tickets, c = d.price && priced(d.price).replace(/\.$/, '');
  if (t === 'own') return `You'd buy your own ticket${c ? `: ${c}` : ''}.`;
  if (t === 'book') return "It's free, but you need to reserve your own spot.";
  if (t === 'door') return `You'd pay at the door${c ? `: ${c}` : ''}.`;
  if (hostBuys(d)) return `${host} ${t === 'mine' ? 'has' : 'is buying'} the tickets${c ? `: ${c}. You'd pay ${host} back` : ", and hasn't said what yours would cost. Ask before you say yes"}.`;
  return c ? `What it costs: ${c}.` : '';
}
export const webLink = (v) => { try { const u = new URL(v); return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') && !u.username ? u.href.slice(0, 1000) : ''; } catch { return ''; } };

// Permission slips. Hosts tick them, guests read them and breathe out.
export const RULES = [
  ['leave', 'Leave whenever you like. No goodbye lap.'],
  ['late', "There's no such thing as late.", 'home'],
  ['quiet', "There's a quiet spot. Use it any time.", 'home'],
  ['wander', 'Wander off alone for a bit. We\'ll find each other again.', 'out'],
  ['after', 'The part afterward is optional. Truly.', 'out'],
  ['cost', "If money's tight, just tell me.", 'out'],
  ['listen', 'Sitting and listening counts as taking part.'],
  ['circle', 'No icebreakers. No going around the circle.'],
  ['dry', "Drinking or not, you're good here."],
  ['bail', "Can't make it on the day? That's okay."],
];
// Plain safety lines that follow certain answers around, whoever typed them. No jokes in here.
export const cautions = (d) => { const t = String(d?.drinks || ''); return [
  /\bpoppers\b/i.test(t.replace(/jalape\S*\s+poppers/gi, '')) && !/\bno poppers\b/i.test(t) && "Never take poppers with Viagra, Cialis or anything like them: together they can drop your blood pressure dangerously. Don't swallow them.",
  /\bedibles\b/i.test(t) && !/\bno edibles\b/i.test(t) && 'Edibles can take two hours to hit. Wait before having more.'].filter(Boolean); };
// Whether this guest might come: a yes, a maybe, or any date that could work. Only they see who else might.
export const might = (ev, g) => ev.final ? g.status === 'yes' || g.status === 'maybe' : !Object.keys(g.votes || {}).length || Object.values(g.votes).some((v) => v !== 'no');
// What a host's own place is made of. It's the same from one night to the next, so it can be kept. Food and the plan can't.
export const HOUSE = ['map', 'access', 'animals', 'train', 'bus', 'bike', 'car', 'door', 'home'];
// The last look before an invite can be shared: the parts guests plan around. Stairs and animals are asked about at home even
// when they're blank, because a thorough-looking invite that doesn't mention them reads as "none". How many people, plus ones and the
// guest list are on it every time, since a template sets those too and the host may never have opened that part of the form. Every
// line a template or the site puts on an invite has to show up there. If the host couldn't have known about it, it can't go out. A host's
// own template can also make it repeat, let guests pass it along, or carry ticket notes and what's on deck. Those show when they're set.
const PLANS_AROUND = ['access', 'animals', 'food', 'drinks', 'space', 'flow', 'bring', 'meet', 'after'];
export function toCheck(ev) {
  const d = ev.details || {}, out = !!d.out;
  return { keys: PLANS_AROUND.filter((k) => fits(k, out) && (d[k] || k === 'access' || k === 'animals')), pledges: rulesOf(d),
    money: !!(d.tickets || d.price || (out && !d.trip)), hours: !d.trip && ev.options.some((o) => o.time),
    repeat: !!ev.repeat && !d.trip, pass: !!ev.shareable, tix: !!d.tix, deck: gaming(d) && !!(+d.tvs || +d.consoles || d.systems || d.games || sharing(d)) };
}
export const rulesOf = (d) => { const on = new Set(String(d?.rules || '').split(',')); return RULES.filter(([k]) => on.has(k)); };
export const REPEATS = [['', "Doesn't repeat"], ['week', 'Every week'], ['two', 'Every other week'], ['month', 'Every month, same weekday']];
const add = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const nth = (date) => Math.ceil(+date.slice(8) / 7);
export function nextDate(date, rep) {
  if (rep === 'week') return add(date, 7);
  if (rep === 'two') return add(date, 14);
  // Same weekday of the month: "second Tuesday". A fifth Tuesday means the last one.
  const want = nth(date); let d = add(date, 28);
  if (d.slice(0, 7) === date.slice(0, 7)) d = add(d, 7);
  if (want >= 5) { while (add(d, 7).slice(0, 7) === d.slice(0, 7)) d = add(d, 7); } else while (nth(d) < want) d = add(d, 7);
  return d;
}
export const repeatText = (rep, date) => rep === 'week' ? 'Every week' : rep === 'two' ? 'Every other week' : rep === 'month' ? `${['First', 'Second', 'Third', 'Fourth', 'Last'][nth(date) - 1]} ${part(date, { weekday: 'long' })} of the month` : '';
// These have to be a certain shape, whether they came from a form or from someone else's engine.
const SOME = (v) => /^[1-8]$/.test(v) ? v : '';
const SHAPE = { style: (v) => v === 'roles' || v === 'loose' ? v : '', miles: (v) => /^[1-9]\d{0,3}$/.test(v) ? v : '', tvs: SOME, consoles: SOME, gear: (v) => v === 'yes' || v === 'no' ? v : '', systems: (v) => v.slice(0, 1200), games: (v) => v.slice(0, 1200), trip: (v) => ['day', 'road', 'stay'].includes(v) ? v : '', solo: (v) => v === '1' ? v : '', dest: (v) => v.replace(/\s+/g, ' ').slice(0, 80), out: (v) => v === '1' ? v : '', tickets: (v) => TICKETS.some(([k]) => k === v) ? v : '', link: webLink, buyby: (v) => validDate(v) ? v : '', price: (v) => v.replace(/\s+/g, ' ').slice(0, 60), pay: (v) => v.replace(/\s+/g, ' ').slice(0, 200), tix: (v) => v.slice(0, 1200), spots: (v) => /^[1-9]\d{0,2}$/.test(v) ? v : '' };
export const details = (x) => Object.fromEntries([...DETAILS.map(([k]) => k), 'map', 'rules', 'scene', ...Object.keys(SHAPE)].map((k) => [k, x?.[k]]).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [k, SHAPE[k] ? SHAPE[k](v.trim()) : v.trim().slice(0, 1200)]).filter(([, v]) => v));


// A night around a screen and controllers gets a list of what's set up, and who's bringing what.
export const gaming = (d) => d?.scene === 'console' && !d.out;
// Whether guests are asked what they're bringing. That's for the host to say, so without a yes the invite doesn't mention it.
export const sharing = (d) => gaming(d) && d.gear === 'yes';
// Opens the guest's own maps app with transit already picked. Nothing is sent anywhere until they tap it.
export const mapLinks = (addr) => { const a = encodeURIComponent(addr); return [
  ['Google Maps', `https://www.google.com/maps/dir/?api=1&destination=${a}&travelmode=transit`], ['Apple Maps', `https://maps.apple.com/?daddr=${a}&dirflg=r`]]; };

// Escaping templates, time zones, calendar files, small crypto helpers.
export class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const put = (v) => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(put).join('') : v === false || v == null ? '' : esc(v);
export const h = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? put(v[i]) : ''), ''));

const ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
// The box says "per person", but people type things like "$900 for all of us". Only a bare price gets the words added.
export const priced = (c) => /[a-z]{2,}/i.test(String(c).replace(/\b(about|around|roughly|approx|maybe|under|over|up|to|or|from|night|nightly|day|daily|usd|cad|mxn|eur|gbp|aud|jpy|dollars?|bucks|euros?|pounds?)\b/gi, '')) ? c : `${c} per person`;
export const rid = (n) => {
  let out = '';
  while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && out.length < n) out += ABC[b % 31];
  return out;
};
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function hmac(key, msg) {
  const e = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', e.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, e.encode(msg)));
}
export const same = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

export const validTz = (tz) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return !!tz; } catch { return false; } };
function offset(ms, tz) {
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(ms)) p[x.type] = +x.value;
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
export function toUtc(date, time, tz) {
  const [y, m, d] = date.split('-').map(Number), [H, M] = (time || '00:00').split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, H, M);
  const guess = wall - offset(wall, tz);
  return wall - offset(guess, tz);
}
export const DATE = /^\d{4}-\d\d-\d\d$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const validDate = (d) => { if (!DATE.test(d)) return false; const x = new Date(d + 'T00:00:00Z'); return !isNaN(x) && x.toISOString().slice(0, 10) === d; };
const part = (date, o) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(new Date(date + 'T00:00:00Z'));
export const bits = (date) => ({ dow: part(date, { weekday: 'short' }), day: part(date, { day: 'numeric' }), mon: part(date, { month: 'short' }) });
export const clock = (t) => { if (!t) return ''; if (t === '12:00') return 'noon'; if (t === '00:00') return 'midnight'; const [H, M] = t.split(':').map(Number); return `${H % 12 || 12}${M ? ':' + String(M).padStart(2, '0') : ''} ${H < 12 ? 'am' : 'pm'}`; };
const long = (d) => part(d, { weekday: 'long', month: 'long', day: 'numeric' });
// For the card on a texted link, where there isn't much room.
export const brief = (o) => { const d = (x) => { const b = bits(x); return `${b.dow}, ${b.mon} ${b.day}`; }; return `${d(o.date)}${o.last ? ` to ${d(o.last)}` : o.time ? `, ${clock(o.time)}` : ''}`; };
// A trip has a last day as well.
export const when = (o) => `${long(o.date)}${o.time ? ', ' + clock(o.time) : ''}${o.last ? `${o.time ? ',' : ''} to ${long(o.last)}` : ''}`;
export const until = (o, hrs) => { if (!o.time || o.last || hrs >= 12) return ''; const [H, M] = o.time.split(':').map(Number), m = (H * 60 + M + Math.round(hrs * 60)) % 1440; return clock(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`); };
export const startOf = (o, tz) => toUtc(o.date, o.time, tz);
export const endOf = (o, tz, hrs) => o.last ? toUtc(o.last, '23:59', tz) : o.time ? startOf(o, tz) + hrs * 36e5 : toUtc(o.date, '23:59', tz);

export function ics(ev, opt, origin, { cancelled = false, location } = {}) {
  const t = (s) => typeset(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n').replace(/\r/g, '');
  const z = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
  const day = (d, add = 0) => new Date(Date.parse(d + 'T00:00:00Z') + add * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const s = startOf(opt, ev.tz);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Invitation Engine//EN', `METHOD:${cancelled ? 'CANCEL' : 'PUBLISH'}`, 'BEGIN:VEVENT',
    `UID:${ev.slug}@${new URL(origin).hostname}`, `SEQUENCE:${ev.seq}`, `DTSTAMP:${z(Date.now())}`,
    ...(opt.time && !opt.last ? [`DTSTART:${z(s)}`, `DTEND:${z(s + ev.hours * 36e5)}`] : [`DTSTART;VALUE=DATE:${day(opt.date)}`, `DTEND;VALUE=DATE:${day(opt.last || opt.date, 1)}`]),
    `SUMMARY:${t(ev.title)}`, `DESCRIPTION:${t(ev.description)}`, ...(location ? [`LOCATION:${t(location)}`] : []), `URL:${origin}/e/${ev.slug}`,
    `STATUS:${cancelled ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT', 'END:VCALENDAR'];
  const enc = new TextEncoder();
  const fold = (l) => { let out = '', n = 0; for (const c of l) { const b = enc.encode(c).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += c; n += b; } return out; };
  return lines.map(fold).join('\r\n') + '\r\n';
}
