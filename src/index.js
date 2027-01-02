import { rid, hmac, same, validDate, TIME, validTz, when, startOf, endOf, ics, details, DETAILS, RULES, nextDate, webLink, selfServe, hostBuys, toUtc, brief, toCheck, rulesOf, HOUSE, gaming } from './util.js';
import { ensure, settings, setting, load, publicView, askView, openTo, replyView, all, one, run, makeNext, isRepeat, bySoon } from './db.js';
import { queue, flush, write, mailOn, deliver, nextUp, mineMail, welcomeMail, askMail } from './mail.js';
import * as V from './views.js';
import { demo, dinner } from './demo.js';
import { change, letGo, forgetPlanOf, purgePlan, startPlan, startRoles, datesMoved, carsOf, planFor, PLAN_SAID, kindsOf } from './trips.js';
import { changeCosts } from './costs.js';
import { typesetPage, plain } from './punctuation.js';
import { count, tallyUp, SKIP } from './visits.js';
import { unpack, TEMPLATES, SCENES, sceneFits, join } from './templates.js';
import { MINE, MOST_KEPT, clean as tidy, fromEvent, fromForm as templateFrom, shelf, mine as kept, keep, rewrite, toss } from './shelf.js';

const HEADERS = {
  'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'same-origin', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex',
  'content-security-policy': "default-src 'none'; style-src 'self'; font-src 'self'; script-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const html = (b, status = 200, extra = {}) => new Response(b, { status, headers: { ...HEADERS, ...extra } });
// Every page asks search engines to leave it out, unless it's the front page, About or the demo's welcome, on the maker's own
// site. Somebody else's copy is theirs, and not for us to put in a search engine. Invites and personal pages are never listed.
const front = (b, env) => env.MADE_BY && !env.BETA ? html(b.replace('<meta name="robots" content="noindex">', ''), 200, { 'x-robots-tag': 'all' }) : html(b);
const json = (b, status = 200) => Response.json(b, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const go = (to, extra = {}) => new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store', 'referrer-policy': 'same-origin', ...extra } });
const missing = () => html(V.simple('Not here', "That link doesn't go anywhere. It may have been deleted, or part of it got cut off."), 404);
const cookie = (req, k) => (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(k + '='))?.slice(k.length + 1);
const str = (v, max) => (typeof v === 'string' ? v : '').replace(/\r\n/g, '\n').replace(/[\0\x08\x0b\x0c\x7f]/g, '').trim().slice(0, max);
const oneLine = (v, max) => str(v, max * 2).replace(/\s+/g, ' ').slice(0, max);
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.trunc(Number(v)) || 0));
const EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]{2,}$/;
const MSG = { saved: 'Saved.', cargone: "Saved. Your ride is off the plan, and anyone who had a seat will see that on their page.", fixed: 'Changed. A fresh link is on its way to your inbox.', counting: 'Counting from now on.', notcounting: 'Stopped. What was already counted is still here.', skipped: "You won't be counted here.", unskipped: "You'll be counted here again once you sign out.", cleared: 'Cleared. Back to zero.', replied: 'Got it. Nothing else to do.', yes: "The lamp's on for you.", maybe: 'Maybe is a real answer. Change it here once you know.', no: "Thanks for letting us know. Hope to see you another time.", created: 'Your invite is ready to share.', kept: 'Kept. It fills itself in next time you have people over.', forgot: 'Forgotten. Invites you already made keep what they say.', shelved: "Kept. It's at the top of the list when you make an invite.", rewritten: 'Saved. Invites you already made keep what they say.', tossed: 'Deleted. Invites you already made keep what they say.', locked: 'Date set.', sent: 'On its way.', cancelled: 'Event canceled.', deleted: 'Deleted.', removed: 'Removed.', welcomed: 'Added. An email with their link is on its way.', asked: "Asked. That was the hard part.", undone: 'Taken back.', still: 'Good. Nothing else to do.', later: "Done. When there's something you can ask about, it'll be with all your invites.", openon: "Things you can ask to come to will show up here. We won't email you about them.", openoff: "Done. You won't see those here.", letin: "They're in, and an email is on its way.", passed: "Taken care of. They'll get a kind note.", tested: 'Test email sent. Check your inbox.' };

// Says how many people just got an email, so nobody has to wonder or send it twice.
const heard = (url) => { const m = url.searchParams.get('m'), n = int(url.searchParams.get('n'), 0, 300), who = n === 1 ? '1 person' : `${n} people`; return !n ? MSG[m] : m === 'sent' ? `On its way to ${who}.` : `${MSG[m] || ''} Emailed ${who}.`.trim(); };

/* ---------- replies: one path for people and for other engines ---------- */
function readReply(b, ev) {
  const r = { name: oneLine(b.name, 60), note: str(b.note, 500), plus: ev.plus_ones ? int(b.plusOnes, 0, 5) : 0, status: null, votes: {}, ticket: selfServe(ev.details) && typeof b.ticket === 'boolean' ? +b.ticket : null, listed: ev.show_names && typeof b.listed === 'boolean' ? +b.listed : null };
  if (!r.name) return { error: 'Add your name so the host knows who you are.' };
  const ok = (x) => ['yes', 'maybe', 'no'].includes(x);
  if (ev.final) { if (!ok(b.status)) return { error: "Pick whether you're in, a maybe, or can't make it." }; r.status = b.status; }
  else for (const o of ev.options) r.votes[o.id] = !gone(o, ev) && ok(b.votes?.[o.id]) ? b.votes[o.id] : 'no';
  return r;
}
const gone = (o, ev) => endOf(o, ev.tz, ev.hours) < Date.now();
// Spots, when the host only has so many. Checked again inside the write, so two people can't take the last one.
const full = (ev, s) => `${ev.left ? `There ${ev.left === 1 ? 'is one spot' : `are ${ev.left} spots`} left.` : 'Every spot is taken.'} Say maybe, and ${ev.owner_name || s.host} will know you'd like in if one opens up.`;
const ROOM = "(SELECT COALESCE(SUM(1 + plus_ones), 0) FROM guests WHERE event_id = ? AND status = 'yes' AND id <> ?) + ? <= ?";
const fromForm = (f) => ({ via: f.get('via') || '', listed: f.has('names') ? !f.get('unlisted') : undefined, ticket: f.has('tix') ? !!f.get('ticket') : undefined, follow: !!f.get('follow'), open: !!f.get('openok'), name: f.get('name'), email: f.get('email'), note: join(f.getAll('c_note'), f.get('d_note') ?? f.get('note')), plusOnes: Number(f.get('plus')) || 0, status: f.get('status'), votes: Object.fromEntries([...f].filter(([k]) => k.startsWith('v_')).map(([k, v]) => [k.slice(2), v])) });
const votes = (db, id, ev, r) => ev.final ? [] : ev.options.map((o) => db.prepare('INSERT INTO votes VALUES (?1,?2,?3) ON CONFLICT DO UPDATE SET answer = ?3').bind(id, o.id, r.votes[o.id]));
const shut = (ev) => ev.cancelled ? 'This event was canceled.' : ev.over ? 'This event is over.' : '';

