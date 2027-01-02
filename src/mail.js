// Every email goes through a small outbox so a hiccup means a retry, not a lost message.
// Rows are deleted the moment they're sent.
import { all, run } from './db.js';
import { planText } from './trips.js';
import { deckText } from './deck.js';
import { ics, when, until, DETAILS, mapLinks, rulesOf, repeatText, cautions, label, ticketFacts, selfServe, gaming } from './util.js';
import { typeset } from './punctuation.js';
const b64 = (s) => { let o = ''; for (const b of new TextEncoder().encode(s)) o += String.fromCharCode(b); return btoa(o); };
export const mailOn = (s) => !!s.from;
export const place = (ev) => ev.location ? `Where: ${ev.location}\n` : '';

export async function queue(env, s, m) {
  if (!mailOn(s) || !m.to) return;
  await run(env.DB, 'INSERT INTO outbox (event_id, guest_id, email, subject, body, ics, next, created, sender, reply) VALUES (?,?,?,?,?,?,?,?,?,?)',
    m.event ?? null, m.guest ?? null, m.to, m.subject.replace(/\s+/g, ' ').slice(0, 180), m.text, m.ics ?? null, Date.now(), Date.now(), m.sender ?? null, m.reply ?? null);
}
export async function deliver(env, s, m) {
  await env.EMAIL.send({
    to: m.email, from: { email: s.from, name: typeset(m.sender || s.host) }, ...(m.reply || s.email ? { replyTo: m.reply || s.email } : {}), subject: (env.BETA ? 'Test: ' : '') + typeset(m.subject), text: typeset(m.body),
    ...(m.ics ? { attachments: [{ content: b64(m.ics), filename: 'invite.ics', type: 'text/calendar', disposition: 'attachment' }] } : {}),
  });
}
export async function flush(env, s) {
  if (!mailOn(s)) return;
  const now = Date.now();
  for (const m of await all(env.DB, 'SELECT * FROM outbox WHERE next <= ? AND tries < 6 ORDER BY id LIMIT 50', now)) {
    // Claim it first: two overlapping runs must not both send it.
    const c = await run(env.DB, 'UPDATE outbox SET tries = tries + 1, next = ? WHERE id = ? AND tries = ?', now + 15 * 6e4 * 2 ** m.tries, m.id, m.tries);
    if (!c.meta.changes) continue;
    try { await deliver(env, s, m); await run(env.DB, 'DELETE FROM outbox WHERE id = ?', m.id); }
    catch (e) { await run(env.DB, 'UPDATE outbox SET error = ? WHERE id = ?', String(e.code || e.message || e).slice(0, 200), m.id); }
  }
}
const part = (ev, there) => DETAILS.filter(([k, , , p]) => ev.details[k] && !!p === there).map(([k, l]) => `${label(k, l, ev.details)}: ${ev.details[k]}\n${k === 'drinks' ? cautions(ev.details).map((t) => t + '\n').join('') : ''}`).join('');
// Plain facts about tickets, the same ones the invite shows.
export const ticketText = (ev, host) => { const d = ev.details, f = ticketFacts(d, host, ev.tz); return [f.length && [...f, d.tix, d.link && `${d.tickets && d.tickets !== 'door' && selfServe(d) ? 'Tickets' : 'More about it'}: ${d.link}`, d.pay && `How to pay ${host} back: ${d.pay}`].filter(Boolean).join('\n')].filter(Boolean).map((t) => `${d.tickets ? 'TICKETS' : 'WHAT IT COSTS'}\n${t}\n`).join(''); };
const know = (ev) => {
  const rules = rulesOf(ev.details).map(([, t]) => `- ${t}\n`).join('');
  const go = part(ev, true) + (ev.details.map ? `Transit directions: ${mapLinks(ev.details.map)[0][1]}\n` : '');
  return [ticketText(ev, ev.voice), planText(ev), gaming(ev.details) && deckText(ev.details), part(ev, false), rules && `${ev.details.out ? 'GROUND' : 'HOUSE'} RULES\n${rules}`, go && `GETTING THERE\n${ev.details.map ? ev.details.map + '\n' : ''}${go}`].filter(Boolean).join('\n');
};
// A friend's event speaks in the friend's name, and replies go to them.
const voice = (s, ev) => ev.owner_name ? { ...s, host: ev.owner_name, site: s.host } : s;
const sent = (ev) => ev.owner_name ? { sender: ev.owner_name, reply: ev.owner.includes('@') ? ev.owner : null } : {};
const foot = (s, origin, g) => `\n\nChange your answer, or delete your details:\n${origin}/r/${g.token}\n\nEverything you've replied to here, in one place:\n${origin}/mine\n\n${s.host} only emails you about this event. Your email address and note are deleted ${s.keep_days} days after it's over, and your name after a year, unless you asked to see other things you could come to. Delete your reply and it all goes at once.${s.site ? ` This invite is on ${s.site}'s site, so ${s.site} can see replies too.` : ''}`;
const Q = { yes: "You're in", maybe: "You're a maybe", no: "You can't make it" };

