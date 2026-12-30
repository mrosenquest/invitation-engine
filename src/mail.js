// Every email goes through a small outbox so a hiccup means a retry, not a lost message.
// Rows are deleted the moment they're sent.
import { all, run } from './db.js';
import { ics, when, until, DETAILS, mapLinks, rulesOf, repeatText, cautions } from './util.js';
const b64 = (s) => { let o = ''; for (const b of new TextEncoder().encode(s)) o += String.fromCharCode(b); return btoa(o); };
export const mailOn = (s) => !!s.from;
export const place = (ev) => ev.location ? `Where: ${ev.location}\n` : '';

export async function queue(env, s, m) {
  if (!mailOn(s) || !m.to) return;
  await run(env.DB, 'INSERT INTO outbox (event_id, guest_id, email, subject, body, ics, next, created) VALUES (?,?,?,?,?,?,?,?)',
    m.event ?? null, m.guest ?? null, m.to, m.subject.replace(/\s+/g, ' ').slice(0, 180), m.text, m.ics ?? null, Date.now(), Date.now());
}
export async function deliver(env, s, m) {
  await env.EMAIL.send({
    to: m.email, from: { email: s.from, name: s.host }, ...(s.email ? { replyTo: s.email } : {}), subject: m.subject, text: m.body,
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
const part = (ev, there) => DETAILS.filter(([k, , , p]) => ev.details[k] && !!p === there).map(([k, l]) => `${l}: ${ev.details[k]}\n${k === 'drinks' ? cautions(ev.details).map((t) => t + '\n').join('') : ''}`).join('');
const know = (ev) => {
  const rules = rulesOf(ev.details).map(([, t]) => `- ${t}\n`).join('');
  const go = part(ev, true) + (ev.details.map ? `Transit directions: ${mapLinks(ev.details.map)[0][1]}\n` : '');
  return [part(ev, false), rules && `HOUSE RULES\n${rules}`, go && `GETTING THERE\n${ev.details.map ? ev.details.map + '\n' : ''}${go}`].filter(Boolean).join('\n');
};
const foot = (s, origin, g) => `\n\nChange your answer, or delete your details:\n${origin}/r/${g.token}\n\nEverything you've replied to here, in one place:\n${origin}/mine\n\n${s.host} only emails you about this event. Your address is deleted ${s.keep_days} days after it's over.`;
const Q = { yes: "You're in", maybe: "You're a maybe", no: "You can't make it" };

export function write(kind, ev, s, origin, g, extra = '') {
  const m = { event: ev.id, guest: g.id, to: g.email }, f = foot(s, origin, g);
  const file = ev.final ? ics(ev, ev.final, origin, { location: ev.location, cancelled: kind === 'cancelled' }) : null;
  const end = ev.final && until(ev.final, ev.hours);
  const at = ev.final ? `When: ${when(ev.final)}${end ? ` until about ${end}` : ''}\n${place(ev)}${g.status === 'no' ? '' : know(ev) && '\n' + know(ev)}` : '';
  if (kind === 'confirm') return ev.final
    ? { ...m, subject: `${Q[g.status]}: ${ev.title}`, text: `Hi ${g.name},\n\n${g.status === 'no' ? `Noted, and no hard feelings. If that changes, the link below still works.` : `${Q[g.status]}.\n\n${at}`}${f}`, ics: g.status === 'no' ? null : file }
    : { ...m, subject: `Got your dates: ${ev.title}`, text: `Hi ${g.name},\n\nThanks, your dates are in. You'll get one email when ${s.host} picks a day.${f}` };
  if (kind === 'link') return { ...m, subject: `Your link: ${ev.title}`, text: `Hi ${g.name},\n\nYou'd already replied to this one, so here's your private link again.${f}` };
  if (kind === 'locked') return { ...m, subject: `It's on: ${ev.title}, ${when(ev.final)}`, ics: g.status === 'no' ? null : file,
    text: `Hi ${g.name},\n\n${ev.title} has a date.\n\n${at}\n${{ yes: "You said this one works, so you're on the list.", maybe: 'You said this one works if need be, so you\'re down as a maybe.', no: "You hadn't marked this one as working, so you're down as a no. If that's changed, use the link below." }[g.status]}${f}` };
  if (kind === 'changed') return { ...m, subject: `Updated: ${ev.title}`, ics: g.status === 'no' ? null : file, text: `Hi ${g.name},\n\n${s.host} changed the details for ${ev.title}.\n\n${at || 'The date options have changed. Have another look and mark what works:\n' + `${origin}/r/${g.token}\n`}${f}` };
  if (kind === 'cancelled') return { ...m, subject: `Cancelled: ${ev.title}`, ics: g.status === 'no' ? null : file, text: `Hi ${g.name},\n\n${ev.title} is cancelled.${extra ? `\n\n${extra}` : ''}${f}` };
  if (kind === 'reminder') return { ...m, subject: `Coming up: ${ev.title}`, text: `Hi ${g.name},\n\nA reminder that ${ev.title} is nearly here. ${g.status === 'maybe' ? "You're down as a maybe. If you know now, a quick yes or no helps." : 'See you there.'}\n\n${at}${f}` };
  if (kind === 'message') return { ...m, subject: `About ${ev.title}`, text: `Hi ${g.name},\n\n${extra}\n\n${s.host}${f}` };
}
// For people who asked to hear about each one of a repeating event.
export const nextUp = (ev, s, origin, x) => ({ event: ev.id, to: x.email, subject: `Next one: ${ev.title}, ${when(ev.final)}`,
  text: `Hi ${x.name},\n\n${ev.title} is happening again.\n\nWhen: ${when(ev.final)}\n${ev.hide_location ? '' : place(ev)}\nSay if you're coming (or don't, that's allowed):\n${origin}/e/${ev.slug}\n\n${repeatText(ev.repeat, ev.final.date)}. You asked ${s.host} to tell you about each one. To stop:\n${origin}/stop/${x.token}` });
// One link to everything a guest has replied to. Only ever sent to the address itself.
export const mineMail = (s, origin, email, token) => ({ to: email, subject: 'Your invites, all in one place',
  text: `Here's everything you've replied to from ${s.host}:\n${origin}/mine/${token}\n\nFor the next day this link can do anything, including delete your replies. After that it can still look things up and change an answer, for 30 days. Don't forward this one.\n\nDidn't ask for this? Someone typed your address by mistake. Nothing's changed, and you can ignore it.` });