// A guest's own link to pass along. It says whose it is without giving away their private one.
const shareCode = async (s, g) => `${g.id.toString(36)}-${(await hmac(s.secret, 'share:' + g.token)).slice(0, 12)}`;
const shareLink = async ({ s, origin }, ev, g) => ev.shareable && !ev.cancelled && !ev.over && g.status !== 'no' ? `${origin}/e/${ev.slug}?from=${await shareCode(s, g)}` : '';
async function sharedBy(s, ev, code) {
  const g = ev.shareable && typeof code === 'string' && /^[a-z0-9]{1,11}-[0-9a-f]{12}$/.test(code) && ev.guests.find((x) => x.id === parseInt(code, 36));
  return g && same(code, await shareCode(s, g)) ? g : null;
}
const SHARING = (ev) => `If two of you share an address, each reply needs its own${ev.plus_ones ? ', or one of you can bring the other as a plus one' : ''}.`;
async function addReply(c, ev, b, engine) {
  const { env, s, origin } = c, r = readReply(b, ev), email = engine ? null : str(b.email, 200).toLowerCase();
  if (shut(ev)) return { error: shut(ev) };
  if (r.error) return r;
  if (!engine && !EMAIL.test(email)) return { error: "That email address doesn't look right." };
  const old = email && ev.guests.find((g) => g.email === email);
  if (old) {
    if (!mailOn(s)) return { error: `That email has already replied. Use the private link from last time, or ask ${s.host}. ${SHARING(ev)}` };
    const recent = await one(env.DB, 'SELECT v FROM settings WHERE k = ?', 'link:' + old.id);
    if (!recent || Date.now() - recent.v > 6e5) { await setting(env.DB, 'link:' + old.id, String(Date.now())); await queue(env, s, write('link', ev, s, origin, old)); }
    return { error: `That email has already replied. We sent the private link to it again, so you can change that answer from there. ${SHARING(ev)}` };
  }
  if (ev.guests.length >= 300 || ev.guests.filter((g) => g.created > Date.now() - 6e5).length >= 40) return { error: 'Too many replies at once. Try again in a few minutes.' };
  const by = await sharedBy(s, ev, b.via), token = rid(28), need = r.status === 'yes' && ev.spots ? 1 + r.plus : 0;
  let g;
  try { g = await one(env.DB, 'INSERT INTO guests (event_id, token, name, email, engine, status, plus_ones, note, created, ticket, listed, via) SELECT ?,?,?,?,?,?,?,?,?,?,?,?' + (need ? ` WHERE ${ROOM}` : '') + ' RETURNING *', ev.id, token, r.name, email, engine ? 1 : 0, r.status, r.plus, r.note, Date.now(), r.ticket || 0, r.listed || 0, by ? by.id : null, ...(need ? [ev.id, 0, need, ev.spots] : [])); }
  catch (e) { if (/UNIQUE/.test(e.message)) return { error: 'That email has already replied.' }; throw e; }
  if (!g) return { error: full(await load(env.DB, 'id', ev.id), s) };
  const v = votes(env.DB, g.id, ev, r); if (v.length) await env.DB.batch(v);
  // The form doesn't ask about open events any more, but one that was already on someone's screen might.
  if (email) { await run(env.DB, 'DELETE FROM asks WHERE event_id = ? AND email = ?', ev.id, email); if (mailOn(s)) await meet(env.DB, ev, email, r.name, b.open === true); }
  await queue(env, s, write('confirm', ev, s, origin, g));
  if (b.follow && email && ev.repeat) await run(env.DB, 'INSERT INTO followers (series, email, name, token) VALUES (?,?,?,?) ON CONFLICT DO NOTHING', ev.series || ev.slug, email, r.name, rid(28));
  await alertHost(c, ev, g, r, 'replied', by);
  return { token, status: r.status };
}
// Remembers whose guest someone is, but only if they've asked to see open events, now or before.
const meet = (db, ev, email, name, says) => run(db, 'INSERT INTO known (email, owner, name, created) SELECT ?1, ?2, ?3, ?4 WHERE ?5 = 1 OR EXISTS (SELECT 1 FROM known WHERE email = ?1) ON CONFLICT DO NOTHING', email, ev.owner || '', name, Date.now(), says ? 1 : 0);
async function changeReply(c, ev, g, b) {
  const { env } = c, r = readReply(b, ev);
  if (shut(ev)) return { error: shut(ev) };
  if (r.error) return r;
  // Someone who's already in keeps their spot, and the host can always squeeze one more in.
  const need = r.status === 'yes' && ev.spots && !c.host && 1 + r.plus > (g.status === 'yes' ? 1 + g.plus_ones : 0) ? 1 + r.plus : 0;
  const [u] = await env.DB.batch([env.DB.prepare(`UPDATE guests SET moved = '', name = ?, note = ?, plus_ones = ?, status = ?, ticket = COALESCE(?, ticket), listed = COALESCE(?, listed) WHERE id = ?${need ? ` AND ${ROOM}` : ''}`).bind(r.name, r.note, r.plus, r.status, r.ticket, r.listed, g.id, ...(need ? [ev.id, g.id, need, ev.spots] : [])), ...votes(env.DB, g.id, ev, r)]);
  if (!u.meta.changes) return { error: full(await load(env.DB, 'id', ev.id), c.s) };
  const cars = r.status === 'no' ? carsOf(ev, g) : [];
  if (r.status === 'no') await letGo(env.DB, ev);
  if (!c.host) await alertHost(c, ev, { ...g, name: r.name }, r, 'changed their reply', null, stranded(cars));
  return { m: cars.length ? 'cargone' : 'saved' };
}
const stillGood = (db, g) => run(db, "UPDATE guests SET moved = '' WHERE id = ?", g.id);
// For the host, when a car leaves the plan with people in it.
const stranded = (cars) => cars.filter((x) => x.who.length).map((x) => `${x.who.join(', ')} had a seat in ${x.title}, which is off the plan now. Their page says so, but they haven't been emailed.`).join('\n');
// Someone who was still expected has deleted their reply. The host hears once, and nothing else about them is kept.
async function alertGone(c, ev, g) {
  if (ev.over || ev.cancelled || g.status === 'no') return; const to = await inbox(c, ev); if (!to) return;
  const was = ev.final ? { yes: 'They were down as going', maybe: 'They were a maybe' }[g.status] : 'They had marked some dates', lost = stranded(carsOf(ev, g));
  await queue(c.env, c.s, { event: ev.id, to, subject: `${g.name} deleted their reply: ${ev.title}`, text: `${was || 'They had replied'}${g.status === 'yes' && g.plus_ones ? `, plus ${g.plus_ones}` : ''}. Count them out unless they reply again.${lost ? `\n\n${lost}` : ''}\n\n${c.origin}${ev.owner ? '/mine' : ''}/host/e/${ev.slug}` });
}
// Puts a mistyped email right. Whoever owns the wrong address may have been sent the private link, so that link stops working.
async function fixEmail(c, ev, g, typed) {
  const { env, s, origin } = c, db = env.DB, email = str(typed, 200).toLowerCase(), token = rid(28), old = g.email;
  if (shut(ev)) return { error: shut(ev) };
  if (!EMAIL.test(email)) return { error: "That email address doesn't look right." };
  if (email === old) return { token: g.token, m: 'saved' };
  let u; try { u = await run(db, 'UPDATE guests SET email = ?, token = ?, fixed = fixed + 1 WHERE id = ? AND fixed < 3', email, token, g.id); } catch (e) { if (/UNIQUE/.test(e.message)) return { error: 'That email has already replied.' }; throw e; }
  if (!u.meta.changes) return { error: `That's been changed a few times now. Delete this reply and send a new one, or ask ${ev.owner_name || s.host}.` };
  await db.batch([db.prepare('DELETE FROM outbox WHERE guest_id = ? AND email = ?').bind(g.id, old), db.prepare('UPDATE OR IGNORE followers SET email = ? WHERE series = ? AND email = ?').bind(email, ev.series || ev.slug, old),
    db.prepare('UPDATE OR IGNORE known SET email = ?1 WHERE email = ?2 AND NOT EXISTS (SELECT 1 FROM guests WHERE email = ?2)').bind(email, old), db.prepare('DELETE FROM known WHERE email = ?1 AND NOT EXISTS (SELECT 1 FROM guests WHERE email = ?1) AND NOT EXISTS (SELECT 1 FROM hosts WHERE email = ?1)').bind(old)]);
  await queue(env, s, write('confirm', ev, s, origin, { ...g, email, token }));
  return { token, m: mailOn(s) ? 'fixed' : 'saved' };
}
// A phone remembers an answer for as long as the site keeps the guest's email, and no longer.
const remember = (c, ev, token) => ({ 'set-cookie': `r_${ev.slug}=${token}; Path=/e/${ev.slug}; Max-Age=${Math.max(864e2, Math.round((ev.last - Date.now()) / 1e3) + c.s.keep_days * 864e2)}; HttpOnly; SameSite=Lax${c.secure}` });
async function inbox({ env, s }, ev) {
  const h = ev.owner && await one(env.DB, 'SELECT * FROM hosts WHERE email = ?', ev.owner);
  return ev.owner ? h && h.alerts && h.email : s.alerts === '1' && s.email;
}
async function alertHost(c, ev, g, r, did, by, more) {
  const { env, s, origin } = c, to = await inbox(c, ev); if (!to) return;
  const a = ev.final ? { yes: 'Going', maybe: 'Maybe', no: "Can't make it" }[r.status] : ev.options.filter((o) => r.votes[o.id] !== 'no').map((o) => `${when(o)}${r.votes[o.id] === 'maybe' ? ' (if need be)' : ''}`).join('\n') || 'None of the dates work';
  await queue(env, s, { event: ev.id, to, subject: `${g.name} ${did}: ${ev.title}`, text: `${a}${r.plus ? `\nPlus ${r.plus}` : ''}${by ? `\nInvited by ${by.name}` : ''}${r.note ? `\n\n"${r.note}"` : ''}${more ? `\n\n${more}` : ''}\n\n${origin}${ev.owner ? '/mine' : ''}/host/e/${ev.slug}` });
}
// The plan on a guest's page, and what they do to it. `at` is whichever address they're reading it from.
const planOn = (c, ev, g) => ({ plan: planFor(ev, c.s, { g }), planSaid: PLAN_SAID[c.url.searchParams.get('p')] || '', planAt: +c.url.searchParams.get('i') || 0 });
async function planPost(c, ev, g, at, hash = '#plan') {
  const r = await change(c.env.DB, ev, await c.req.formData(), g);
  return go(r.said ? `${at}?p=${r.said}${r.id ? `&i=${r.id}#i${r.id}` : r.hash || hash}` : at);
}
async function byToken(db, token) {
  const g = await one(db, 'SELECT event_id FROM guests WHERE token = ?', token);
  const ev = g && await load(db, 'id', g.event_id);
  return ev ? { ev, g: ev.guests.find((x) => x.token === token) } : {};
}
const tellAll = async ({ env, s, origin }, ev, kind, extra, only = () => true) => { let n = 0; for (const g of ev.guests) if (g.email && only(g)) { await queue(env, s, write(kind, ev, s, origin, g, extra)); n++; } return mailOn(s) ? n : 0; };

const tellAskers = async ({ env, s, origin }, ev) => { for (const a of ev.asks) await queue(env, s, askMail('cancelled', ev, s, origin, a)); await run(env.DB, "UPDATE asks SET status = 'no', note = '' WHERE event_id = ? AND status = 'new'", ev.id); };

const calendar = (ev, origin) => new Response(ics(ev, ev.final, origin, { location: ev.location, cancelled: !!ev.cancelled }), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="invite.ics"', 'cache-control': 'no-store' } });

/* ---------- everything a guest has replied to ----------
   Two strengths. A link emailed within the last day can do anything. An older link, or a phone that remembers
   someone, can look, add to a calendar and change an answer. Deleting or stopping emails needs a new link. */
const DAY = 864e5, PASS = 30 * DAY, PHONE = 90 * DAY;
async function sendPass({ env, s, origin }, email) {
  const db = env.DB, now = Date.now(), known = await one(db, 'SELECT 1 x FROM guests WHERE email = ?1 UNION SELECT 1 FROM followers WHERE email = ?1 UNION SELECT 1 FROM hosts WHERE email = ?1 UNION SELECT 1 FROM known WHERE email = ?1', email);
  const busy = await one(db, 'SELECT SUM(email = ?1) mine, COUNT(*) total FROM passes WHERE phone = 0 AND created > ?2', email, now - 6e5);
  if (known && !busy.mine && busy.total < 60) { const t = rid(40); await run(db, 'INSERT INTO passes (token, email, created) VALUES (?,?,?)', t, email, now); await queue(env, s, mineMail(s, origin, email, t)); }
}
async function mine(c, path, method) {
  const { req, env, s, origin, url } = c, db = env.DB, now = Date.now();
  if (!mailOn(s)) return html(V.simple('One at a time', "This site doesn't send email, so it can't send you a link to all your invites. The private link from each reply still works."));
  const kept = cookie(req, 'mine') || '', phone = /^[a-z0-9]{40}$/.test(kept) && await one(db, 'SELECT * FROM passes WHERE token = ? AND phone = 1 AND created > ?', kept, now - PHONE);
  const drop = { 'set-cookie': `mine=; Path=/mine; Max-Age=0; HttpOnly; SameSite=Lax${c.secure}` };
  const list = async (pass, full, extra) => {
    const rows = [];
    for (const r of await all(db, 'SELECT id, event_id FROM guests WHERE email = ? LIMIT 100', pass.email)) { const ev = await load(db, 'id', r.event_id); rows.push({ ev, g: ev.guests.find((x) => x.id === r.id) }); }
    const follows = await all(db, 'SELECT f.token, (SELECT title FROM events WHERE COALESCE(series, slug) = f.series ORDER BY id DESC LIMIT 1) title FROM followers f WHERE f.email = ?', pass.email);
    const h = await one(db, 'SELECT * FROM hosts WHERE email = ?', pass.email), hosting = h && { name: h.name, evs: await owned(db, h.email) };
    const open = await one(db, 'SELECT 1 x FROM known WHERE email = ?', pass.email) ? (await openTo(db, pass.email, s)).map((x) => ({ p: askView(x.ev, s), id: x.ev.id, ask: x.ask })) : null;
    return html(V.mineList(rows, follows.filter((f) => f.title), { hosting, full, open, fresh: full || pass.fresh > now, msg: MSG[url.searchParams.get('m')], token: pass.token, host: s.host }), 200, extra);
  };
  if (path === '/mine') {
    if (method === 'GET') return phone && !url.searchParams.has('new') ? list(phone, false) : html(V.minePage({}), 200, kept && !phone ? drop : {});
    const email = str((await req.formData()).get('email'), 200).toLowerCase();
    if (!EMAIL.test(email)) return html(V.minePage({ email, error: "That email address doesn't look right." }), 400);
    await sendPass(c, email);
    // The same answer every time, so nobody can use this to find out who's been invited.
    return html(V.minePage({ sent: true }));
  }
  if (path === '/mine/fresh' && method === 'POST') { if (phone) await sendPass(c, phone.email); return html(V.minePage({ sent: true })); }
  if (path === '/mine/forget' && method === 'POST') { if (phone) await run(db, 'DELETE FROM passes WHERE token = ?', phone.token); return html(V.simple('Forgotten', "This phone doesn't remember you any more. Your replies are still there.", false, { href: '/mine', text: 'Get a link' }), 200, drop); }
  if (path === '/mine/open' || path.startsWith('/mine/open/')) return openEvents(c, path, method, phone);
  if (path === '/mine/host' || path.startsWith('/mine/host/')) return friend(c, path, method, phone);
  let m;
  // One event, from a remembered phone. The event's own private link is never put on the page.
  if ((m = path.match(/^\/mine\/e\/(\d{1,15})(\/invite\.ics|\/plan)?$/))) {
    if (!phone) return go('/mine');
    const row = await one(db, 'SELECT id, event_id FROM guests WHERE id = ? AND email = ?', +m[1], phone.email); if (!row) return missing();
    const ev = await load(db, 'id', row.event_id), g = ev.guests.find((x) => x.id === row.id);
    if (m[2] === '/plan') return method === 'POST' ? planPost(c, ev, g, `/mine/e/${g.id}`) : go(`/mine/e/${g.id}`);
    if (m[2]) return ev.final ? calendar(ev, origin) : missing();
    const share = await shareLink(c, ev, g), show = (o, code, vals) => html(V.replyPage(publicView(ev, s, origin, g), vals || replyView(g), { share, ...planOn(c, ev, g), base: `/mine/e/${g.id}`, phone: true, slug: ev.slug, mail: true, ...o }), code);
    if (method === 'GET') return show({ msg: MSG[url.searchParams.get('m')] });
    const b = fromForm(await req.formData()), r = await changeReply({ ...c, host: false }, ev, g, b);
    return r.error ? show({ error: r.error }, 400, b) : go(`/mine/e/${g.id}?m=${r.m}`);
  }
  m = path.match(/^\/mine\/([a-z0-9]{40})(\/delete|\/phones)?$/);
  const pass = m && await one(db, 'SELECT * FROM passes WHERE token = ? AND phone = 0 AND created > ?', m[1], now - PASS);
  if (!pass) return html(V.simple('That link has run out', 'They last 30 days.', false, { href: '/mine', text: 'Send me a new one' }), 404);
  const full = pass.created > now - DAY;
  if (m[2]) {
    if (method !== 'POST') return go(`/mine/${m[1]}`);
    if (!full) { await sendPass(c, pass.email); return html(V.minePage({ sent: true })); }
    if (m[2] === '/phones') { await run(db, 'DELETE FROM passes WHERE email = ? AND phone = 1', pass.email); return html(V.simple('Forgotten everywhere', 'No phone or computer remembers you now. Your replies are still there.'), 200, drop); }
    const mineEvs = await owned(db, pass.email);
    if (mineEvs.some((e) => !e.over && !e.cancelled)) return html(V.simple('Not just yet', "You're hosting something that hasn't happened, and people may be counting on it. Cancel it first, then come back.", false, { href: '/mine', text: 'Back to your page' }), 409);
    await db.batch([db.prepare('DELETE FROM events WHERE owner = ?').bind(pass.email), db.prepare('DELETE FROM hosts WHERE email = ?').bind(pass.email)]);
    const mineToo = await all(db, 'SELECT id, event_id FROM guests WHERE email = ?', pass.email);
    for (const x of mineToo) { const ev = await load(db, 'id', x.event_id); await alertGone(c, ev, ev.guests.find((y) => y.id === x.id)); }
    await forgetPlanOf(db, mineToo.map((x) => x.id));
    await db.batch(['guests', 'followers', 'outbox', 'passes', 'known', 'asks'].map((t) => db.prepare(`DELETE FROM ${t} WHERE email = ?`).bind(pass.email)));
    await forgetHosts(db);
    return html(V.simple('All gone', 'Every reply, and your email address with it.'), 200, drop);
  }
  // Opening the link is what makes this phone remember.
  let extra = {};
  const until = full ? pass.created + DAY : 0;
  if (method === 'GET' && phone && phone.email === pass.email) { if (until > phone.fresh) await run(db, 'UPDATE passes SET fresh = ? WHERE token = ?', until, phone.token); }
  else if (method === 'GET') {
    const t = rid(40); await run(db, 'INSERT INTO passes (token, email, created, phone, fresh) VALUES (?,?,?,1,?)', t, pass.email, now, until);
    extra = { 'set-cookie': `mine=${t}; Path=/mine; Max-Age=${PHONE / 1e3}; HttpOnly; SameSite=Lax${c.secure}` };
  }
  return list(pass, full, extra);
}

// Once a removed host has no events left, their guests stay on the site but the host's address doesn't.
const LEFT = "owner NOT IN ('', 'gone') AND owner NOT IN (SELECT email FROM hosts) AND owner NOT IN (SELECT owner FROM events WHERE owner IS NOT NULL)";
const forgetHosts = (db) => db.batch([db.prepare(`UPDATE OR IGNORE known SET owner = 'gone' WHERE ${LEFT}`), db.prepare(`DELETE FROM known WHERE ${LEFT}`)]);

/* ---------- open events ----------
   Seen only from a remembered phone, by people who asked to. The invite's own link never appears here, because
   anyone holding it can reply without asking. */
async function openEvents(c, path, method, phone) {
  const { req, env, s, origin, url } = c, db = env.DB; if (!phone) return go('/mine');
  if (path === '/mine/open') {
    if (method !== 'POST') return go('/mine');
    if ((await req.formData()).get('on')) {
      await run(db, `INSERT INTO known (email, owner, name, created) SELECT ?1, x.owner, x.name, ?2 FROM (SELECT COALESCE(e.owner, '') owner, g.name FROM guests g JOIN events e ON e.id = g.event_id WHERE g.email = ?1
        UNION ALL SELECT COALESCE(e.owner, ''), f.name FROM followers f JOIN events e ON COALESCE(e.series, e.slug) = f.series WHERE f.email = ?1 UNION ALL SELECT '', name FROM hosts WHERE email = ?1) x WHERE 1 ON CONFLICT DO NOTHING`, phone.email, Date.now());
      return go('/mine?m=openon');
    }
    // Turning it off deletes things, so it takes a fresh link like everything else that does.
    if (phone.fresh < Date.now()) { await sendPass(c, phone.email); return html(V.minePage({ sent: true })); }
    await db.batch(['known', 'asks'].map((t) => db.prepare(`DELETE FROM ${t} WHERE email = ?${t === 'asks' ? " AND status IN ('new', 'undone')" : ''}`).bind(phone.email)));
    return go('/mine?m=openoff');
  }
  const m = path.match(/^\/mine\/open\/(\d{1,15})(\/undo)?$/); if (!m) return missing();
  const mineToo = await one(db, 'SELECT id FROM guests WHERE event_id = ? AND email = ?', +m[1], phone.email); if (mineToo) return go(`/mine/e/${mineToo.id}`);
  const [x] = await openTo(db, phone.email, s, +m[1]); if (!x) return missing();
  const { ev, ask } = x, at = `/mine/open/${ev.id}`;
  if (method === 'GET') return m[2] ? go(at) : html(V.askPage(askView(ev, s), { at, ask, msg: MSG[url.searchParams.get('m')] }));
  if (m[2]) { await run(db, "UPDATE asks SET status = 'undone', note = '' WHERE event_id = ? AND email = ? AND status = 'new'", ev.id, phone.email); return go(at + '?m=undone'); }
  if (ask) return go(at);
  const note = str((await req.formData()).get('note'), 500), me = await one(db, 'SELECT name FROM known WHERE email = ? ORDER BY created DESC LIMIT 1', phone.email);
  const first = await run(db, 'INSERT INTO asks (event_id, email, name, note, created) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING', ev.id, phone.email, me.name, note, Date.now());
  // Changing your mind and back again doesn't email the host twice.
  if (!first.meta.changes) await run(db, "UPDATE asks SET status = 'new', note = ?, created = ? WHERE event_id = ? AND email = ? AND status = 'undone'", note, Date.now(), ev.id, phone.email);
  else { const to = await inbox(c, ev); if (to) await queue(env, s, { event: ev.id, to, subject: `${me.name} asked to come: ${ev.title}`, text: `${me.name} (${phone.email}) would like to come to ${ev.title}.${note ? `\n\n"${note}"` : ''}\n\nSay yes or pass here. If you pass, the kind note is already written.\n${origin}${ev.owner ? '/mine' : ''}/host/e/${ev.slug}#asks` }); }
  return go(at + '?m=asked');
}

/* ---------- friends who host ----------
   They get the same pages as the site's owner, for their own events only, and only with a link from the last day. */
const MOST = 10;
const owned = async (db, email) => { const out = []; for (const r of await all(db, 'SELECT id FROM events WHERE owner = ? ORDER BY id DESC LIMIT 60', email)) out.push(await load(db, 'id', r.id)); return out.sort(bySoon); };
async function friend(c, path, method, phone) {
  const db = c.env.DB, h = phone && await one(db, 'SELECT * FROM hosts WHERE email = ?', phone.email);
  if (!phone) return go('/mine');
  if (!h) return missing();
  // Someone halfway through writing an invite gets a little longer to send it.
  if (phone.fresh + (method === 'POST' ? 2 * 36e5 : 0) < Date.now()) return html(V.needFresh(), method === 'POST' ? 403 : 200);
  if (path === '/mine/host') {
    if (method === 'GET') return html(V.friendHome(await owned(db, h.email), h, c.s, { msg: MSG[c.url.searchParams.get('m')], most: MOST }));
    const f = await c.req.formData(), name = oneLine(f.get('name'), 60) || h.name;
    await db.batch([db.prepare('UPDATE hosts SET name = ?, alerts = ? WHERE email = ?').bind(name, f.get('alerts') ? 1 : 0, h.email), db.prepare('UPDATE events SET owner_name = ? WHERE owner = ?').bind(name, h.email)]);
    return go('/mine/host?m=saved');
  }
  return (await events(c, path.slice('/mine/host'.length), method, { at: '/mine/host', owner: h.email, name: h.name })) || missing();
}

/* ---------- guests ---------- */
async function guest(c, path, method) {
  if (path === '/mine' || path.startsWith('/mine/')) return mine(c, path, method);
  const { req, env, s, origin, url } = c;
  let m;
  if ((m = path.match(/^\/e\/([a-z0-9]{10})$/))) {
    const ev = await load(env.DB, 'slug', m[1]); if (!ev) return missing();
    const base = { action: `/e/${ev.slug}`, mail: mailOn(s), keep: s.keep_days, usual: true, other: url.searchParams.has('new'), og: { origin, title: ev.cancelled ? `Canceled: ${ev.title}` : `${ev.title}: ${ev.final ? brief(ev.final) : 'help pick a date'}`, text: `${ev.final ? `${when(ev.final)}.` : 'Help pick a date.'}${ev.vibe ? ` ${ev.vibe}` : ''}` } };
    const p = publicView(ev, s, origin, false);
    // One link for the whole series: once a date has gone by, it opens the next one.
    if (method === 'GET' && ev.over && ev.next_slug) return go(`/e/${ev.next_slug}`);
    if (method === 'GET') {
      const t = cookie(req, 'r_' + ev.slug);
      const g = t && !url.searchParams.has('new') && ev.guests.find((x) => x.token === t);
      // With email on, coming back on the same phone shows the reply without handing over its private link.
      if (g) return go(mailOn(s) && g.email ? `/e/${ev.slug}/me` : `/r/${t}`);
      const from = url.searchParams.get('from'); if (await sharedBy(s, ev, from)) base.via = from;
      return html(V.invitePage(p, base));
    }
    const f = await req.formData(), b = fromForm(f);
    if (f.get('website')) return go(`/e/${ev.slug}`);
    const r = await addReply(c, ev, b, false);
    if (r.error) return html(V.invitePage(p, { ...base, other: f.has('other'), via: await sharedBy(s, ev, b.via) ? b.via : '', error: r.error, values: b }), 400);
    return go(`/r/${r.token}?m=${r.status || 'replied'}${f.has('other') ? '&new=1' : ''}`, remember(c, ev, r.token));
  }
  if ((m = path.match(/^\/e\/([a-z0-9]{10})\/me(\/invite\.ics|\/plan|\/email|\/still)?$/))) {
    const ev = await load(env.DB, 'slug', m[1]), t = cookie(req, 'r_' + m[1]), g = ev && t && ev.guests.find((x) => x.token === t);
    if (!g) return ev ? go(`/e/${m[1]}`) : missing();
    if (m[2] === '/plan') return method === 'POST' ? planPost(c, ev, g, `/e/${ev.slug}/me`) : go(`/e/${ev.slug}/me`);
    if (m[2] === '/still') { if (method === 'POST') await stillGood(env.DB, g); return go(`/e/${ev.slug}/me${method === 'POST' ? '?m=still' : ''}`); }
    // For the first day, this phone can also put a mistyped email right. After that it takes the private link.
    const recent = g.email && g.created > Date.now() - DAY;
    if (m[2] === '/invite.ics') return ev.final ? calendar(ev, origin) : missing();
    if (m[2] && (method !== 'POST' || !recent)) return go(`/e/${ev.slug}/me`);
    const share = await shareLink(c, ev, g), show = (o, code, vals) => html(V.replyPage(publicView(ev, s, origin, g), vals || replyView(g), { share, ...planOn(c, ev, g), base: `/e/${ev.slug}/me`, phone: true, me: true, moved: g.moved, ...(recent && { email: g.email }), slug: ev.slug, mail: mailOn(s) && !!g.email, ...o }), code);
    if (m[2]) { const typo = (await req.formData()).get('email'), r = await fixEmail(c, ev, g, typo); return r.error ? show({ error: r.error, typo }, 400) : go(`/r/${r.token}?m=${r.m}`, remember(c, ev, r.token)); }
    if (method === 'GET') return show({ msg: MSG[url.searchParams.get('m')] });
    const b = fromForm(await req.formData()), r = await changeReply({ ...c, host: false }, ev, g, b);
    return r.error ? show({ error: r.error }, 400, b) : go(`/e/${ev.slug}/me?m=${r.m}`);
  }
  if ((m = path.match(/^\/stop\/([a-z0-9]{28})$/))) {
    if (method === 'POST') { await run(env.DB, 'DELETE FROM followers WHERE token = ?', m[1]); return html(V.simple('Done', "You won't hear about the next one. Your address has been deleted from that list.")); }
    return await one(env.DB, 'SELECT 1 x FROM followers WHERE token = ?', m[1]) ? html(V.stopPage(path)) : html(V.simple('Already done', "You're not on that list."));
  }
  if ((m = path.match(/^\/r\/([a-z0-9]{28})(\/delete|\/invite\.ics|\/plan|\/email|\/open|\/still)?$/))) {
    const { ev, g } = await byToken(env.DB, m[1]); if (!ev) return missing();
    if (m[2] === '/invite.ics') return ev.final ? calendar(ev, origin) : missing();
    if (m[2] === '/plan') return method === 'POST' ? planPost(c, ev, g, `/r/${m[1]}`) : go(`/r/${m[1]}`);
    const tells = !ev.over && !ev.cancelled && g.status !== 'no' && !!await inbox(c, ev);
    if (m[2] === '/delete') { if (method !== 'POST') return go(`/r/${m[1]}`); await alertGone(c, ev, g); await forgetPlanOf(env.DB, [g.id]); await env.DB.batch([env.DB.prepare('DELETE FROM guests WHERE id = ?').bind(g.id), env.DB.prepare('DELETE FROM followers WHERE series = ? AND email = ?').bind(ev.series || ev.slug, g.email), env.DB.prepare('DELETE FROM asks WHERE event_id = ? AND email = ?').bind(ev.id, g.email)]);
      return await one(env.DB, 'SELECT 1 x FROM known WHERE email = ?', g.email) ? html(V.simple('Reply deleted', "You also asked to see things you can ask to come to, so this site still has your name and email address. You can turn that off, or delete the lot, from your invites page.", false, { href: '/mine', text: 'Your invites' })) : html(V.simple('All gone', `Your name, email address, answer and note have been deleted.${tells ? ` ${ev.owner_name || s.host} gets an email saying so.` : ''}`, false, shut(ev) ? undefined : { href: `/e/${ev.slug}?new=1`, text: 'Reply again' })); }
    if (m[2] === '/still') { if (method === 'POST' && !c.host) await stillGood(env.DB, g); return go(`/r/${m[1]}${method === 'POST' ? '?m=still' : ''}`); }
    // Asking to see what else is on. The same choice is on their invites page, where it can be turned off again.
    if (m[2] === '/open') { const may = method === 'POST' && mailOn(s) && g.email && !c.host; if (may) await meet(env.DB, ev, g.email, g.name, true); return go(`/r/${m[1]}${may ? '?m=later' : ''}`); }
    const share = await shareLink(c, ev, g), show = (o, code, vals) => html(V.replyPage(publicView(ev, s, origin, g), vals || replyView(g), { share, ...planOn(c, ev, g), open: c.host, token: m[1], email: g.email, moved: !c.host && g.moved, tells, slug: ev.slug, mail: mailOn(s) && !!g.email, ...o }), code);
    if (m[2]) { if (method !== 'POST' || !g.email) return go(`/r/${m[1]}`); const typo = (await req.formData()).get('email'), r = await fixEmail(c, ev, g, typo); return r.error ? show({ error: r.error, typo }, 400) : c.host ? go(`/host/e/${ev.slug}?m=saved`) : go(`/r/${r.token}?m=${r.m}`, remember(c, ev, r.token)); }
    if (method === 'GET') {
      // Offers about next time show once, right after replying, and only to the person who just did. Never to the host, whose browser
      // would end up keeping a guest's answers, and never after replying for somebody else.
      const q = url.searchParams.get('m'), now = ['yes', 'maybe', 'no', 'replied', 'later'].includes(q) && !c.host && !url.searchParams.has('new') && !shut(ev) && !!g.email;
      return show({ msg: MSG[q], fresh: q === 'yes', keeps: now, offer: now && mailOn(s) && !await one(env.DB, 'SELECT 1 x FROM known WHERE email = ?', g.email) && `/r/${m[1]}/open` });
    }
    const b = fromForm(await req.formData()), r = await changeReply(c, ev, g, b);
    return r.error ? show({ error: r.error }, 400, b) : c.host ? go(`/host/e/${ev.slug}?m=saved`) : go(`/r/${m[1]}?m=${r.m}`);
  }
}

/* ---------- other engines (JSON) ---------- */
async function api(c, path, method) {
  const { req, env, s, origin } = c;
  const body = async () => { if (!/^application\/json/.test(req.headers.get('content-type') || '')) return null; const t = await req.text(); try { return t.length < 2e4 ? JSON.parse(t) : null; } catch { return null; } };
  let m;
  if ((m = path.match(/^\/api\/e\/([a-z0-9]{10})$/))) {
    const ev = await load(env.DB, 'slug', m[1]); if (!ev) return json({ error: 'Not found' }, 404);
    if (method === 'GET') return json({ event: publicView(ev, s, origin, false) });
    if (method !== 'POST') return json({ error: 'Not allowed' }, 405);
    const b = await body(); if (!b || typeof b !== 'object') return json({ error: 'Send JSON' }, 400);
    const r = await addReply(c, ev, b, true); if (r.error) return json(r, 400);
    const n = await byToken(env.DB, r.token);
    return json({ token: r.token, event: publicView(n.ev, s, origin, n.g), reply: replyView(n.g) }, 201);
  }
  if ((m = path.match(/^\/api\/r\/([a-z0-9]{28})$/))) {
    let { ev, g } = await byToken(env.DB, m[1]); if (!ev) return json({ error: 'Not found' }, 404);
    if (method === 'DELETE') { await forgetPlanOf(env.DB, [g.id]); await run(env.DB, 'DELETE FROM guests WHERE id = ?', g.id); return json({ ok: true }); }
    if (method === 'PUT') { const b = await body(); if (!b || typeof b !== 'object') return json({ error: 'Send JSON' }, 400); const r = await changeReply(c, ev, g, b); if (r.error) return json(r, 400); ({ ev, g } = await byToken(env.DB, m[1])); }
    else if (method !== 'GET') return json({ error: 'Not allowed' }, 405);
    return json({ event: publicView(ev, s, origin, g), reply: replyView(g) });
  }
  return json({ error: 'Not found' }, 404);
}

/* ---------- replying to someone else's engine ---------- */
function remote(env, raw) {
  let u; try { u = new URL(raw); } catch { return null; }
  const m = u.pathname.match(/^\/e\/([a-z0-9]{10})\/?$/);
  if (!m || u.username || (u.protocol !== 'https:' && !(env.DEV && u.hostname === 'localhost'))) return null;
  return { origin: u.origin, url: `${u.origin}/e/${m[1]}`, slug: m[1] };
}
async function call(url, method = 'GET', body) {
  let r;
  try { r = await fetch(url, { method, redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); }
  catch { return { error: "Couldn't reach that site. Try again in a bit." }; }
  if (r.status === 404) return { gone: true, error: 'That invite no longer exists.' };
  const t = await r.text(); let d; try { d = t.length < 3e5 && JSON.parse(t); } catch { /* not an engine */ }
  if (!d || typeof d !== 'object') return { error: "That address doesn't look like an Invitation Engine." };
  if (!r.ok) return { error: oneLine(d.error, 200) || 'That site turned the reply down.' };
  return d;
}
// Another server's data: keep only the fields we know, in the shapes we expect.
function clean(p, url) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.options)) return null;
  const options = p.options.slice(0, 40).filter((o) => o && Number.isInteger(o.id) && validDate(String(o.date))).map((o) => ({ id: o.id, date: o.date, time: TIME.test(o.time) ? o.time : '', last: validDate(String(o.last)) && o.last > o.date ? o.last : '', yes: int(o.yes, 0, 9999), maybe: int(o.maybe, 0, 9999) }));
  if (!options.length) return null;
  const said = details(p.details); if (gaming(said) && !said.gear && Array.isArray(p.plan) && p.plan.length) said.gear = 'yes';
  return { url, title: oneLine(p.title, 100) || 'Untitled', description: str(p.description, 3000), vibe: oneLine(p.vibe, 160), details: said, host: oneLine(p.host, 60) || 'Someone', theme: String(p.theme), location: oneLine(p.location, 300), locationHidden: !!p.locationHidden,
    open: p.open === 'known' || p.open === 'all' ? p.open : '', plusOnes: !!p.plusOnes, minPeople: int(p.minPeople, 0, 500), spots: int(p.spots, 0, 999), left: Number.isInteger(p.left) && int(p.spots, 0, 999) ? int(p.left, 0, 999) : null, cancelled: !!p.cancelled, over: !!p.over, repeat: isRepeat(p.repeat) ? p.repeat : '', next: typeof p.next === 'string' && p.next.startsWith(new URL(url).origin + '/e/') ? p.next.slice(0, 200) : '', options, chosen: options.some((o) => o.id === p.chosen) ? p.chosen : null, going: int(p.going, 0, 9999), maybes: int(p.maybes, 0, 9999), replies: int(p.replies, 0, 9999),
    trip: details(p.details).trip || '', plan: (Array.isArray(p.plan) ? p.plan : []).slice(0, 80).filter((i) => i && Object.hasOwn(kindsOf(said) || {}, i.kind) && oneLine(i.title, 100)).map((i) => ({ kind: i.kind, title: oneLine(i.title, 100), day: int(i.day, 0, 90), on: oneLine(i.on, 60), at: oneLine(i.at, 20), cost: oneLine(i.cost, 60), link: webLink(str(i.link, 1000)), note: str(i.note, 500), place: oneLine(i.place, 80), nights: int(i.nights, 0, 60), room: int(i.room, 0, 60), left: Number.isInteger(i.left) ? int(i.left, 0, 60) : null, over: int(i.over, 0, 999), wheel: int(i.wheel, 0, 999), state: i.state === 'idea' ? 'idea' : 'set', done: !!i.done, ask: !!i.ask, maybe: !!i.maybe, mins: int(i.mins, 0, 600), ends: !!i.ends, open: oneLine(i.open, 200), by: oneLine(i.by, 60), people: (Array.isArray(i.people) ? i.people : []).slice(0, 60).map((x) => ({ name: oneLine(x?.name, 60), plus: int(x?.plus, 0, 5), maybe: !!x?.maybe, on: oneLine(x?.on, 200) })) })),
    estimate: p.estimate && typeof p.estimate === 'object' && oneLine(p.estimate.about, 60) ? { about: oneLine(p.estimate.about, 60), people: int(p.estimate.people, 1, 999), parts: (Array.isArray(p.estimate.parts) ? p.estimate.parts : []).slice(0, 8).map((x) => ({ name: oneLine(x?.name, 60), about: oneLine(x?.about, 60) })), cushion: int(p.estimate.cushion, 0, 100), some: oneLine(p.estimate.some, 60), open: !!p.estimate.open, back: oneLine(p.estimate.back, 60), gift: !!p.estimate.gift } : null,
    showNames: typeof p.showNames === 'boolean' ? p.showNames : null, names: (Array.isArray(p.names) ? p.names : []).slice(0, 300).map((x) => ({ name: oneLine(x?.name, 60), status: x?.status === 'maybe' ? 'maybe' : null, plus: int(x?.plus, 0, 5) })) };
}
const cleanReply = (r) => ({ name: oneLine(r?.name, 60), status: ['yes', 'maybe', 'no'].includes(r?.status) ? r.status : null, plusOnes: int(r?.plusOnes, 0, 5), note: str(r?.note, 500), ticket: r?.ticket === true, listed: typeof r?.listed === 'boolean' ? r.listed : undefined, votes: Object.fromEntries(Object.entries(r?.votes || {}).slice(0, 40).filter(([k, v]) => /^\d+$/.test(k) && ['yes', 'maybe', 'no'].includes(v))) });
const invite = (r) => r && { ...r, data: JSON.parse(r.data), reply: JSON.parse(r.reply) };

