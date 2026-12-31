import { h, bits, clock, when, until, Raw, DETAILS, mapLinks, RULES, rulesOf, REPEATS, repeatText, endOf, cautions, fits, label, TICKETS, ticketFacts, selfServe, hostBuys } from './util.js';
import { plan, numbers, lamp, vignette } from './plan.js';
import { picksFor, VIBES, NOTES, NOTES_OUT, TIX, TEMPLATES, SCENES, sceneFits, split } from './templates.js';
export const REPO = 'https://github.com/mrosenquest/invitation-engine';
// Stored names stay as they were; these are the rooms people see.
const ROOMS = { fern: 'Den', tomato: 'Library', marigold: 'Kitchen', lake: 'Porch', plum: 'Attic', ink: 'Basement' };
export const THEMES = Object.keys(ROOMS);
const theme = (t) => THEMES.includes(t) ? t : 'fern';
const n = (x, s, p = s + 's') => `${x} ${x === 1 ? s : p}`;

export const page = ({ title, theme: t = 'fern', hero, body, host, og, art }) => '<!doctype html>' + h`<html lang="en-US"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="robots" content="noindex">${og && h`<meta property="og:title" content="${og.title}"><meta property="og:description" content="${og.text}">`}
<link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script></head>
<body class="t-${theme(t)}">${host === 'friend' ? h`<nav><a href="/mine/host">Your events</a><a href="/mine">Your invites</a></nav>` : host && h`<nav><a href="/host">Your events</a><a href="/host/settings">Settings</a><form method="post" action="/host/logout"><button class="link">Sign out</button></form></nav>`}
<header><div class="wrap">${hero}</div>${art && h`<div class="wrap art">${art}</div>`}</header><main class="wrap">${body}</main></body></html>`;
export const simple = (title, text, host, link) => page({ title, host, art: !host && lamp(), hero: h`<h1>${title}</h1>`, body: h`<p class="lead">${text}</p>${link && h`<p><a class="btn" href="${link.href}">${link.text}</a></p>`}` });

export const leaf = (o) => { const b = bits(o.date); return h`<span class="leaf" aria-hidden="true"><i>${b.dow}</i><b>${b.day}</b><i>${b.mon}</i></span>`; };
const said = { yes: 'Going', maybe: 'Maybe', no: "Can't make it" };

const gone = (o, p) => endOf(o, p.tz, p.hours) < Date.now();
export function hero(p) {
  const f = p.options.find((o) => o.id === p.chosen);
  return h`<p class="from">${p.host} is inviting you</p><h1>${p.title}</h1>${p.vibe && h`<p class="vibe">${p.vibe}</p>`}
  ${p.cancelled ? h`<p class="stamp">Canceled</p>` : f ? h`<p class="when">${when(f)}${until(f, p.hours) && h` <span>until about ${until(f, p.hours)}</span>`}</p>${p.repeat && h`<p class="where">${repeatText(p.repeat, f.date)}</p>`}` : h`<p class="when">${n(p.options.filter((o) => !gone(o, p)).length, 'possible date')}. Help pick one.</p>`}
  ${p.location ? h`<p class="where">${p.location}</p>` : p.locationHidden && h`<p class="where">Address shown once you reply</p>`}`;
}
const list = (d, there) => { const num = numbers(d), r = DETAILS.filter(([k, , , p]) => d[k] && !!p === there); return r.length > 0 && h`<dl class="know">${r.map(([k, l]) => h`<div${!num[k] && h` class="plain"`}><dt>${num[k] && h`<i class="num">${num[k]}</i>`}${label(k, l, d)}</dt><dd class="pre">${d[k]}</dd>${k === 'drinks' && cautions(d).map((t) => h`<dd class="care">${t}</dd>`)}</div>`)}</dl>`; };
const know = (d = {}) => {
  const go = list(d, true);
  return Object.keys(d).length > 0 && h`${list(d, false)}${rulesOf(d).length > 0 && h`<h2>${d.out ? 'Ground rules' : 'House rules'}</h2><ul class="rules">${rulesOf(d).map(([, t]) => h`<li>${t}</li>`)}</ul>`}${(go || d.map) && h`<h2>Getting there</h2>${d.map && h`<p class="lead">${d.map}</p><p class="row left">${mapLinks(d.map).map(([n, u]) => h`<a class="btn" href="${u}" rel="noreferrer">Transit in ${n}</a>`)}</p>`}${go}`}`;
};
// Who buys, what it costs, by when. Said before anything else, because it's the part people worry about.
const tickets = (p) => {
  const d = p.details || {}, facts = ticketFacts(d, p.host, p.tz), can = !p.cancelled && !p.over; if (!facts.length && !d.link && !d.tix) return '';
  return h`<section class="tix"><h2>${d.tickets ? 'Tickets' : d.price ? 'What it costs' : 'Before you go'}</h2>${facts.map((t, i) => h`<p${i === 0 && new Raw(' class="lead"')}>${t}</p>`)}${d.tix && h`<p class="pre">${d.tix}</p>`}${d.pay && h`<p><b>How to pay ${p.host} back:</b> ${d.pay}</p>`}
  ${d.link && can && h`<p><a class="btn${selfServe(d) && ' solid'}" href="${d.link}" rel="noreferrer">${selfServe(d) ? (d.tickets === 'book' ? 'Reserve' : 'Tickets') : 'More about it'} at ${new URL(d.link).hostname.replace(/^www\./, '')}</a></p>`}</section>`;
};
export function about(p) {
  const f = p.options.find((o) => o.id === p.chosen);
  const count = f ? [p.going && `${p.going} going`, p.maybes && `${n(p.maybes, 'maybe')}`].filter(Boolean).join(', ') : p.replies ? `${n(p.replies, 'reply', 'replies')} so far` : '';
  return h`${p.description && h`<p class="lead pre">${p.description}</p>`}${tickets(p)}
  ${know(p.details)}
  ${(count || p.minPeople > 1) && h`<p class="count">${count}${count && p.minPeople > 1 ? '. ' : ''}${p.minPeople > 1 && `Needs at least ${p.minPeople} people.`}</p>`}${p.spots > 0 && !p.over && h`<p class="count">${f && p.left !== null ? (p.left ? `${n(p.left, 'spot')} left of ${p.spots}.` : `All ${p.spots} spots are taken.`) : `Room for ${p.spots}.`}</p>`}
  ${p.names.length > 0 && h`<ul class="names">${p.names.map((x) => h`<li>${x.name}${x.plus > 0 && ` +${x.plus}`}${x.status === 'maybe' && h` <small>maybe</small>`}</li>`)}</ul><p class="hint">Not everyone puts their name here, and that's fine.</p>`}`;
}
const pick = (name, label, val, opts) => h`<fieldset class="pick"><legend class="sr">${label}</legend>${opts.map(([v, t]) => h`<label><input type="radio" name="${name}" value="${v}"${val === v && new Raw(' checked')}><span class="${v}">${t}</span></label>`)}</fieldset>`;