export function write(kind, ev, s0, origin, g, extra = '') {
  const s = voice(s0, ev); ev = { ...ev, voice: s.host }; const m = { event: ev.id, guest: g.id, to: g.email, ...sent(ev) }, f = foot(s, origin, g);
  const file = ev.final ? ics(ev, ev.final, origin, { location: ev.location, cancelled: kind === 'cancelled' }) : null;
  const end = ev.final && until(ev.final, ev.hours);
  const at = ev.final ? `When: ${when(ev.final)}${end ? ` until about ${end}` : ''}\n${place(ev)}${g.status === 'no' ? '' : know(ev) && '\n' + know(ev)}` : '';
  if (kind === 'confirm') return ev.final
    ? { ...m, subject: `${Q[g.status]}: ${ev.title}`, text: `Hi ${g.name},\n\n${g.status === 'no' ? `Thanks for letting us know. Hope to see you another time. If that changes, the link below still works.` : `${Q[g.status]}.\n\n${at}`}${f}`, ics: g.status === 'no' ? null : file }
    : { ...m, subject: `Got your dates: ${ev.title}`, text: `Hi ${g.name},\n\nThanks, your dates are in. You'll get one email when ${s.host} picks a day.${f}` };
  if (kind === 'welcome') return { ...m, subject: `${ev.final ? "You're in" : 'Come along'}: ${ev.title}`, ics: file, text: `Hi ${g.name},\n\nYou asked, and ${s.host} said yes. ${ev.final ? `You're down as coming.\n\n${at}` : `There's no date yet. Mark the ones that work for you:\n${origin}/r/${g.token}\n`}${ev.show_names ? "\nGuests who might come can see each other's names. Yours is off that list unless you add it, from the link below." : ''}${f}` };
  if (kind === 'link') return { ...m, subject: `Your link: ${ev.title}`, text: `Hi ${g.name},\n\nYou'd already replied to this one, so here's your private link again.${f}` };
  if (kind === 'locked') return { ...m, subject: `It's on: ${ev.title}, ${when(ev.final)}`, ics: g.status === 'no' ? null : file,
    text: `Hi ${g.name},\n\n${ev.title} has a date.\n\n${at}\n${{ yes: "You said this one works, so you're on the list.", maybe: 'You said this one works if need be, so you\'re down as a maybe.', no: "You hadn't marked this one as working, so you're down as a no. If that's changed, use the link below." }[g.status]}${f}` };
  if (kind === 'changed') return { ...m, subject: `Updated: ${ev.title}`, ics: g.status === 'no' ? null : file, text: `Hi ${g.name},\n\n${s.host} changed the details for ${ev.title}.\n\n${ev.final && g.moved && g.status !== 'no' ? `You answered for ${g.moved}. Open your link below to say if the new one works.\n\n` : ''}${at || 'The date options have changed. Have another look and mark what works:\n' + `${origin}/r/${g.token}\n`}${f}` };
  if (kind === 'cancelled') return { ...m, subject: `Canceled: ${ev.title}`, ics: g.status === 'no' ? null : file, text: `Hi ${g.name},\n\n${ev.title} is canceled.${extra ? `\n\n${extra}` : ''}${ev.details.tickets === 'own' && g.status !== 'no' ? "\n\nIf you've bought a ticket, check with the place that sold it about a refund. This site didn't sell it, so it can't give you one." : ''}${f}` };
  if (kind === 'tickets') return { ...m, subject: `Tickets for ${ev.title}`, text: `Hi ${g.name},\n\n${selfServe(ev.details) ? "You're in, and this one needs a ticket. If you already have yours, check the box on your page and that's that." : `You're down as a maybe, and this one needs tickets. If you know either way, now's a good time to say.`}\n\n${ticketText(ev, s.host)}\nWhen: ${when(ev.final)}\n${place(ev)}${f}` };
  if (kind === 'reminder') return { ...m, subject: `Coming up: ${ev.title}`, text: `Hi ${g.name},\n\nA reminder that ${ev.title} is nearly here. ${g.moved && g.status !== 'no' ? 'The date moved after you answered, so open your link below and say if it still works.' : g.status === 'maybe' ? "You're down as a maybe. If you know now, a quick yes or no helps." : 'See you there.'}\n\n${at}${f}` };
  if (kind === 'message') return { ...m, subject: `About ${ev.title}`, text: `Hi ${g.name},\n\n${extra}\n\n${s.host}${f}` };
}
// For someone who asked to come. Nobody has to write the no themselves, but it goes out in their name, so they see it first.
export const ASKED = { no: (x) => `Thanks for asking about ${x}. It isn't going to work out this time.`, full: (x) => `Thanks for asking about ${x}. This one's full up.`, cancelled: (x) => `You asked about ${x}. It's canceled, so there's nothing left to decide. Thanks for asking.` };
export const askMail = (kind, ev, s0, origin, a, s = voice(s0, ev)) => ({ event: ev.id, to: a.email, ...sent(ev), subject: `About ${ev.title}`,
  text: `Hi ${a.name},\n\n${ASKED[kind](ev.title)}\n\n${s.host}\n\nYou only get an answer like this when you've asked to come to something. To see the rest, or stop seeing them:\n${origin}/mine` });