async function refresh(c, inv, tell) {
  const { env, s, origin } = c, r = await call(`${new URL(inv.url).origin}/api/r/${inv.token}`);
  if (r.gone) { await run(env.DB, 'UPDATE invites SET gone = 1, checked = ? WHERE id = ?', Date.now(), inv.id); return { ...inv, gone: 1 }; }
  const p = !r.error && clean(r.event, inv.url);
  if (!p) { await run(env.DB, 'UPDATE invites SET checked = ? WHERE id = ?', Date.now(), inv.id); return inv; }
  const reply = cleanReply(r.reply), key = (x) => JSON.stringify([x.cancelled, x.location, x.options.map((o) => [o.id, o.date, o.time, o.last || '']), x.chosen]);
  if (tell && s.email && p.next && !inv.data.next) await queue(env, s, { to: s.email, subject: `Next one: ${p.title}`, text: `${p.host} has a date for the next ${p.title}.\n\nReply from your site:\n${origin}/host/invites/add?url=${encodeURIComponent(p.next)}` });
  else if (tell && s.email && key(p) !== key(inv.data)) {
    const f = p.options.find((o) => o.id === p.chosen);
    await queue(env, s, { to: s.email, subject: `${p.cancelled ? 'Canceled' : f && !inv.data.chosen ? "It's on" : 'Updated'}: ${p.title}`, text: `${p.host}'s invite changed.\n\n${p.cancelled ? 'It was canceled.' : f ? `When: ${when(f)}${p.location ? `\nWhere: ${p.location}` : ''}` : 'The date options are different now.'}\n\n${origin}/host/invites/${inv.id}` });
  }
  await run(env.DB, 'UPDATE invites SET data = ?, reply = ?, checked = ?, gone = 0 WHERE id = ?', JSON.stringify(p), JSON.stringify(reply), Date.now(), inv.id);
  return { ...inv, data: p, reply, gone: 0 };
}
async function clashes(db, p, self) {
  const mine = await all(db, 'SELECT o.date, e.title FROM options o JOIN events e ON e.chosen = o.id WHERE e.cancelled = 0 AND e.owner IS NULL');
  for (const i of (await all(db, 'SELECT * FROM invites WHERE gone = 0')).map(invite)) { const f = i.data.options.find((o) => o.id === i.data.chosen); if (f && i.id !== self && !i.data.cancelled && i.reply.status !== 'no') mine.push({ date: f.date, title: i.data.title }); }
  return Object.fromEntries(p.options.map((o) => [o.id, mine.find((x) => x.date === o.date)?.title]).filter((x) => x[1]));
}
async function invites(c, path, method) {
  const { req, env, s, url } = c;
  if (path === '/host/invites/add') {
    const t = remote(env, str(url.searchParams.get('url'), 500));
    if (!t) return html(V.simple("That's not an invite link", 'Copy the whole link from the invite. It looks like https://their-site/e/ followed by ten letters and numbers.', true), 400);
    if (t.origin === c.origin) return go(`/host/e/${t.slug}`);
    const have = await one(env.DB, 'SELECT id FROM invites WHERE url = ? AND gone = 0', t.url); if (have) return go(`/host/invites/${have.id}`);
    const r = await call(`${t.origin}/api/e/${t.slug}`), p = !r.error && clean(r.event, t.url);
    if (!p) return html(V.simple("Couldn't open that invite", r.error || "That address doesn't look like an Invitation Engine.", true), 502);
    const o = { action: `/host/invites/add?url=${encodeURIComponent(t.url)}`, clashes: await clashes(env.DB, p) };
    if (method === 'GET') return html(V.remotePage(p, { ...o, values: { name: s.host === 'Your host' ? '' : s.host } }));
    const b = fromForm(await req.formData()); delete b.email;
    const x = await call(`${t.origin}/api/e/${t.slug}`, 'POST', b), np = !x.error && clean(x.event, t.url);
    if (!np || !/^[a-z0-9]{28}$/.test(x.token)) return html(V.remotePage(p, { ...o, values: b, error: x.error || 'That site sent back something unexpected.' }), 400);
    const row = await one(env.DB, 'INSERT INTO invites (url, token, data, reply, checked) VALUES (?1,?2,?3,?4,?5) ON CONFLICT(url) DO UPDATE SET token = ?2, data = ?3, reply = ?4, checked = ?5, gone = 0 RETURNING id', t.url, x.token, JSON.stringify(np), JSON.stringify(cleanReply(x.reply)), Date.now());
    return go(`/host/invites/${row.id}?m=replied`);
  }
  const m = path.match(/^\/host\/invites\/(\d+)(\/delete)?$/), inv = m && invite(await one(env.DB, 'SELECT * FROM invites WHERE id = ?', +m[1]));
  if (!inv) return missing();
  const at = `${new URL(inv.url).origin}/api/r/${inv.token}`, action = `/host/invites/${inv.id}`;
  if (m[2]) {
    if (method !== 'POST') return go(action);
    if (!inv.gone) { const r = await call(at, 'DELETE'); if (r.error && !r.gone) return html(V.remotePage(inv.data, { reply: inv.reply, action, error: `${r.error} Your reply hasn't been withdrawn.` }), 502); }
    await run(env.DB, 'DELETE FROM invites WHERE id = ?', inv.id); return go('/host?m=removed');
  }
  if (method === 'POST') {
    const b = fromForm(await req.formData()), r = await call(at, 'PUT', b), p = !r.error && clean(r.event, inv.url);
    if (!p) return html(V.remotePage(inv.data, { reply: b, action, error: r.error || 'That site sent back something unexpected.' }), 400);
    await run(env.DB, 'UPDATE invites SET data = ?, reply = ?, checked = ? WHERE id = ?', JSON.stringify(p), JSON.stringify(cleanReply(r.reply)), Date.now(), inv.id);
    return go(`${action}?m=saved`);
  }
  const f = await refresh(c, inv);
  return html(V.remotePage(f.data, { reply: f.reply, gone: f.gone, join: !f.gone && !f.data.over && !f.data.cancelled && f.reply.status !== 'no' && `${new URL(inv.url).origin}/r/${inv.token}`, action, clashes: await clashes(env.DB, f.data, inv.id), msg: MSG[url.searchParams.get('m')] }));
}