export function replyForm(p, { action, reply, values = {}, email = true, mail = true, clashes = {}, keep = 30, button }) {
  const f = p.options.find((o) => o.id === p.chosen), r = reply || values;
  return h`<form method="post" action="${action}" class="reply">
  ${f ? h`<h2>Can you make it?</h2>${p.left === 0 && r.status !== 'yes' && h`<p>It's full. Say maybe, and ${p.host} will know you'd like in if a spot opens up.</p>`}${pick('status', 'Can you make it?', r.status, [...(p.left === 0 && r.status !== 'yes' ? [] : [['yes', "I'm in"]]), ['maybe', 'Maybe'], ['no', "Can't"]])}${selfServe(p.details) && !p.cancelled && h`<input type="hidden" name="tix" value="1">${check('ticket', r.ticket, p.details.tickets === 'book' ? "I've reserved my spot" : "I've got my ticket")}`}${clashes[f.id] && h`<p class="clash">Same day as ${clashes[f.id]}</p>`}`
    : h`<h2>Which dates work?</h2><p class="hint">Anything you skip counts as a no. No explanation needed.</p><ol class="dates">${p.options.map((o) => h`<li>${leaf(o)}<div><p><b>${o.time ? clock(o.time) : 'Time to be decided'}</b> <span class="tally">${o.yes ? `${o.yes} can` : ''}${o.yes && o.maybe ? ', ' : ''}${o.maybe ? `${o.maybe} if need be` : ''}</span></p>
    ${gone(o, p) ? h`<p class="hint">This one's gone by.</p>` : pick('v_' + o.id, when(o), r.votes?.[o.id], [['yes', 'Yes'], ['maybe', 'If need be'], ['no', 'No']])}${clashes[o.id] && h`<p class="clash">Same day as ${clashes[o.id]}</p>`}</div></li>`)}</ol>`}
  <label>Your name<input name="name" required maxlength="60" autocomplete="name" value="${r.name}"></label>
  ${email && h`<label>Email<input name="email" type="email" required maxlength="200" autocomplete="email" value="${r.email}"></label>
  <p class="hint">${mail ? `For this event only: a confirmation, news from ${p.host}, and one reminder${p.details?.buyby ? ', plus one about tickets if you need it' : ''}. Deleted ${keep} days after it's over.` : `Only ${p.host} sees it. Deleted ${keep} days after it's over.`}${p.site && ` ${p.site} runs this site and can see replies too.`}</p>`}
  ${email && mail && p.repeat && check('follow', r.follow, h`Email me about each new date too. ${'You can stop any time.'}`)}
  ${p.plusOnes && h`<label>Bringing anyone?<select name="plus">${[0, 1, 2, 3, 4, 5].map((i) => h`<option value="${i}"${(r.plusOnes || 0) === i && new Raw(' selected')}>${i ? `Plus ${i}` : 'Just me'}</option>`)}</select></label>`}
  ${picks('note', `Anything ${p.host} should know?`, r.note, p.details?.out ? NOTES_OUT : NOTES, { hint: p.site ? `Optional. Only ${p.host} and ${p.site} see it.` : 'Optional. Only the host sees it.', show: 4 })}
  ${p.showNames ? h`<input type="hidden" name="names" value="1"><p class="names-note">Guests who've replied can see each other's names${p.chosen ? '' : ', but not which dates they picked'}. You don't have to be on that list.</p>${check('unlisted', r.listed === false, 'Keep my name off the list')}<p class="hint">${p.host} still sees it${p.site && `, and so does ${p.site}`}.</p>`
    : h`<p class="hint">${p.showNames === false ? `Other guests won't see your name.` : `${p.host}'s site is an older version. It may show your name to other guests.`}</p>`}
  <p class="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></p>
  <button class="go">${button || (reply ? 'Save changes' : 'Send reply')}</button></form>`;
}
// Tap-to-pick answers, with a box for anything else. Works without scripts: they're just checkboxes.
export function picks(name, label, text, options, { sep = '\n', hint, max = 500, eg, show = 6 } = {}) {
  const { on, rest } = split(text, options, sep), box = sep === '\n' ? h`<textarea name="d_${name}" rows="2" maxlength="${max}" placeholder="${eg}" aria-label="${label}, in your own words">${rest}</textarea>` : h`<input name="d_${name}" maxlength="${max}" placeholder="${eg}" value="${rest}" aria-label="${label}, in your own words">`;
  // What's ticked comes first, then enough others to get the idea.
  const order = [...options.filter((o) => on.has(o)), ...options.filter((o) => !on.has(o))], cut = Math.max(on.size + 2, show), first = order.slice(0, cut), more = order.slice(cut);
  const chip = (o) => h`<label><input type="checkbox" name="c_${name}" value="${o}"${on.has(o) && new Raw(' checked')}><span>${o.replace(/\.$/, '')}</span></label>`;
  return h`<fieldset class="chips"><legend>${label}</legend>${hint && h`<p class="hint">${hint}</p>`}<div>${first.map(chip)}</div><details${rest && new Raw(' open')}><summary>${more.length ? `${more.length} more, or say it your way` : 'Say it your way'}</summary>${more.length > 0 && h`<div>${more.map(chip)}</div>`}${box}</details></fieldset>`;
}
export const banner = (t, bad) => t && h`<p class="banner${bad && ' bad'}" role="${bad ? 'alert' : 'status'}">${t}</p>`;

export const invitePage = (p, o) => page({ title: p.title, theme: p.theme, art: plan(p), hero: hero(p), og: o.og,
  body: h`${banner(o.error, true)}${about(p)}${p.cancelled ? '' : p.over ? h`<p class="count">This one's in the past.</p>` : replyForm(p, o)}
  ${!p.cancelled && !p.over && h`<section class="engine"><h2>Host things yourself?</h2><p>This invite runs on Invitation Engine, a small free site ${p.site || p.host} runs personally. No app, no ads, nobody's data being sold. You can have one too, and yours can talk to this one.</p><p><a class="btn" href="/about">How it works, and how to get one</a></p><details><summary>I already have one</summary><p>Type its address and you'll go there to reply. The invite then sits alongside your own events, and ${p.host} never needs your email.</p><form data-engine="${p.url}"><label>Your engine's address<input name="engine" required placeholder="invite.example.com" autocapitalize="off" autocorrect="off" spellcheck="false"></label><button>Reply from there</button></form></details></section>`}` });

export const replyPage = (p, g, o, base = o.base || `/r/${o.token}`) => page({ title: p.title, theme: p.theme, art: plan(p, { on: o.fresh ? 'fresh' : g.status !== 'no' }), hero: hero(p), body: h`${banner(o.msg)}${banner(o.error, true)}
  ${p.chosen && !p.cancelled && h`<p class="mine">You're down as <b>${said[g.status] || 'not decided'}</b>.${g.status !== 'no' && h` <a href="${base}/invite.ics">Add to calendar</a>`}${hostBuys(p.details) && p.details.price && g.ticket && ` ${p.host} has you marked as paid up.`}</p>`}
  ${about(p)}${!p.cancelled && !p.over && replyForm(p, { ...o, reply: g, email: false, action: base })}
  ${p.next && h`<p class="banner">There's another one coming. <a href="${p.next}">See the date</a></p>`}
  ${o.me ? h`<p class="hint">To delete this reply, use the private link in your email. That way nobody else can do it from your phone.</p>` : o.phone ? h`<p class="hint">To delete this reply, <a href="/mine">go back to all your invites</a> and get a fresh link.</p>` : h`<p class="hint">This page is your private link. ${o.mail ? "It's in your email too." : 'Bookmark it if you might change your mind.'}</p>`}
  <div class="row"><a class="tap" href="/e/${o.slug}?new=1">Reply for someone else</a>${o.mail && h`<a class="tap" href="/mine">See all your invites</a>`}${!o.phone && h`<form method="post" action="${base}/delete" data-confirm="Delete your reply and your email address from this event?"><button class="link">Delete my reply and email</button></form>`}</div>` });

/* ---------- host ---------- */
export const login = (err) => page({ title: 'Sign in', art: lamp(), hero: h`<h1>Invitation Engine</h1>`, body: h`${banner(err, true)}<form method="post"><label>Host password<input type="password" name="password" required autocomplete="current-password" autofocus></label><button class="go">Sign in</button></form>` });

const line = (href, t, o, title, sub, tag) => h`<li><a class="card t-${theme(t)}" href="${href}">${leaf(o)}<span><b>${title}</b><small>${sub}</small></span>${tag && h`<em>${tag}</em>`}</a></li>`;
export function dashboard(evs, invs, s, o) {
  const sum = (e) => e.cancelled ? 'Canceled' : e.final ? `${e.going} going${e.maybes ? `, ${n(e.maybes, 'maybe')}` : ''}` : `${n(e.options.length, 'date')}, ${n(e.guests.length, 'reply', 'replies')}`;
  const li = (e) => line(`/host/e/${e.slug}`, e.theme, e.final || e.options[0], e.title, sum(e), (!e.final && !e.cancelled && 'Picking a date') || (e.repeat && 'Repeats'));
  const theirs = evs.filter((e) => e.owner_name && !e.over), now = evs.filter((e) => !e.over && !e.owner_name), past = evs.filter((e) => e.over);
  const inv = (i) => { const p = i.data, f = p.options.find((x) => x.id === p.chosen); return line(`/host/invites/${i.id}`, p.theme, f || p.options[0], p.title, i.gone ? 'No longer available' : p.cancelled ? 'Cancelled' : f ? `From ${p.host}. ${said[i.reply.status] || 'Reply needed'}` : `From ${p.host}. Waiting on a date`); };
  return page({ title: 'Your events', host: true, hero: h`<h1>Your events</h1><a class="new" href="/host/new">New invite</a>`, body: h`${banner(o.msg)}
  ${!s.from && h`<p class="banner">Email isn't set up yet, so guests won't get confirmations or updates. <a href="/host/settings">Set it up</a></p>`}
  ${now.length ? h`<ul class="cards">${now.map(li)}</ul>` : h`<p class="lead">Nothing on the calendar. Enjoy it. When you're ready, give an invite one date, or a few and let people pick.</p>`}
  ${theirs.length > 0 && h`<h2>Friends are hosting</h2><ul class="cards">${theirs.map((e) => line(`/host/e/${e.slug}`, e.theme, e.final || e.options[0], e.title, `${e.owner_name}. ${sum(e)}`))}</ul>`}
  <h2>Invited to</h2>${invs.length > 0 && h`<ul class="cards">${invs.map(inv)}</ul>`}
  <p>Got an invite from someone else's Invitation Engine? Paste the link to reply from here. <a href="/about#talk">How that works</a></p><form action="/host/invites/add" class="inline"><label><span class="sr">Invite link</span><input name="url" type="url" required placeholder="https://"></label><button>Open invite</button></form>
  ${past.length > 0 && h`<details><summary>Past events (${past.length})</summary><ul class="cards">${past.map(li)}</ul></details>`}` });
}
const HALVES = [...Array(48)].map((_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const times = (v = '') => { const opt = (t) => h`<option value="${t}"${t === v && new Raw(' selected')}>${clock(t)}</option>`, group = (l, a, b) => h`<optgroup label="${l}">${HALVES.filter((t) => t >= a && t < b).map(opt)}</optgroup>`;
  return h`<select name="time"><option value="">Not sure</option>${v && !HALVES.includes(v) && opt(v)}${group('Evening', '17:00', '24:00')}${group('Afternoon', '12:00', '17:00')}${group('Morning', '06:00', '12:00')}${group('Small hours', '00:00', '06:00')}</select>`; };
const dateRow = (o = {}) => h`<li class="daterow"><input type="hidden" name="oid" value="${o.id}"><label>Date<input type="date" name="date" data-min required value="${o.date}"></label><label>Start${times(o.time)}</label><button type="button" class="x" data-remove aria-label="Remove this date">×</button></li>`;
const check = (name, on, t) => h`<label class="check"><input type="checkbox" name="${name}" value="1"${on && new Raw(' checked')}><span>${t}</span></label>`;
const boxes = (e, there, out = e.details?.out) => DETAILS.filter((d) => !!d[3] === there && (fits(d[0], out) || e.details?.[d[0]])).map(([k, , eg]) => [k, label(k, DETAILS.find((d) => d[0] === k)[1], e.details), eg]).map(([k, l, eg]) => picksFor(k, out) ? picks(k, l, e.details?.[k], [...new Set([...lined(e.more?.[k]), ...lined(TEMPLATES[e.t]?.d[k]), ...picksFor(k, out)])], k === 'drinks' ? { eg, show: 8, hint: "Worth saying either way. People like to know before they arrive." } : { eg }) : h`<label>${l}<textarea name="d_${k}" rows="2" maxlength="500" placeholder="${eg}">${e.details?.[k]}</textarea></label>`);
const lined = (x) => x || [];
const num = (name, v, opts) => h`<select name="${name}">${!opts.some(([k]) => +k === +v) && h`<option value="${v}" selected>${v}</option>`}${opts.map(([k, t]) => h`<option value="${k}"${+k === +v && new Raw(' selected')}>${t}</option>`)}</select>`;
const HOURS = [[1, 'An hour'], [1.5, 'An hour and a half'], [2, 'Two hours'], [2.5, 'Two and a half hours'], [3, 'Three hours'], [4, 'Four hours'], [5, 'Five hours'], [8, 'Most of a day']];
const CROWD = [[0, "Doesn't matter"], ...[2, 3, 4, 5, 6, 8, 10, 12].map((i) => [i, `${i} people`])];
const side = (at) => at === '/mine/host' ? 'friend' : true;
const kinds = (at, out) => h`<ul class="kinds">${Object.entries(TEMPLATES).filter(([, t]) => !!t.out === out).map(([k, t]) => h`<li><a class="t-${t.theme}" href="${at}/new?t=${k}">${vignette(t.scene, k)}<b>${t.name}</b><span>${t.line}</span></a></li>`)}</ul>`;
export const chooser = (at) => page({ title: 'New invite', host: side(at), hero: h`<h1>Staying in or going out?</h1><p class="vibe">Pick one and most of it is written for you. Change anything.</p>`, body: h`<p class="row left"><a class="btn" href="#in">Staying in</a><a class="btn" href="#out">Going out</a></p><h2 id="in">Staying in</h2>${kinds(at, false)}<p><a class="btn" href="${at}/new?t=blank">Start from an empty room</a></p><h2 id="out">Going out</h2><p>Somebody else's chairs. Tickets, if there are any, are covered.</p>${kinds(at, true)}<p><a class="btn" href="${at}/new?t=out">Start from an empty street</a></p>` });
export function editor(e, { at = '/host', action, error, editing, back, last }) {
  const fixed = editing && e.chosen, d = e.details || {}, out = !!d.out;
  return page({ title: editing ? `Edit ${e.title}` : 'New invite', host: side(at), theme: e.theme, art: plan({ details: e.details || {}, replies: 0 }, { on: true }), hero: h`<h1>${editing ? 'Edit invite' : e.t && TEMPLATES[e.t] ? TEMPLATES[e.t].name : 'New invite'}</h1>${!editing && h`<p class="where"><a class="tap" href="${at}/new">Pick something else</a></p>`}`, body: h`${banner(error, true)}
  ${last && h`<p class="banner">Same place as ${last.title}? <a href="${at}/new?t=${e.t || 'blank'}&place=${last.slug}">Fill in the address, directions, animals and stairs</a></p>`}<form method="post" action="${action}"><input type="hidden" name="t" value="${e.t}">${out && h`<input type="hidden" name="out" value="1">`}
  <label>What is it?<input name="title" required maxlength="100" value="${e.title}" placeholder="${out ? 'The band, the film, the place' : 'Playtest night'}"></label>
  ${picks('vibe', 'The vibe', e.vibe, VIBES, { sep: ', ', max: 120, hint: 'Two or three is plenty.', show: 12 })}
  <label>What you'd tell a friend <small>optional</small><textarea name="description" rows="4" maxlength="3000">${e.description}</textarea></label>
  <h2>When</h2>${!fixed && h`<p class="hint">One date makes a regular invite. Add more and guests mark which ones work. Leave the start as "Not sure" if it's loose.</p>`}
  <ul class="daterows" id="rows">${(e.options?.length ? e.options : [{}]).map(dateRow)}</ul><template id="row">${dateRow()}</template>
  ${!fixed && h`<div class="row left adds"><button type="button" data-add="1">Add next day</button><button type="button" data-add="7">Add next week</button></div>`}
  <label>How long${num('hours', e.hours ?? 3, HOURS)}</label>
  <label>Repeats<select name="repeat">${REPEATS.map(([k, t]) => h`<option value="${k}"${(e.repeat || '') === k && new Raw(' selected')}>${t}</option>`)}</select></label><p class="hint">When one ends, the next is made for you with the same details. The link you shared always opens the next one.</p>
  <h2>Where</h2><label>Place <small>optional</small><input name="location" maxlength="300" value="${e.location}"></label>${check('hide_location', e.hide_location, "Hide until they've replied")}
  ${out ? money(d) : h`<details class="cash"${(d.price || d.tickets || d.link || d.tix) && new Raw(' open')}><summary>Does it cost anything?</summary>${money(d)}</details>`}
  <h2>Good to know</h2><p class="hint">Tap everything that's true. Whatever you skip won't show, and what you pick gets drawn on the ${out ? 'map' : 'floor plan'}.</p>${boxes(e, false)}
  <h2>${out ? 'Ground rules' : 'House rules'}</h2><p class="hint">Permission slips. Check the ones that are true.</p>${RULES.filter(([k, , w]) => !w || (w === 'out') === out || rulesOf(d).some((r) => r[0] === k)).map(([k, t]) => check('rule_' + k, rulesOf(e.details).some((r) => r[0] === k), t))}
  <h2>Getting there</h2><p class="hint">All optional too. This section hides with the place if you checked that box.</p>
  <label>Street address <small>makes one-tap transit directions</small><input name="d_map" maxlength="200" autocomplete="off" value="${e.details?.map}"></label>${boxes(e, true)}
  <h2>Who</h2><label>Fewest people to make it worthwhile${num('min_people', e.min_people || 0, CROWD)}</label>
  <label>Room for how many guests?${num('spots', d.spots || 0, [[0, 'No limit'], ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 30].map((i) => [i, n(i, 'guest')])])}</label><p class="hint">Not counting you. Handy when you have a set number of tickets or chairs. Once it's full, people can still say maybe.</p>
  ${check('plus_ones', e.plus_ones, 'Guests can bring people')}${check('show_names', e.show_names, "Guests who've replied can see who else has")}<p class="hint">People are told before they answer, and anyone can stay off the list.</p>
  <h2>${out ? 'The map' : 'Which room?'}</h2><label>In the middle of it<select name="scene">${SCENES.filter((x) => sceneFits(x, out)).map(([k, t]) => h`<option value="${k}"${(e.details?.scene || 'cards') === k && new Raw(' selected')}>${t}</option>`)}</select></label><fieldset class="swatches"><legend class="sr">Room</legend>${THEMES.map((t) => h`<label><input type="radio" name="theme" value="${t}"${theme(e.theme) === t && new Raw(' checked')}><span class="t-${t}"></span><small>${ROOMS[t]}</small></label>`)}</fieldset>
  ${editing && check('notify', false, 'Email guests about this change')}
  <button class="go">${editing ? 'Save' : 'Create invite'}</button>${back && h`<p><a class="tap" href="${back}">Back without saving</a></p>`}</form>` });
}
// Tickets and cost, for the editor.
const money = (d) => h`<h2>Tickets and cost</h2><p class="hint">This site doesn't sell tickets or take money. It tells people the plan, so nobody has to ask.</p>
  <label>Tickets<select name="tickets">${TICKETS.map(([k, t]) => h`<option value="${k}"${(d.tickets || '') === k && new Raw(' selected')}>${t}</option>`)}</select></label>
  <label>Cost per person <small>optional</small><input name="price" maxlength="60" value="${d.price}" placeholder="About $30, with fees"></label>
  <label>Ticket or info page <small>optional</small><input name="link" maxlength="1000" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" value="${d.link}" placeholder="https://"></label>
  <label>Tickets by <small>optional</small><input type="date" name="buyby" data-min value="${d.buyby}"></label><p class="hint">When people should have theirs, or say yes if you're buying. Two days before, anyone who still needs to gets one email.</p>
  ${picks('tix', 'Good to know about tickets', d.tix, TIX, {})}
  <label>How to pay you back <small>only if you're buying</small><input name="pay" maxlength="200" value="${d.pay}" placeholder="Venmo, or cash on the day"></label><p class="hint">Only people who've replied can see this.</p>`;
export function manage(ev, s, origin, o) {
  const at = o.at || '/host';
  const pub = { ...ev, replies: ev.guests.length };
  const url = `${origin}/e/${ev.slug}`, polling = !ev.final;
  const best = [...ev.options].sort((a, b) => b.yes - a.yes || b.maybe - a.maybe || (a.date + a.time < b.date + b.time ? -1 : 1));
  const text = polling ? `${ev.title}: which of these dates work for you? ${url}` : `${ev.title}, ${when(ev.final)}. Can you make it? ${url}`;
  const td = ev.details, self = selfServe(td), track = !polling && (self || (hostBuys(td) && td.price)), coming = ev.guests.filter((g) => g.status === 'yes'), got = coming.filter((g) => g.ticket).length;
  const mark = { yes: 'Yes', maybe: 'If need be', no: 'No' };
  return page({ title: ev.title, host: side(at), theme: ev.theme, art: plan(pub, { on: true }), hero: h`<h1>${ev.title}</h1>${ev.cancelled ? h`<p class="stamp">Canceled</p>` : h`<p class="when">${polling ? 'Picking a date' : when(ev.final)}</p>${ev.repeat && h`<p class="where">${polling ? 'Repeats from the date you pick' : repeatText(ev.repeat, ev.final.date)}</p>`}`}${ev.vibe && h`<p class="where">${ev.vibe}</p>`}${ev.location && h`<p class="where">${ev.location}</p>`}`,
    body: h`${banner(o.msg)}${ev.owner_name && at === '/host' && h`<p class="banner">${ev.owner_name} is hosting this one. You can change or cancel it, and emails go out in ${ev.owner_name}'s name.</p>`}${o.failed.length > 0 && h`<p class="banner bad">${n(o.failed.length, 'email')} waiting to retry or failed: ${o.failed.map((x) => `${x.email} (${x.error})`).join(', ')}</p>`}
  ${!ev.cancelled && !ev.over && h`<section><h2>Share it</h2>${ev.repeat && h`<p>This link keeps working. After each date it opens the next one.</p>`}<p class="share" id="text">${text}</p><div class="row left"><button data-copy="#text">Copy message</button><a class="btn" href="${url}?new=1">See it as a guest</a></div></section>`}
  ${(know(ev.details) || tickets({ ...ev, host: ev.owner_name || s.host })) && h`<details><summary>Good to know</summary>${tickets({ ...ev, host: ev.owner_name || s.host })}${know(ev.details)}</details>`}
  ${polling ? h`<section><h2>Dates</h2><ol class="tallies">${best.map((x) => h`<li>${leaf(x)}<div><p><b>${x.yes} can</b>${x.maybe > 0 && `, ${x.maybe} if need be`}${ev.min_people > 1 && x.yes >= ev.min_people && h` <em class="ok">Enough people</em>`}</p>
    ${gone(x, ev) ? h`<p class="hint">This one's gone by.</p>` : !ev.cancelled && h`<form method="post" action="${at}/e/${ev.slug}/lock" class="inline" data-confirm="Go with ${when(x)}?${s.from ? ' Everyone who replied gets an email.' : ''}"><input type="hidden" name="option" value="${x.id}"><label><span class="sr">Start time</span>${times(x.time)}</label><button>Go with this one</button></form>`}</div></li>`)}</ol></section>`
      : h`<p class="count">${ev.going} going${ev.maybes > 0 && `, ${n(ev.maybes, 'maybe')}`}${ev.min_people > 1 && `. You wanted at least ${ev.min_people}`}${ev.spots > 0 && (ev.going > ev.spots ? `. That's ${ev.going - ev.spots} more than you have room for` : `. ${n(ev.left, 'spot')} left`)}.</p>${track && coming.length > 0 && h`<p class="count">${self ? `${got} of ${coming.length} who said yes ${got === 1 ? 'has' : 'have'} a ticket.` : `${got} of ${coming.length} who said yes ${got === 1 ? 'has' : 'have'} paid you back.`}</p>`}`}
  <section id="replies"><h2>Replies</h2>${ev.guests.length ? h`<ul class="guests">${ev.guests.map((g) => h`<li><p><b>${g.name}</b>${g.plus_ones > 0 && ` +${g.plus_ones}`} ${!polling && h`<span class="s-${g.status}">${said[g.status]}</span>`}${track && (g.status === 'yes' || g.ticket) && h`<br><span class="${g.ticket ? 's-yes' : 's-no'}">${self ? (g.ticket ? 'Has a ticket' : 'No ticket yet') : g.ticket ? 'Paid you back' : 'Not paid yet'}</span>`}${ev.show_names && !g.listed && h`<br><small>Not on the guest list, so keep it to yourself</small>`}</p><small>${g.engine ? 'Replied from their own engine' : g.email || 'Email deleted'}</small>
    ${polling && h`<p class="dots">${ev.options.map((x) => { const a = g.votes[x.id] || 'no'; return h`<span class="${a}">${bits(x.date).mon} ${bits(x.date).day}: ${mark[a]}</span>`; })}</p>`}${g.note && h`<p class="pre note">${g.note}</p>`}
    <div class="row left">${!ev.cancelled && !ev.over && h`<a class="tap" href="/r/${g.token}">Change<span class="sr"> ${g.name}'s reply</span></a>`}${track && (g.status === 'yes' || g.ticket) && h`<form method="post" action="${at}/e/${ev.slug}/ticket"><input type="hidden" name="guest" value="${g.id}">${!g.ticket && h`<input type="hidden" name="on" value="1">`}<button class="link">${self ? (g.ticket ? 'Uncheck ticket' : 'Check off ticket') : g.ticket ? 'Uncheck paid' : 'Check off paid'}<span class="sr"> for ${g.name}</span></button></form>`}<form method="post" action="${at}/e/${ev.slug}/remove" data-confirm="Remove ${g.name}?"><input type="hidden" name="guest" value="${g.id}"><button class="link">Remove<span class="sr"> ${g.name}</span></button></form></div></li>`)}</ul>` : h`<p>No replies yet.</p>`}</section>
  <section><h2>Manage</h2>${ev.next_slug && h`<p>The next one is ready. <a href="${at}/e/${ev.next_slug}">Open it</a></p>`}<div class="row left">${!ev.cancelled && h`<a class="btn" href="${at}/e/${ev.slug}/edit">Edit</a>`}<a class="btn" href="${at}/new?from=${ev.slug}">Copy to a new invite</a></div>
  ${!ev.cancelled && !ev.over && h`${s.from && ev.guests.some((g) => g.email) && h`<details><summary>Email everyone</summary><form method="post" action="${at}/e/${ev.slug}/message"><label>Message<textarea name="text" rows="4" required maxlength="3000"></textarea></label>${!polling && check('skip_no', true, "Leave out people who can't make it")}<button>Send to guests</button></form></details>`}
  <details><summary>Cancel this event</summary><form method="post" action="${at}/e/${ev.slug}/cancel">${ev.repeat && h`<p>This skips one date. The next still happens unless you edit the event and turn off repeating first.</p>`}<label>Anything to say? <small>optional</small><textarea name="text" rows="2" maxlength="1000"></textarea></label><button>Cancel event${s.from && ' and email guests'}</button></form></details>`}
  <details><summary>Delete this event</summary><form method="post" action="${at}/e/${ev.slug}/delete" data-confirm="Delete this event and every reply? This can't be undone."><p>Removes the event and all replies for good. Guests aren't told, so cancel first if anyone's expecting it.</p><button>Delete for good</button></form></details></section>` });
}
export const settingsPage = (s, o) => page({ title: 'Settings', host: true, hero: h`<h1>Settings</h1>`, body: h`${banner(o.msg)}${banner(o.error, true)}<form method="post">
  <label>Your name, as guests see it<input name="host" required maxlength="60" value="${s.host === 'Your host' ? '' : s.host}"></label>
  <label>Time zone<input name="tz" required list="zones" value="${s.tz}"></label><datalist id="zones">${Intl.supportedValuesOf('timeZone').map((z) => h`<option value="${z}">`)}</datalist>
  <label>Your email <small>for replies and new RSVP alerts</small><input name="email" type="email" maxlength="200" value="${s.email}"></label>${check('alerts', s.alerts === '1', 'Email me when someone replies')}
  <label>Send invites from<input name="from" type="email" maxlength="200" value="${s.from}" placeholder="invites@yourdomain.com"></label>
  <p class="hint">Must be on a domain you've turned on under Email Sending in Cloudflare. Leave blank to run without email.</p>
  <label>Delete guest emails this many days after an event<input name="keep_days" type="number" min="1" max="365" required value="${s.keep_days}"></label><button class="go">Save</button></form>
  ${s.from && s.email && h`<form method="post" action="/host/settings/test"><button>Send me a test email</button></form>`}
  <h2 id="hosts">Friends who can host</h2><p>Hand someone a set of keys and they can make their own events here, from their own page. They only see their own. Invites go out from your address in their name, so pick people you trust.</p>
  ${o.hosts?.length > 0 && h`<ul class="guests">${o.hosts.map((x) => h`<li><p><b>${x.name}</b></p><small>${x.email}. ${x.n ? n(x.n, 'event') : 'No events yet'}</small><details><summary>Take back the keys</summary><form method="post" action="/host/settings/hosts"><input type="hidden" name="do" value="remove"><input type="hidden" name="email" value="${x.email}">${check('cancel', false, "Cancel what they have coming up, and tell their guests")}<p class="hint">Leave that empty and their upcoming events still happen. They just can't change them or make more. You still can.</p><button>Remove ${x.name}</button></form></details></li>`)}</ul>`}
  ${s.from ? h`<form method="post" action="/host/settings/hosts"><label>Their name<input name="name" required maxlength="60" autocomplete="off"></label><label>Their email<input name="email" type="email" required maxlength="200" autocomplete="off"></label><button>Give them keys</button><p class="hint last">They'll get an email with a link. No password, and nothing to install.</p></form>` : h`<p class="hint">Friends sign in by email, so this needs email turned on first.</p>`}` });
export const needFresh = () => page({ title: 'Get a fresh link', art: lamp(), hero: h`<h1>Hosting needs a fresh link</h1>`, body: h`<p class="lead">So nobody can cancel your party from a phone you left on a couch. We'll email you one, and it works for a day.</p><form method="post" action="/mine/fresh"><button class="go">Email me a fresh link</button></form><p><a class="tap" href="/mine">Back to your invites</a></p>` });
const status = (e) => e.cancelled ? 'Canceled' : e.final ? `${e.over ? '' : `${when(e.final)}. `}${e.going} going` : `Picking a date. ${n(e.guests.length, 'reply', 'replies')}`;
const ownCard = (e) => line(`/mine/host/e/${e.slug}`, e.theme, e.final || e.options[0], e.title, status(e), e.repeat && !e.over && 'Repeats');
export function friendHome(evs, me, s, o) {
  const now = evs.filter((e) => !e.over && !e.cancelled), past = evs.filter((e) => e.over || e.cancelled);
  return page({ title: 'Your events', host: 'friend', hero: h`<h1>Your events</h1><a class="new" href="/mine/host/new">New invite</a>`, body: h`${banner(o.msg)}
  ${now.length ? h`<ul class="cards">${now.map(ownCard)}</ul>` : h`<p class="lead">Nothing on the calendar. Enjoy it. When you're ready, pick a kind of night.</p>`}
  ${past.length > 0 && h`<details><summary>Over or canceled (${past.length})</summary><ul class="cards">${past.map(ownCard)}</ul></details>`}
  <h2>You, as a host</h2><form method="post" action="/mine/host"><label>Your name, as guests see it<input name="name" required maxlength="60" value="${me.name}"></label>${check('alerts', me.alerts, 'Email me when someone replies')}<button>Save</button></form>
  <p class="hint last">${s.host} runs this site, and can see your events and who replied. If you'd rather keep that to yourself, <a href="/about#own">get your own</a>. The two can still talk. You can have ${o.most} events coming up at once.</p>` });
}
export const remotePage = (p, o) => page({ title: p.title, host: true, theme: p.theme, art: plan(p, { on: !!o.reply }), hero: hero(p), body: h`${banner(o.msg)}${banner(o.error, true)}
  ${p.next && h`<p class="banner">The next one has a date. <a href="/host/invites/add?url=${encodeURIComponent(p.next)}">Open it</a></p>`}${o.gone && h`<p class="banner bad">This invite isn't reachable any more. Here's how it last looked.</p>`}${about(p)}
  ${!p.cancelled && !p.over && !o.gone && replyForm(p, { ...o, email: false })}<p class="hint">From <a href="${p.url}" rel="noreferrer">${new URL(p.url).host}</a>. ${o.reply ? 'Your engine checks it for changes every hour.' : `${p.host} will see your name, answer and note, but no email address.`}</p>
  ${o.reply && h`<form method="post" action="${o.action}/delete" data-confirm="Withdraw your reply and remove this invite?"><button class="link">Withdraw and remove</button></form>`}` });

export const minePage = ({ sent, error, email }) => page({ title: 'Your invites', art: lamp(), hero: h`<h1>${sent ? 'Check your email' : 'All your invites, one link'}</h1>`, body: sent
  ? h`<p class="lead">If we know that address, a link is on its way. It opens everything you've replied to here.</p><p>Nothing after a few minutes? Look in spam, or try the address you used when you replied.</p><p><a class="btn" href="/mine">Try another address</a></p>`
  : h`${banner(error, true)}<p class="lead">No account and no password. Type the email you replied with and we'll send you a private link.</p><form method="post" action="/mine"><label>Email<input name="email" type="email" required maxlength="200" autocomplete="email" value="${email}"></label><button class="go">Send my link</button></form>` });
export function mineList(list, follows, o) {
  const item = ({ ev, g }) => { const to = o.full ? `/r/${g.token}` : `/mine/e/${g.id}`, f = ev.final, can = ev.options.filter((x) => (g.votes[x.id] || 'no') !== 'no').length;
    const sub = ev.cancelled ? 'Cancelled' : f ? `${said[g.status]}${ev.over ? '' : `. ${when(f)}`}` : `Waiting on a date. You can make ${can} of ${ev.options.length}`;
    return h`<li><a class="card t-${theme(ev.theme)}" href="${to}">${leaf(f || ev.options[0])}<span><b>${ev.title}</b><small>${sub}</small></span></a>${f && !ev.over && !ev.cancelled && g.status !== 'no' && h`<a class="under" href="${to}/invite.ics">Add to calendar</a>`}</li>`; };
  const now = list.filter((x) => !x.ev.over && !x.ev.cancelled).sort((a, b) => a.ev.last - b.ev.last), past = list.filter((x) => x.ev.over || x.ev.cancelled).sort((a, b) => b.ev.last - a.ev.last);
  return page({ title: 'Your invites', hero: h`<h1>Your invites</h1><p class="vibe">${o.hosting && !now.length ? 'You have keys here. Host something.' : now.length ? 'Tap one to change your mind. That\'s allowed.' : 'Nothing coming up. Enjoy the evening in.'}</p>`, body: h`
  ${now.length > 0 && h`<ul class="cards">${now.map(item)}</ul>`}
  ${o.hosting && h`<h2>You're hosting</h2>${o.hosting.evs.some((e) => !e.over && !e.cancelled) ? h`<ul class="cards">${o.hosting.evs.filter((e) => !e.over && !e.cancelled).map(ownCard)}</ul>` : h`<p>Nothing yet. No rush.</p>`}<p class="row left"><a class="btn solid" href="/mine/host/new">New invite</a><a class="btn" href="/mine/host">All your events</a></p>`}
  ${follows.length > 0 && h`<h2>You hear about each new one</h2><ul class="cards">${follows.map((f) => h`<li class="follow"><b>${f.title}</b>${o.full && h`<a href="/stop/${f.token}">Stop</a>`}</li>`)}</ul>`}
  ${past.length > 0 && h`<details><summary>Over or canceled (${past.length})</summary><ul class="cards">${past.map(item)}</ul></details>`}
  <h2>Remembering you</h2><p>This phone or computer will know you for 90 days, so you can come back to <a href="/mine">this page</a> without a link. From here you can look things up and change an answer. If it isn't yours, tell it to forget.</p>
  <div class="row left"><form method="post" action="/mine/forget"><button>Forget me here</button></form>${o.full && h`<form method="post" action="/mine/${o.token}/phones" data-confirm="Make every phone and computer forget you?"><button>Forget me everywhere</button></form>`}</div>
  ${o.full ? h`<h2>Clear out</h2><p>Deletes every reply here, and your email address.</p><form method="post" action="/mine/${o.token}/delete" data-confirm="Delete every reply here, and your email address?"><button>Delete all of it</button></form>`
    : h`<h2>Deleting things, or stopping emails</h2><p>Those need a fresh link, so nobody else can do it from your phone. It'll go to your email and work for a day.</p><form method="post" action="/mine/fresh"><button>Email me a fresh link</button></form>`}
  <p class="hint last">Past events drop off once ${o.host}'s site deletes your address. Invites from anyone else's site aren't here.${!o.full && h` Not you? <a href="/mine?new=1">Use another address</a>.`}</p>` });
}
export const stopPage = (action) => page({ title: 'Stop these emails', art: lamp(), hero: h`<h1>Stop hearing about these?</h1>`, body: h`<p class="lead">You'll be taken off the list and your address deleted from it.</p><form method="post" action="${action}"><button class="go">Yes, stop</button></form>` });
const sample = { details: {}, going: 5, replies: 5, chosen: 1 };
export const home = () => page({ title: 'Invitation Engine', art: plan(sample, { on: true, bare: true }), hero: h`<h1>Parties for introverts</h1><p class="vibe">Everything you'd wonder about, answered before you leave the house.</p>`,
  body: h`<p class="lead">If someone sent you an invite, use the link they gave you. This page is only the front step.</p><p><a class="btn" href="/about">What this is, and how to get your own</a></p>` });
const DEPLOY = `https://deploy.workers.cloudflare.com/?url=${REPO}`;
export const aboutPage = (origin) => page({ title: 'How Invitation Engine works', art: plan(sample, { on: true, bare: true }), hero: h`<h1>How this works</h1><p class="vibe">For people who read the manual first.</p>`,
  og: { title: 'Invitation Engine', text: 'Parties for introverts. How it works, and how to run your own.' },
  body: h`<p class="lead">Invitation Engine is a small website one person runs to invite people to things. There's no company in the middle. The site you're on belongs to whoever sent you here.</p>
  <h2>If you've been invited</h2><p>Open the link, pick your dates, leave a name and an email address. That's all of it. You get a private link to change your mind, and changing your mind is expected.</p>
  <p>You'll hear about that event only: a confirmation, news from the host, one reminder, and one more if there's a ticket you still need. Your address is deleted a while after it's over, and you can delete it sooner yourself.</p>
  <p>Been invited to a few things? <a href="/mine">Get one link to all of them</a>. No account, no password.</p>
  <h2>Why there's a floor plan</h2><p>Most of the dread is in the not knowing. Where do I stand, is there food, when can I go? So the host answers those, and the plan draws what they said. The numbers match the list. Seats fill as people reply. It's not to scale.</p>
  <h2>When there's a ticket involved</h2><p>For a show, a game or a museum, the invite says who's buying, what it costs and by when. The site never sells tickets or handles money. If you need to buy one, the button takes you to whoever does, and it says where it's going before you tap.</p>
  <h2 id="talk">When two of them talk</h2>
  <svg class="pair" viewBox="0 0 340 120" role="img" aria-label="Your engine asks a friend's engine for news. The friend's engine only answers."><g class="ln"><path d="M20 104V56L58 26L96 56V104ZM46 104V78H70V104"/><path d="M244 104V56L282 26L320 56V104ZM270 104V78H294V104"/><path d="M112 58H226M216 50L227 58L216 66"/><path class="dash" d="M228 88H114M124 80L113 88L124 96"/></g><circle class="bulb" cx="58" cy="54" r="6"/><circle class="bulb" cx="282" cy="54" r="6"/><text x="169" y="48">anything new?</text><text x="169" y="110">Thursday, 7 pm</text></svg>
  <p>Say you and a friend each run one. Paste your friend's invite link into yours and reply from there. The invite sits next to your own events, and you'll see if it lands on a day you already have plans.</p>
  <p>Your site then checks your friend's about once an hour, and emails you if the date, the place or the plan changes. Your friend sees your name, your answer and your note. They never get your email address.</p>
  <p>Sites only answer when asked. Nobody can push an invite at you, so there's nothing to spam.</p>
  <h2 id="own">Get your own. It's shockingly easy</h2><p class="lead">A few minutes, no code, and nothing to install. If you can order a pizza online, you have the skills.</p>
  <dl class="cost"><div><dt>Your own site</dt><dd>Free</dd></div><div><dt>Add email and your own address</dt><dd>$5 a month, plus about $10 a year for a domain</dd></div></dl>
  <h3>Let your AI walk you through it</h3><p>Paste this into Claude, ChatGPT or whichever one you talk to. It'll read our setup guide and take you through one step at a time.</p>
  <p class="share" id="ask">Help me set up my own Invitation Engine. I'm not technical. First read the guide at ${origin}/setup.txt, then take me through it one step at a time, and wait for me to say each step worked before the next.</p>
  <p class="row left"><button data-copy="#ask" class="solid">Copy this</button><a class="btn" href="/setup.txt">Read the guide</a></p>
  <h3>Or do it yourself</h3><p>You'll need a free account at Cloudflare, which runs the site, and one at GitHub, which keeps your copy.</p>
  <ol class="steps"><li><b>Press the button.</b> Cloudflare copies the project and makes the database.<br><a class="btn solid" href="${DEPLOY}" rel="noreferrer">Deploy to Cloudflare</a></li>
  <li><b>Make up a host password.</b> It'll ask for <code>HOST_PASSWORD</code>. Use at least 10 characters. If it doesn't ask, open your new Worker, then Settings, and add it at the top under Variables and Secrets with the type set to Secret. There's a second box with the same name under Build. That's the wrong one.</li>
  <li><b>Sign in.</b> Open the address you're given with <code>/host</code> on the end. Add your name and time zone.</li>
  <li><b>Invite someone.</b> Share the link however you already talk to them.</li></ol>
  <h2>Want it to send email? Also easy</h2><p>For less than $6 a month all in, your site sends the confirmations, the "it's on" and the reminders for you, from an address of your own.</p>
  <ol class="steps"><li><b>Get a domain.</b> As little as $10 a year, or use one you have.</li><li><b>Turn on Cloudflare's paid Workers plan.</b> $5 a month, with thousands of emails included. You'd have to be a very popular introvert to run out.</li><li><b>Switch on Email Sending</b> for your domain, and put the address in your site's Settings.</li><li><b>Press "Send me a test email".</b> When it lands, you're done.</li></ol>
  <p>Not ready? Skip it. Everything else works without it: guests bookmark their link, and you tell people the date yourself.</p>
  <h2>Friends can host on yours</h2><p>Not everyone wants a website, even an easy one. In Settings you can hand a friend a set of keys, and they can make their own events from their own page. They only see their own. You can see everything, because you run the place, and it says so.</p>
  <h2>What it keeps</h2><p>Names, answers and notes, in a database only the host can open. No tracking, no ads, no outside scripts. Cookies are only there so your phone remembers your own replies, and you can tell it to forget. If a host lets guests see each other's names, you're told before you answer and can stay off the list. Cloudflare runs the machines and carries the mail.</p>
  <p>The code is open and free to change. <a href="${REPO}" rel="noreferrer">Read it on GitHub</a></p>` });