// For people who asked to hear about each one of a repeating event.
export const nextUp = (ev, s0, origin, x, s = voice(s0, ev)) => ({ event: ev.id, to: x.email, ...sent(ev), subject: `Next one: ${ev.title}, ${when(ev.final)}`,
  text: `Hi ${x.name},\n\n${ev.title} is happening again.\n\nWhen: ${when(ev.final)}\n${ev.hide_location ? '' : place(ev)}\nLet us know if you can come:\n${origin}/e/${ev.slug}\n\n${repeatText(ev.repeat, ev.final.date)}. You asked ${s.host} to tell you about each one. To stop:\n${origin}/stop/${x.token}` });
// One link to everything a guest has replied to. Only ever sent to the address itself.
export const mineMail = (s, origin, email, token) => ({ to: email, subject: 'Your invites, all in one place',
  text: `Here's your page on ${s.host}'s site, with everything you've replied to:\n${origin}/mine/${token}\n\nFor the next day this link can do anything, including delete your replies. After that it can still look things up and change an answer, for 30 days. Don't forward this one.\n\nDidn't ask for this? Someone typed your address by mistake. Nothing's changed, and you can ignore it.` });
export const welcomeMail = (s, origin, h, token) => ({ to: h.email, subject: `${s.host} saved you a set of keys`,
  text: `Hi ${h.name},\n\nYou can now host your own things on ${s.host}'s invite site. Pick a kind of night, choose a date, and share the link. Invites go out in your name, and replies to them come to you.\n\nStart here:\n${origin}/mine/${token}\n\nThat link can make and change events for a day. After that, get a fresh one any time:\n${origin}/mine\n\nWorth knowing: ${s.host} runs the site, so ${s.host} can see your events and who replied.\n\nNot interested? Ignore this. Nothing happens unless you make something.` });