/* ---------- host ---------- */
const sign = (env, s, exp) => hmac(env.HOST_PASSWORD + s.secret, 'host:' + exp);
async function signedIn(req, env, s) {
  const [exp, sig] = (cookie(req, 'host') || '').split('.');
  return !!sig && +exp > Date.now() && same(sig, await sign(env, s, exp));
}
function readEvent(f) {
  const e = { title: oneLine(f.get('title'), 100), description: str(f.get('description'), 3000), vibe: oneLine(join(f.getAll('c_vibe'), f.get('d_vibe') ?? f.get('vibe'), ', '), 160), t: TEMPLATES[f.get('t')] || MINE.test(f.get('t')) ? f.get('t') : '', details: details(Object.fromEntries([...DETAILS.map(([k]) => k), 'map', 'rules', 'scene'].map((k) => [k, k === 'scene' ? (SCENES.some(([x]) => x === f.get('scene')) ? f.get('scene') : '') : k === 'map' ? oneLine(f.get('d_map'), 200) : k === 'rules' ? RULES.filter(([r]) => f.get('rule_' + r)).map(([r]) => r).join(',')   : str(join(f.getAll('c_' + k), f.get('d_' + k)), 1200)]))), location: oneLine(f.get('location'), 300), hide_location: +!!f.get('hide_location'), show_names: +!!f.get('show_names'), plus_ones: +!!f.get('plus_ones'), open: ['known', 'all'].includes(f.get('open')) ? f.get('open') : '', area: oneLine(f.get('area'), 80), shareable: +!!f.get('shareable'),
    min_people: int(f.get('min_people'), 0, 500), hours: Math.min(72, Math.max(0.5, Number(f.get('hours')) || 3)), theme: V.THEMES.includes(f.get('theme')) ? f.get('theme') : 'fern', repeat: isRepeat(f.get('repeat')) ? f.get('repeat') : '' };
  // Tickets and money. A bad link is worth saying out loud, so the check happens here as well as in details().
  const typed = str(f.get('link'), 1000), link = typed && webLink(/^[a-z][a-z0-9+.-]*:/i.test(typed) && !/^[\w.-]+:\d/.test(typed) ? typed : 'https://' + typed);
  Object.assign(e.details, details({ ...(f.get('out') ? {} : { tvs: f.get('tvs'), consoles: f.get('consoles'), systems: join(f.getAll('c_systems'), f.get('d_systems')), games: join(f.getAll('c_games'), f.get('d_games')), gear: f.get('scene') !== 'console' ? '' : f.get('gear') ? 'yes' : 'no' }), out: f.get('out'), dest: f.get('trip') && f.get('dest'), trip: f.get('out') && f.get('trip'), miles: f.get('trip') === 'road' && String(Math.round(parseFloat(String(f.get('miles') || '').replace(/,/g, ''))) || ''), style: f.get('trip') && f.get('style'), solo: f.get('trip') && !f.get('pitch') ? '1' : '', tickets: f.get('tickets'), price: f.get('price'), pay: f.get('pay'), buyby: f.get('buyby'), tix: join(f.getAll('c_tix'), f.get('d_tix')), spots: f.get('spots'), link }));
  if (!sceneFits(SCENES.find(([k]) => k === e.details.scene) || SCENES[0], e.details.out)) e.details.scene = e.details.out ? 'stage' : 'cards';
  if (!hostBuys(e.details)) delete e.details.pay;
  if (!e.details.tickets || e.details.tickets === 'door') delete e.details.buyby;
  if (e.details.trip) { e.repeat = ''; e.start = f.getAll('start').map(Number); }
  const ids = f.getAll('oid'), t = f.getAll('time'), last = e.details.trip ? f.getAll('last').map(String) : [], seen = new Set();
  e.options = f.getAll('date').map((date, i) => ({ id: +ids[i] || null, date: String(date), time: TIME.test(t[i]) ? t[i] : '', last: last[i] && last[i] !== String(date) ? last[i] : '' }));
  const bad = e.options.some((o) => !validDate(o.date));
  e.options = e.options.filter((o) => !seen.has(o.date + o.time + o.last) && seen.add(o.date + o.time + o.last)).sort((a, b) => a.date + a.time < b.date + b.time ? -1 : 1);
  return { e, error: !e.title ? 'Give it a name.' : bad || !e.options.length ? 'Check the dates.' : e.options.some((o) => o.last && !validDate(o.last)) ? 'Check the day you get back.' : e.options.some((o) => o.last && o.last < o.date) ? 'One of those trips gets back before it leaves. Check the two dates.' : e.options.some((o) => o.last && Date.parse(o.last) - Date.parse(o.date) > 60 * 864e5) ? 'Sixty days is the longest trip one invite can hold.' : e.options.length > 30 ? 'Thirty dates is the most one invite can hold.' : typed && !link ? "That ticket link doesn't look right. Copy the whole address from the ticket page." : e.details.buyby && e.options.every((o) => e.details.buyby > o.date) ? 'The ticket deadline is after the event. Pick an earlier day.' : '' };
}
const COLS = ['title', 'description', 'location', 'hide_location', 'show_names', 'plus_ones', 'min_people', 'hours', 'theme', 'vibe', 'details', 'repeat', 'open', 'area', 'shareable'];
const PAST = "One of those dates has already gone by. Pick a new one.";
const col = (e, k) => k === 'details' ? JSON.stringify(e.details) : e[k];

async function host(c, path, method) {
  const { req, env, s, url, origin } = c, db = env.DB, msg = MSG[url.searchParams.get('m')];
  if (path === '/host/login') {
    if (method === 'GET') return c.host ? go('/host') : html(V.login());
    const [n, since] = (s.fails || '0.0').split('.').map(Number), fresh = Date.now() - since < 6e5;
    if (fresh && n >= 10) return html(V.login('Too many tries. Wait ten minutes.'), 429);
    const pw = String((await req.formData()).get('password') || '');
    if (!same(await hmac(s.secret, pw), await hmac(s.secret, env.HOST_PASSWORD))) { await setting(db, 'fails', `${fresh ? n + 1 : 1}.${fresh ? since : Date.now()}`); return html(V.login("That's not it."), 401); }
    await setting(db, 'fails', '0.0'); await setting(db, 'origin', origin); if (!s.setup) await setting(db, 'tz', s.tz);
    const exp = Date.now() + 90 * 864e5, next = url.searchParams.get('next') || '';
    return go(/^\/host(\/|$)/.test(next) ? next : s.setup ? '/host' : '/host/settings', { 'set-cookie': `host=${exp}.${await sign(env, s, exp)}; Path=/; Max-Age=7776000; HttpOnly; SameSite=Lax${c.secure}` });
  }
  if (!c.host) return go(method === 'GET' && path !== '/host' ? `/host/login?next=${encodeURIComponent(path + url.search)}` : '/host/login');
  if (path === '/host/logout') return go('/host/login', method === 'POST' ? { 'set-cookie': `host=; Path=/; Max-Age=0${c.secure}` } : {});
  if (path.startsWith('/host/invites/')) return invites(c, path, method);
  if (path === '/host/settings/hosts' && method === 'POST') return hosts(c);
  if (path === '/host/visits') {
    if (method === 'GET') return html(V.visitsPage(await tallyUp(db, s.tz), { msg, on: s.count === '1', skipped: !!cookie(req, SKIP) }));
    const what = (await req.formData()).get('do'), say = (m, extra) => go('/host/visits?m=' + m, extra);
    if (what === 'on' || what === 'off') { await setting(db, 'count', what === 'on' ? '1' : '0'); return say(what === 'on' ? 'counting' : 'notcounting'); }
    if (what === 'skip' || what === 'unskip') return say(what === 'skip' ? 'skipped' : 'unskipped', { 'set-cookie': `${SKIP}=${what === 'skip' ? 1 : ''}; Path=/; Max-Age=${what === 'skip' ? 34560000 : 0}; HttpOnly; SameSite=Lax${c.secure}` });
    if (what === 'clear') { await run(db, 'DELETE FROM visits'); return say('cleared'); }
    return go('/host/visits');
  }
  if (path === '/host') {
    const evs = []; for (const r of await all(db, 'SELECT id FROM events ORDER BY id DESC LIMIT 60')) evs.push(await load(db, 'id', r.id));
    evs.sort(bySoon);
    return html(V.dashboard(evs, (await all(db, 'SELECT * FROM invites ORDER BY id DESC')).map(invite), s, { msg }));
  }
  if (path === '/host/settings') {
    if (method === 'GET') return html(V.settingsPage(s, { msg, hosts: await all(db, HOSTS) }));
    const f = await req.formData(), n = { host: oneLine(f.get('host'), 60), tz: str(f.get('tz'), 60), email: str(f.get('email'), 200), from: str(f.get('from'), 200), contact: str(f.get('contact'), 200), alerts: f.get('alerts') ? '1' : '0', keep_days: String(int(f.get('keep_days'), 1, 365)), origin, setup: '1' };
    const error = !n.host ? 'Add your name.' : !validTz(n.tz) ? "That time zone isn't one I know. Try something like America/Chicago." : (n.email && !EMAIL.test(n.email)) || (n.from && !EMAIL.test(n.from)) || (n.contact && !EMAIL.test(n.contact)) ? "One of those email addresses doesn't look right." : '';
    if (error) return html(V.settingsPage({ ...s, ...n }, { error, hosts: await all(db, HOSTS) }), 400);
    await db.batch(Object.entries(n).map(([k, v]) => db.prepare('INSERT INTO settings VALUES (?1,?2) ON CONFLICT(k) DO UPDATE SET v = ?2').bind(k, v)));
    return go('/host/settings?m=saved');
  }
  if (path === '/host/settings/test' && method === 'POST') {
    try { await deliver(env, s, { email: s.email, subject: 'Your Invitation Engine can send email', body: 'It works. Guests will get their confirmations.' }); return go('/host/settings?m=tested'); }
    catch (e) { return html(V.settingsPage(s, { hosts: await all(db, HOSTS), error: `Cloudflare wouldn't send it: ${e.code || e.message}` }), 502); }
  }
  return events(c, path.slice('/host'.length), method, { at: '/host', owner: null, name: null });
}
const HOSTS = 'SELECT h.*, (SELECT COUNT(*) FROM events WHERE owner = h.email AND cancelled = 0 AND purged = 0) n FROM hosts h ORDER BY name';
async function hosts(c) {
  const { req, env, s, origin } = c, db = env.DB, f = await req.formData(), email = str(f.get('email'), 200).toLowerCase();
  const fail = async (error) => html(V.settingsPage(s, { error, hosts: await all(db, HOSTS) }), 400);
  if (f.get('do') === 'remove') {
    const h = await one(db, 'SELECT * FROM hosts WHERE email = ?', email); if (!h) return go('/host/settings');
    if (f.get('cancel')) for (const ev of await owned(db, email)) if (!ev.over && !ev.cancelled) { await run(db, 'UPDATE events SET cancelled = 1, seq = seq + 1 WHERE id = ?', ev.id); await tellAll(c, await load(db, 'id', ev.id), 'cancelled'); await tellAskers(c, ev); }
    // Whatever's left still happens, but nothing new gets made.
    await db.batch([db.prepare("UPDATE events SET repeat = '' WHERE owner = ?").bind(email), db.prepare('DELETE FROM hosts WHERE email = ?').bind(email), db.prepare('DELETE FROM templates WHERE owner = ?').bind(email)]);
    return go('/host/settings?m=removed');
  }
  const name = oneLine(f.get('name'), 60);
  if (!mailOn(s)) return fail('Friends sign in by email, so set up email first.');
  if (!name || !EMAIL.test(email)) return fail('Add a name and a working email address.');
  if (email === (s.email || '').toLowerCase()) return fail("That's you. You already have the keys.");
  if (await one(db, 'SELECT 1 x FROM hosts WHERE email = ?', email)) return fail('They can host already.');
  if ((await one(db, 'SELECT COUNT(*) n FROM hosts')).n >= 50) return fail('Fifty hosts is the most one site can have.');
  const t = rid(40); await db.batch([db.prepare('INSERT INTO hosts (email, name, created) VALUES (?,?,?)').bind(email, name, Date.now()), db.prepare('INSERT INTO passes (token, email, created) VALUES (?,?,?)').bind(t, email, Date.now())]);
  await queue(env, s, welcomeMail(s, origin, { email, name }, t));
  return go('/host/settings?m=welcomed');
}

/* ---------- a host's own place ----------
   Kept in settings for the site's owner, and on their own row for a friend, so taking the keys back takes it too. */
async function placeOf(db, s, who) {
  const v = who.owner ? (await one(db, 'SELECT place FROM hosts WHERE email = ?', who.owner))?.place : s.place; if (!v) return null;
  try { const p = JSON.parse(v); return { location: oneLine(p.location, 300), hide_location: p.hide_location ? 1 : 0, details: pickHouse(details(p.details)) }; } catch { return null; }
}
const pickHouse = (d) => Object.fromEntries(HOUSE.filter((k) => d[k]).map((k) => [k, d[k]]));
const keepPlace = (db, who, p) => { const v = p && HAS(p) ? JSON.stringify(p) : ''; return who.owner ? run(db, 'UPDATE hosts SET place = ? WHERE email = ?', v, who.owner) : setting(db, 'place', v); };
// What a place has in it, in words, or nothing.
const HAS = (p) => [(p.location || p.details.map) && 'the address', HOUSE.some((k) => !['map', 'access', 'animals'].includes(k) && p.details[k]) && 'directions', p.details.access && 'stairs', p.details.animals && 'animals'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
// "12 Example St." and "12 example st" are the same place.
const same_ = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Hosting somewhere else this time? Then whatever still says the same as home goes, so nobody's home address ends up on a party across town.
function elsewhere(e, place) {
  if (!place || !(place.location || place.details.map) || same_(e.location) === same_(place.location)) return;
  for (const k of HOUSE) if (e.details[k] && plain(e.details[k]) === plain(place.details[k])) delete e.details[k];
}
// Reads the last look. Only what that page asked about can change.
function lookedOver(f, ev) {
  const t = toCheck(ev), d = { ...ev.details }; for (const k of t.keys) d[k] = str(join(f.getAll('c_' + k), f.get('d_' + k)), 1200);
  const off = new Set(t.pledges.map(([k]) => k).filter((k) => !f.get('rule_' + k))); d.rules = rulesOf(d).map(([k]) => k).filter((k) => !off.has(k)).join(',');
  if (t.money) { d.tickets = str(f.get('tickets'), 10); d.price = oneLine(f.get('price'), 60); if (!hostBuys(d)) delete d.pay; if (!d.tickets || d.tickets === 'door') delete d.buyby; }
  const e = { hours: t.hours ? Math.min(72, Math.max(0.5, Number(f.get('hours')) || ev.hours)) : ev.hours, min_people: ev.min_people, plus_ones: ev.plus_ones, show_names: ev.show_names, shareable: ev.shareable, repeat: ev.repeat };
  // An unchecked box sends nothing, so `who` says the question was asked.
  if (f.has('who')) { d.spots = str(f.get('spots'), 3); Object.assign(e, { min_people: int(f.get('min_people'), 0, 500), plus_ones: +!!f.get('plus_ones'), show_names: +!!f.get('show_names') }); }
  if (t.pass && f.has('passing')) e.shareable = +!!f.get('shareable');
  if (t.repeat && f.has('repeat')) e.repeat = isRepeat(f.get('repeat')) ? f.get('repeat') : '';
  if (t.tix && f.has('d_tix')) d.tix = str(join(f.getAll('c_tix'), f.get('d_tix')), 1200);
  if (t.deck && f.has('tvs')) Object.assign(d, { tvs: str(f.get('tvs'), 2), consoles: str(f.get('consoles'), 2), systems: str(join(f.getAll('c_systems'), f.get('d_systems')), 1200), games: str(join(f.getAll('c_games'), f.get('d_games')), 1200), gear: f.get('gear') ? 'yes' : 'no' });
  return { ...e, details: details(d) };
}
/* ---------- templates of their own ----------
   Made from a built-in one, an event of theirs, another of theirs, or nothing. See shelf.js for what one can hold. */
async function templates(c, path, method, who, { own, template, msg }) {
  const { req, env, url } = c, db = env.DB, home = `${who.at}/templates`, say = (m) => go(`${home}?m=${m}`), m = path.match(/^\/(my_[a-z0-9]{10})(\/delete)?$/);
  if (path === '') return html(V.shelfPage(await shelf(db, who.owner), { at: who.at, msg }));
  const was = m && await kept(db, who.owner, m[1]); if (path !== '/new' && !was) return missing();
  if (m?.[2]) { if (method !== 'POST') return go(`${home}/${was.key}`); await toss(db, who.owner, was.key); return say('tossed'); }
  const o = { at: who.at, action: home + path, was };
  if (method === 'GET') {
    if (was) return html(V.builder(was, o));
    const from = await own(url.searchParams.get('from')), key = url.searchParams.get('t'), tpl = !from && key && await template(key);
    if (from) return html(V.builder(fromEvent(from), { ...o, from: from.title }));
    if (!key || (!tpl && key !== 'blank' && key !== 'out')) return html(V.chooser(who.at, await shelf(db, who.owner), true));
    // It needs a name of its own, or there'd be two of the same on the list.
    return html(V.builder(tpl ? { ...tidy(tpl), name: '' } : tidy({ out: key === 'out' }), { ...o, like: tpl?.name }));
  }
  const f = await req.formData(), { e } = readEvent(f), t = templateFrom(e, f), again = (error) => html(V.builder(t, { ...o, error }), 400);
  if (!t.name) return again('Give it a name.');
  if (was) { await rewrite(db, who.owner, was.key, t); return say('rewritten'); }
  return await keep(db, who.owner, t) ? say('shelved') : again(`You have ${MOST_KEPT} already, which is the most one person can keep. Delete one you don't use, then come back.`);
}
// Making and running events. `who.owner` is null for the site's owner, or a friend's email.
// Every event a friend can name goes through own(), which only finds their own.
async function events(c, path, method, who) {
  const { req, env, s, url, origin } = c, db = env.DB, msg = heard(url), said = (m, n) => go(`${home}?m=${m}${n ? `&n=${n}` : ''}`);
  const others = !!who.owner || !!await one(db, 'SELECT 1 x FROM hosts LIMIT 1');
  const editor = (e, o) => V.editor(e, { mail: mailOn(s), others, ...o });
  const own = async (slug) => { const ev = slug && await load(db, 'slug', slug); return ev && (!who.owner || ev.owner === who.owner) ? ev : null; };
  if (path === '/place') {
    if (method === 'GET') return html(V.placePage(await placeOf(db, s, who), { at: who.at, msg }));
    const f = await req.formData(); if (f.get('do') === 'forget') { await keepPlace(db, who, null); return go(`${who.at}/place?m=forgot`); }
    const d = Object.fromEntries(HOUSE.map((k) => [k, k === 'map' ? oneLine(f.get('d_map'), 200) : str(join(f.getAll('c_' + k), f.get('d_' + k)), 1200)]));
    await keepPlace(db, who, { location: oneLine(f.get('location'), 300), hide_location: +!!f.get('hide_location'), details: details(d) }); return go(`${who.at}/place?m=kept`);
  }
  // A template is one of the built-in ones, or one this host made.
  const template = async (key) => Object.hasOwn(TEMPLATES, key) ? TEMPLATES[key] : await kept(db, who.owner, key);
  if (path === '/templates' || path.startsWith('/templates/')) return templates(c, path.slice('/templates'.length), method, who, { own, template, msg });
  if (path === '/new') {
    if (method === 'GET') { const from = await own(url.searchParams.get('from')), key = url.searchParams.get('t'), tpl = key && await template(key), out = key === 'out' || !!tpl?.out, asked = url.searchParams.get('place'), spot = !from && !out && await own(asked), at = spot && !spot.details.out && spot;
      const mine = !from && !at && !out && key && asked !== 'none' && await placeOf(db, s, who);
      const last = !from && !at && !mine && !out && !await placeOf(db, s, who) && await one(db, "SELECT slug, title FROM events WHERE owner IS ? AND (location <> '' OR details <> '{}') AND details NOT LIKE '%\"out\":\"1\"%' ORDER BY id DESC LIMIT 1", who.owner);
      if (!from && !at && !key) return html(V.chooser(who.at, await shelf(db, who.owner)));
      const base = (tpl && unpack(tpl, key)) || { show_names: 1, t: out ? 'out' : 'blank', details: out ? { out: '1', scene: 'stage' } : {} };
      // The house stays the same from one night to the next. The food and the plan don't.
      if (at) { const { food, drinks, flow, bring, rules, scene, ...house } = at.details; base.details = { ...base.details, ...house }; base.location = at.location; base.hide_location = at.hide_location; }
      if (mine) { base.details = { ...base.details, ...mine.details }; base.location = mine.location; base.hide_location = mine.hide_location; }
      return html(editor(from ? { ...from, details: { ...from.details, buyby: '' }, options: [{ date: '', time: (from.final || from.options[0])?.time || '' }], chosen: null } : base, { at: who.at, action: who.at + '/new', back: who.at, last, kept: mine && HAS(mine) })); }
    let { e, error } = readEvent(await req.formData()); e.tpl = await template(e.t); e.more = e.tpl?.more; if (!e.details.out) elsewhere(e, await placeOf(db, s, who)); if (!error && e.options.some((o) => endOf(o, s.tz, e.hours) < Date.now())) error = PAST; if (error) return html(editor(e, { at: who.at, action: who.at + '/new', error, back: who.at }), 400);
    if (who.owner && (await owned(db, who.owner)).filter((x) => !x.over && !x.cancelled).length >= MOST) return html(editor(e, { at: who.at, action: who.at + '/new', back: who.at, error: `You already have ${MOST} coming up, which is the most one person can host here.` }), 400);
    const slug = rid(10), row = await one(db, `INSERT INTO events (slug, series, tz, created, owner, owner_name, checked, ${COLS}) VALUES (?,?,?,?,?,?,0,${COLS.map(() => '?')}) RETURNING id`, slug, slug, s.tz, Date.now(), who.owner, who.name, ...COLS.map((k) => col(e, k)));
    await db.batch(e.options.map((o) => db.prepare('INSERT INTO options (event_id, date, time, last) VALUES (?,?,?,?)').bind(row.id, o.date, o.time, o.last)));
    if (e.options.length === 1) await run(db, 'UPDATE events SET chosen = (SELECT id FROM options WHERE event_id = ?1) WHERE id = ?1', row.id);
    if (e.details.trip) await startPlan(db, row.id, (e.tpl?.plan || []).filter((_, i) => e.start.includes(i)));
    if (e.details.style === 'roles') await startRoles(db, row.id);
    return go(`${who.at}/e/${slug}/check`);
  }
  const m = path.match(/^\/e\/([a-z0-9]{10})(?:\/(edit|check|lock|message|cancel|delete|remove|ticket|ask|plan|tell|costs))?$/), ev = m && await own(m[1]);
  if (!ev) return missing();
  const home = `${who.at}/e/${ev.slug}`, act = m[2], again = () => load(db, 'id', ev.id);
  if (act === 'edit' && !ev.cancelled) {
    if (method === 'GET') return html(editor({ ...ev, options: ev.final ? [ev.final] : ev.options }, { at: who.at, action: home + '/edit', editing: true, back: home }));
    const f = await req.formData(); let { e, error } = readEvent(f); if (!error && e.options.some((o) => endOf(o, ev.tz, e.hours) < Date.now() && !ev.options.some((x) => x.date === o.date && (x.last || '') === o.last))) error = PAST; if (error) return html(editor({ ...e, chosen: ev.chosen }, { at: who.at, action: home + '/edit', editing: true, error, back: home }), 400);
    const q = [db.prepare(`UPDATE events SET ${COLS.map((k) => k + ' = ?')}, seq = seq + 1, purged = 0 WHERE id = ?`).bind(...COLS.map((k) => col(e, k)), ev.id)];
    if (ev.final) {
      const o = e.options[0]; q.push(db.prepare('UPDATE options SET date = ?, time = ?, last = ? WHERE id = ?').bind(o.date, o.time, o.last, ev.final.id));
      if (o.date !== ev.final.date || o.time !== ev.final.time) q.push(db.prepare('UPDATE guests SET reminded = 0 WHERE event_id = ?').bind(ev.id));
      // A yes was to the old date. Nobody's counted in for a new one without being asked, and moving it back settles the question.
      if (when(o) !== when(ev.final)) q.push(db.prepare("UPDATE guests SET moved = CASE WHEN moved = '' THEN ?2 WHEN moved = ?3 THEN '' ELSE moved END WHERE event_id = ?1 AND status IN ('yes', 'maybe')").bind(ev.id, when(ev.final), when(o)));
    } else {
      // A date keeps its votes only while it's still the same day; a new day is a new question.
      const keep = new Set();
      for (const o of e.options) { const was = ev.options.find((x) => x.id === o.id && x.date === o.date && x.last === o.last) || ev.options.find((x) => x.date === o.date && x.time === o.time && x.last === o.last);
        if (was && !keep.has(was.id)) { keep.add(was.id); q.push(db.prepare('UPDATE options SET time = ? WHERE id = ?').bind(o.time, was.id)); } else q.push(db.prepare('INSERT INTO options (event_id, date, time, last) VALUES (?,?,?,?)').bind(ev.id, o.date, o.time, o.last)); }
      for (const x of ev.options) if (!keep.has(x.id)) q.push(db.prepare('DELETE FROM options WHERE id = ?').bind(x.id));
    }
    await db.batch(q);
    if (ev.final && when(e.options[0]) !== when(ev.final)) await datesMoved(db, ev, when(ev.final), f.get('notify') && mailOn(s));
    if (e.details.style === 'roles') await startRoles(db, ev.id);
    return said('saved', f.get('notify') ? await tellAll(c, await again(), 'changed') : 0);
  }
  // One look at what guests will plan around, before the invite can be shared. After that, changes are an ordinary edit.
  if (act === 'check') {
    if (ev.checked || ev.cancelled) return go(home);
    const place = !ev.details.out && await placeOf(db, s, who);
    if (method === 'GET') return html(V.checkPage(ev, { at: who.at, by: who.name || s.host, action: home + '/check', edit: home + '/edit', keep: ev.details.out ? undefined : !place || same_(place.location) === same_(ev.location) }));
    const f = await req.formData(), e = lookedOver(f, ev); await run(db, 'UPDATE events SET details = ?, hours = ?, min_people = ?, plus_ones = ?, show_names = ?, shareable = ?, repeat = ?, checked = 1, seq = seq + 1 WHERE id = ?', JSON.stringify(e.details), e.hours, e.min_people, e.plus_ones, e.show_names, e.shareable, e.repeat, ev.id);
    const house = { location: ev.location, hide_location: ev.hide_location, details: pickHouse(e.details) };
    if (f.get('keep_place') && !ev.details.out && HAS(house)) await keepPlace(db, who, house);
    return go(`${home}?m=created`);
  }
  if (act === 'costs') {
    if (!ev.details.trip) return go(home);
    if (method === 'GET') return html(V.costsPage(ev, s, { at: who.at, said: url.searchParams.get('p') }));
    const said = await changeCosts(db, ev, await req.formData()); return go(`${home}/costs${said ? `?p=${said}` : ''}`);
  }
  if (!act) return html(V.manage(ev, s, origin, { at: who.at, msg, plan: planFor(ev, s, { host: true }), planSaid: PLAN_SAID[url.searchParams.get('p')] || '', planAt: +url.searchParams.get('i') || 0, failed: await all(db, 'SELECT email, error FROM outbox WHERE event_id = ? AND error IS NOT NULL', ev.id) }));
  if (method !== 'POST') return go(home);
  if (act === 'plan') return planPost(c, ev, null, home);
  const f = await req.formData();
  if (act === 'delete') { await run(db, 'DELETE FROM events WHERE id = ?', ev.id); return go(who.at + '?m=deleted'); }
  if (act === 'remove') {
    // Someone the host took off the list shouldn't be offered the same event again.
    if (ev.open) await run(db, "INSERT INTO asks (event_id, email, name, note, status, created) SELECT event_id, email, name, '', 'no', ?2 FROM guests WHERE id = ?1 AND event_id = ?3 AND email IN (SELECT email FROM known) ON CONFLICT DO UPDATE SET status = 'no'", int(f.get('guest'), 0, 2 ** 52), Date.now(), ev.id);
    if (ev.guests.some((g) => g.id === +f.get('guest'))) await forgetPlanOf(db, [+f.get('guest')]);
    await run(db, 'DELETE FROM guests WHERE id = ? AND event_id = ?', int(f.get('guest'), 0, 2 ** 52), ev.id); return go(home + '?m=removed'); }
  if (act === 'ticket') { await run(db, 'UPDATE guests SET ticket = ? WHERE id = ? AND event_id = ?', f.get('on') ? 1 : 0, int(f.get('guest'), 0, 2 ** 52), ev.id); return go(home + '#replies'); }
  if (ev.cancelled) return go(home);
  if (act === 'ask') {
    const a = ev.asks.find((x) => x.id === +f.get('ask')), say = f.get('say'); if (!a || ev.over) return go(home);
    if (say === 'yes') {
      const token = rid(28);
      await db.batch([db.prepare(`INSERT INTO guests (event_id, token, name, email, status, plus_ones, note, created) SELECT event_id, ?1, name, email, ?2, 0, note, ?3 FROM asks WHERE id = ?4 AND status = 'new' ON CONFLICT DO NOTHING`).bind(token, ev.final ? 'yes' : null, Date.now(), a.id),
        db.prepare("UPDATE asks SET status = 'yes', note = '' WHERE id = ? AND status = 'new'").bind(a.id)]);
      const g = await one(db, 'SELECT * FROM guests WHERE token = ?', token);
      if (g) { await meet(db, ev, g.email, g.name, false); await queue(env, s, write('welcome', ev, s, origin, g)); }
      return go(home + '?m=letin');
    }
    if (say !== 'no' && say !== 'full') return go(home);
    const got = await run(db, "UPDATE asks SET status = 'no', note = '' WHERE id = ? AND status = 'new'", a.id);
    if (got.meta.changes) await queue(env, s, askMail(say, ev, s, origin, a));
    return go(home + '?m=passed');
  }
  if (act === 'lock') {
    const o = ev.options.find((x) => x.id === +f.get('option')); if (!o || ev.final || gone(o, ev)) return go(home);
    const time = TIME.test(f.get('time')) ? f.get('time') : '';
    // Only the request that actually sets the date sends the emails.
    const got = await run(db, 'UPDATE events SET chosen = ?, seq = seq + 1 WHERE id = ? AND chosen IS NULL', o.id, ev.id); if (!got.meta.changes) return go(home);
    const soon = startOf({ date: o.date, time: time || '09:00' }, ev.tz) - Date.now() < 864e5 ? 1 : 0;
    await db.batch([db.prepare('UPDATE options SET time = ? WHERE id = ?').bind(time, o.id), db.prepare(`UPDATE guests SET reminded = ?, status = COALESCE((SELECT answer FROM votes WHERE guest_id = guests.id AND option_id = ?), 'no') WHERE event_id = ?`).bind(soon, o.id, ev.id)]);
    await letGo(db, ev); return said('locked', await tellAll(c, await again(), 'locked'));
  }
  if (act === 'cancel') { await run(db, 'UPDATE events SET cancelled = 1, seq = seq + 1 WHERE id = ?', ev.id); const n = await tellAll(c, await again(), 'cancelled', str(f.get('text'), 1000)); await tellAskers(c, ev); return said('cancelled', n); }
  if (act === 'tell') { const t = str(f.get('text'), 3000); if (!t || !ev.details.trip) return go(home); await run(db, 'UPDATE events SET told = ? WHERE id = ?', Date.now(), ev.id); return said('sent', await tellAll(c, ev, 'message', t, (g) => g.status !== 'no')); }
  if (act === 'message') { const t = str(f.get('text'), 3000); return t ? said('sent', await tellAll(c, ev, 'message', t, (g) => !f.get('skip_no') || g.status !== 'no')) : go(home); }
  return go(home);
}

/* ---------- clockwork ---------- */
async function tick(env) {
  await ensure(env.DB);
  const db = env.DB, s = await settings(db), origin = s.origin, now = Date.now(); if (!origin) return;
  const c = { env, s, origin };
  for (const r of await all(db, 'SELECT id FROM events WHERE purged = 0')) {
    const ev = await load(db, 'id', r.id);
    if (ev.repeat && ev.final && ev.over && !ev.next_slug) {
      let d = ev.final.date; do d = nextDate(d, ev.repeat); while (endOf({ date: d, time: ev.final.time }, ev.tz, ev.hours) < now);
      const nx = await makeNext(db, ev, d);
      if (nx) for (const x of await all(db, 'SELECT * FROM followers WHERE series = ?', nx.series)) await queue(env, s, nextUp(nx, s, origin, x));
    }
    if (ev.last + s.keep_days * 864e5 < now) {
      await db.batch([...purgePlan(db, ev.id), db.prepare(`UPDATE guests SET email = NULL, note = '', via = NULL WHERE event_id = ?`).bind(ev.id), db.prepare('DELETE FROM outbox WHERE event_id = ?').bind(ev.id), db.prepare('DELETE FROM asks WHERE event_id = ?').bind(ev.id), db.prepare('UPDATE events SET purged = 1 WHERE id = ?').bind(ev.id)]);
      continue;
    }
    if (!ev.final || ev.cancelled || ev.over || !mailOn(s)) continue;
    const start = startOf({ ...ev.final, time: ev.final.time || '09:00' }, ev.tz);
    // One email about tickets, two days before the deadline, only to people it's still a question for.
    if (ev.details.buyby && (selfServe(ev.details) || hostBuys(ev.details))) {
      const end = toUtc(ev.details.buyby, '20:00', ev.tz), open = toUtc(ev.details.buyby, '09:00', ev.tz) - 2 * 864e5;
      if (now >= open && now < end && now < start) for (const g of ev.guests) if (!g.nudged && g.email && g.created < open && (selfServe(ev.details) ? g.status === 'yes' && !g.ticket : g.status === 'maybe')) {
        const claim = await run(db, 'UPDATE guests SET nudged = 1 WHERE id = ? AND nudged = 0', g.id);
        if (claim.meta.changes) await queue(env, s, write('tickets', ev, s, origin, g));
      }
    }
    if (now < start - 864e5 || now > start - 36e5) continue;
    for (const g of ev.guests) if (!g.reminded && g.status !== 'no' && g.email) {
      const claim = await run(db, 'UPDATE guests SET reminded = 1 WHERE id = ? AND reminded = 0', g.id);
      // Someone who only just replied already has the details in front of them.
      if (claim.meta.changes && g.created < start - 864e5) await queue(env, s, write('reminder', ev, s, origin, g));
    }
  }
  // A year on, names go as well. The answers stay, so a host can still see how many came. Other people's invites, answered from
  // here, lose the names they came with too.
  const year = new Date(now - 365 * 864e5).toISOString().slice(0, 10), old = (await all(db, `SELECT e.id FROM events e WHERE e.purged = 1 AND (SELECT MAX(MAX(o.date, o.last)) FROM options o WHERE o.event_id = e.id AND (e.chosen IS NULL OR o.id = e.chosen)) < ?`, year)).map((x) => x.id);
  for (const id of old) await db.batch([db.prepare("UPDATE guests SET name = 'A guest', listed = 0 WHERE event_id = ?").bind(id), db.prepare('UPDATE events SET purged = 2 WHERE id = ?').bind(id)]);
  await run(db, `UPDATE invites SET data = json_set(data, '$.names', json('[]'), '$.plan', json('[]')) WHERE json_array_length(data, '$.names') + COALESCE(json_array_length(data, '$.plan'), 0) > 0 AND (SELECT MAX(MAX(json_extract(o.value, '$.date'), COALESCE(json_extract(o.value, '$.last'), ''))) FROM json_each(invites.data, '$.options') o) < ?`, year);
  // Once a removed host's event has been cleared out, their address goes too. The name stays, so it never becomes someone else's.
  await run(db, "UPDATE events SET owner = 'gone' WHERE purged > 0 AND owner IS NOT NULL AND owner NOT IN (SELECT email FROM hosts)");
  await forgetHosts(db);
  await run(db, 'DELETE FROM followers WHERE series NOT IN (SELECT COALESCE(series, slug) FROM events WHERE purged = 0)');
  await run(db, 'DELETE FROM passes WHERE created < (CASE phone WHEN 1 THEN ?1 ELSE ?2 END) OR (email NOT IN (SELECT email FROM guests WHERE email IS NOT NULL) AND email NOT IN (SELECT email FROM followers) AND email NOT IN (SELECT email FROM hosts) AND email NOT IN (SELECT email FROM known))', now - PHONE, now - PASS);
  await run(db, `DELETE FROM settings WHERE k LIKE 'link:%' AND CAST(v AS INTEGER) < ?`, now - 864e5);
  await run(db, 'DELETE FROM outbox WHERE event_id IS NULL AND created < ?', now - 7 * 864e5);
  for (const i of await all(db, 'SELECT * FROM invites WHERE gone = 0 AND checked < ? ORDER BY checked LIMIT 20', now - 55 * 6e4)) { const inv = invite(i); if (inv.data.repeat ? !inv.data.next : !inv.data.over && !inv.data.cancelled) await refresh(c, inv, true); }
  await flush(env, s);
}

const outsider = (req, url) => { const from = req.headers.get('origin'); return from && from !== 'null' ? from !== url.origin : req.headers.get('sec-fetch-site') !== 'same-origin'; };
// Signs each page on its way out. If the database is having a moment, the page goes out unsigned.
async function signed(res, req, env) {
  if (!/^text\/html/.test(res.headers.get('content-type') || '')) return res;
  let by = ''; try { await ensure(env.DB); by = V.signature(await settings(env.DB, req.cf)); } catch { /* unsigned */ }
  const t = (await res.text()).replaceAll(V.SIGNED, () => by); return new Response(typesetPage(env.BETA ? V.beta(t) : t), res);
}
export default {
  async fetch(req, env, ctx) {
    const res = await answer(req, env, ctx);
    ctx.waitUntil(count(req, res.status, env.DB).catch((e) => console.error('count', e.message)));
    return signed(res, req, env);
  },
  async scheduled(_, env) { await tick(env); },
};
// The made-up dates are in the visitor's own time zone.
const near = (req) => validTz(req.cf?.timezone) ? req.cf.timezone : 'America/Chicago';
async function answer(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname, method = req.method === 'HEAD' ? 'GET' : req.method;
    try {
      if ((env.HOST_PASSWORD || '').length < 10) return html(V.simple('Almost there', 'Set a secret called HOST_PASSWORD, at least 10 characters long, on this Worker in Cloudflare (Settings, then Variables and Secrets). Then reload.'), 503);
      if (path === '/.well-known/invitation-engine') return json({ software: 'invitation-engine', protocol: 1 });
      // The front page opens even if the database doesn't. It only leaves out the way to get a lost link.
      if (path === '/') { let mail = false; try { await ensure(env.DB); mail = mailOn(await settings(env.DB)); } catch (e) { console.warn('front', e.message); } return front(V.home(mail, dinner(near(req))), env); }
      if (path === '/about') return front(V.aboutPage(url.origin), env);
      // Kept by the browser. Nothing is ever sent here, so there's nothing to load or save.
      if (path === '/usual') return method === 'GET' ? html(V.usualPage()) : go('/usual');
      // Made-up people only, so it runs without the database.
      if (path === '/demo' || path.startsWith('/demo/')) {
        if (method !== 'GET' && method !== 'POST') return html(V.simple('Not allowed', "That isn't something this page does."), 405);
        if (method === 'POST' && outsider(req, url)) return html(V.simple('That came from somewhere else', 'Go back, reload the page and try again.'), 403);
        return await demo({ req, url, tz: near(req) }, path, method, { html, go, missing, readEvent, fromForm, calendar, elsewhere, inPlace: HAS, maker: env.MADE_BY, front: (b) => front(b, env) });
      }
      await ensure(env.DB);
      const s = await settings(env.DB, req.cf), c = { req, env, s, url, origin: url.origin, secure: url.protocol === 'https:' ? '; Secure' : '' };
      let res;
      if (path.startsWith('/api/')) res = await api(c, path, method);
      else {
        if (method !== 'GET' && method !== 'POST') return html(V.simple('Not allowed', "That isn't something this page does."), 405);
        if (method === 'POST' && outsider(req, url)) return html(V.simple('That came from somewhere else', 'Go back, reload the page and try again.'), 403);
        c.host = await signedIn(req, env, s);
        res = path === '/host' || path.startsWith('/host/') ? await host(c, path, method) : await guest(c, path, method);
      }
      if (method !== 'GET') ctx.waitUntil(settings(env.DB).then((n) => flush(env, n)));
      return res || missing();
    } catch (e) {
      console.error(path.replace(/\/(r|mine|stop)\/\w+/, '/$1/…'), e.stack || e);
      return path.startsWith('/api/') ? json({ error: 'Something broke' }, 500) : html(V.simple('Something broke', 'That one is on us. Try again in a minute.'), 500);
    }
}
