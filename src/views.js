import { h, bits, clock, when, Raw, DETAILS, mapLinks } from './util.js';
export const THEMES = ['tomato', 'marigold', 'fern', 'lake', 'plum', 'ink'];
const theme = (t) => THEMES.includes(t) ? t : 'ink';
const n = (x, s, p = s + 's') => `${x} ${x === 1 ? s : p}`;

export const page = ({ title, theme: t = 'ink', hero, body, host, og }) => '<!doctype html>' + h`<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="robots" content="noindex">${og && h`<meta property="og:title" content="${og.title}"><meta property="og:description" content="${og.text}">`}
<link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script></head>
<body class="t-${theme(t)}">${host && h`<nav><a href="/host">Your events</a><a href="/host/settings">Settings</a><form method="post" action="/host/logout"><button class="link">Sign out</button></form></nav>`}
<header><div class="wrap">${hero}</div></header><main class="wrap">${body}</main></body></html>`;
export const simple = (title, text, host) => page({ title, host, hero: h`<h1>${title}</h1>`, body: h`<p class="lead">${text}</p>` });

export const leaf = (o) => { const b = bits(o.date); return h`<span class="leaf" aria-hidden="true"><i>${b.dow}</i><b>${b.day}</b><i>${b.mon}</i></span>`; };
const said = { yes: 'Going', maybe: 'Maybe', no: "Can't make it" };

export function hero(p) {
  const f = p.options.find((o) => o.id === p.chosen);
  return h`<p class="from">${p.host} is inviting you</p><h1>${p.title}</h1>${p.vibe && h`<p class="vibe">${p.vibe}</p>`}
  ${p.cancelled ? h`<p class="stamp">Cancelled</p>` : f ? h`<p class="when">${when(f)}</p>` : h`<p class="when">${n(p.options.length, 'possible date')}. Help pick one.</p>`}
  ${p.location ? h`<p class="where">${p.location}</p>` : p.locationHidden && h`<p class="where">Address shown once you reply</p>`}`;
}
const list = (d, there) => { const r = DETAILS.filter(([k, , , p]) => d[k] && !!p === there); return r.length > 0 && h`<dl class="know">${r.map(([k, l]) => h`<div><dt>${l}</dt><dd class="pre">${d[k]}</dd></div>`)}</dl>`; };
const know = (d = {}) => {
  const go = list(d, true);
  return Object.keys(d).length > 0 && h`${list(d, false)}${(go || d.map) && h`<h2>Getting there</h2>${d.map && h`<p class="lead">${d.map}</p><p class="row left">${mapLinks(d.map).map(([n, u]) => h`<a class="btn" href="${u}" target="_blank" rel="noopener noreferrer">Transit in ${n}</a>`)}</p>`}${go}`}`;
};
export function about(p) {
  const f = p.options.find((o) => o.id === p.chosen);
  const count = f ? [p.going && `${p.going} going`, p.maybes && `${n(p.maybes, 'maybe')}`].filter(Boolean).join(', ') : p.replies ? `${n(p.replies, 'reply', 'replies')} so far` : '';
  return h`${p.description && h`<p class="lead pre">${p.description}</p>`}
  ${know(p.details)}
  ${(count || p.minPeople > 1) && h`<p class="count">${count}${count && p.minPeople > 1 ? '. ' : ''}${p.minPeople > 1 && `Needs at least ${p.minPeople} people.`}</p>`}
  ${p.names.length > 0 && h`<ul class="names">${p.names.map((x) => h`<li>${x.name}${x.plus > 0 && ` +${x.plus}`}${x.status === 'maybe' && h` <small>maybe</small>`}</li>`)}</ul>`}`;
}
const pick = (name, label, val, opts) => h`<fieldset class="pick"><legend class="sr">${label}</legend>${opts.map(([v, t]) => h`<label><input type="radio" name="${name}" value="${v}"${val === v && new Raw(' checked')}><span class="${v}">${t}</span></label>`)}</fieldset>`;

export function replyForm(p, { action, reply, values = {}, email = true, mail = true, clashes = {}, keep = 30, button }) {
  const f = p.options.find((o) => o.id === p.chosen), r = reply || values;
  return h`<form method="post" action="${action}" class="reply">
  ${f ? h`<h2>Can you make it?</h2>${pick('status', 'Can you make it?', r.status, [['yes', "I'm in"], ['maybe', 'Maybe'], ['no', "Can't"]])}${clashes[f.id] && h`<p class="clash">Same day as ${clashes[f.id]}</p>`}`
    : h`<h2>Which dates work?</h2><p class="hint">Anything you skip counts as a no.</p><ol class="dates">${p.options.map((o) => h`<li>${leaf(o)}<div><p><b>${o.time ? clock(o.time) : 'Time to be decided'}</b> <span class="tally">${o.yes ? `${o.yes} can` : ''}${o.yes && o.maybe ? ', ' : ''}${o.maybe ? `${o.maybe} if need be` : ''}</span></p>
    ${pick('v_' + o.id, when(o), r.votes?.[o.id], [['yes', 'Yes'], ['maybe', 'If need be'], ['no', 'No']])}${clashes[o.id] && h`<p class="clash">Same day as ${clashes[o.id]}</p>`}</div></li>`)}</ol>`}
  <label>Your name<input name="name" required maxlength="60" autocomplete="name" value="${r.name}"></label>
  ${email && h`<label>Email<input name="email" type="email" required maxlength="200" autocomplete="email" value="${r.email}"></label>
  <p class="hint">${mail ? `For this event only: a confirmation, news from ${p.host}, and one reminder. Deleted ${keep} days after it's over.` : `Only ${p.host} sees it. Deleted ${keep} days after it's over.`}</p>`}
  ${p.plusOnes && h`<label>Bringing anyone?<select name="plus">${[0, 1, 2, 3, 4, 5].map((i) => h`<option value="${i}"${(r.plusOnes || 0) === i && new Raw(' selected')}>${i ? `Plus ${i}` : 'Just me'}</option>`)}</select></label>`}
  <label>Note to ${p.host} <small>optional</small><textarea name="note" maxlength="500" rows="2">${r.note}</textarea></label>
  <p class="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></p>
  <button class="go">${button || (reply ? 'Save changes' : 'Send reply')}</button></form>`;
}
export const banner = (t, bad) => t && h`<p class="banner${bad && ' bad'}" role="status">${t}</p>`;

export const invitePage = (p, o) => page({ title: p.title, theme: p.theme, hero: hero(p), og: o.og,
  body: h`${banner(o.error, true)}${about(p)}${p.cancelled ? '' : p.over ? h`<p class="count">This one's in the past.</p>` : replyForm(p, o)}
  ${!p.cancelled && !p.over && h`<details class="engine"><summary>Have your own Invitation Engine?</summary><form data-engine="${p.url}"><label>Your engine's address<input name="engine" required placeholder="invite.example.com" autocapitalize="off" autocorrect="off" spellcheck="false"></label><button>Reply from there</button><p class="hint">You'll keep this invite alongside your own events, without sharing an email address.</p></form></details>`}` });

export const replyPage = (p, g, o) => page({ title: p.title, theme: p.theme, hero: hero(p), body: h`${banner(o.msg)}${banner(o.error, true)}
  ${p.chosen && !p.cancelled && h`<p class="mine">You're down as <b>${said[g.status] || 'not decided'}</b>.${g.status !== 'no' && h` <a href="/r/${o.token}/invite.ics">Add to calendar</a>`}</p>`}
  ${about(p)}${!p.cancelled && !p.over && replyForm(p, { ...o, reply: g, email: false, action: `/r/${o.token}` })}
  <p class="hint">This page is your private link. ${o.mail ? "It's in your email too." : 'Bookmark it if you might change your mind.'}</p>
  <div class="row"><a href="/e/${o.slug}?new=1">Reply for someone else</a><form method="post" action="/r/${o.token}/delete" data-confirm="Delete your reply and your email address from this event?"><button class="link">Delete my reply and email</button></form></div>` });

/* ---------- host ---------- */
export const login = (err) => page({ title: 'Sign in', hero: h`<h1>Invitation Engine</h1>`, body: h`${banner(err, true)}<form method="post"><label>Host password<input type="password" name="password" required autocomplete="current-password" autofocus></label><button class="go">Sign in</button></form>` });

const line = (href, t, o, title, sub, tag) => h`<li><a class="card t-${theme(t)}" href="${href}">${leaf(o)}<span><b>${title}</b><small>${sub}</small></span>${tag && h`<em>${tag}</em>`}</a></li>`;
export function dashboard(evs, invs, s, o) {
  const sum = (e) => e.cancelled ? 'Cancelled' : e.final ? `${e.going} going${e.maybes ? `, ${n(e.maybes, 'maybe')}` : ''}` : `${n(e.options.length, 'date')}, ${n(e.guests.length, 'reply', 'replies')}`;
  const li = (e) => line(`/host/e/${e.slug}`, e.theme, e.final || e.options[0], e.title, sum(e), !e.final && !e.cancelled && 'Picking a date');
  const now = evs.filter((e) => !e.over), past = evs.filter((e) => e.over);
  const inv = (i) => { const p = i.data, f = p.options.find((x) => x.id === p.chosen); return line(`/host/invites/${i.id}`, p.theme, f || p.options[0], p.title, i.gone ? 'No longer available' : p.cancelled ? 'Cancelled' : f ? `From ${p.host}. ${said[i.reply.status] || 'Reply needed'}` : `From ${p.host}. Waiting on a date`); };
  return page({ title: 'Your events', host: true, hero: h`<h1>Your events</h1><a class="new" href="/host/new">New invite</a>`, body: h`${banner(o.msg)}
  ${!s.from && h`<p class="banner">Email isn't set up yet, so guests won't get confirmations or updates. <a href="/host/settings">Set it up</a></p>`}
  ${now.length ? h`<ul class="cards">${now.map(li)}</ul>` : h`<p class="lead">Nothing coming up. Give an invite one date, or several and let people pick.</p>`}
  <h2>Invited to</h2>${invs.length > 0 && h`<ul class="cards">${invs.map(inv)}</ul>`}
  <form action="/host/invites/add" class="inline"><label>Paste a link from someone else's Invitation Engine<input name="url" type="url" required placeholder="https://"></label><button>Open invite</button></form>
  ${past.length > 0 && h`<details><summary>Past events (${past.length})</summary><ul class="cards">${past.map(li)}</ul></details>`}` });
}
const dateRow = (o = {}) => h`<li class="daterow"><input type="hidden" name="oid" value="${o.id}"><label>Date<input type="date" name="date" required value="${o.date}"></label><label>Time <small>optional</small><input type="time" name="time" value="${o.time}"></label><button type="button" class="x" data-remove aria-label="Remove this date">×</button></li>`;
const check = (name, on, t) => h`<label class="check"><input type="checkbox" name="${name}" value="1"${on && new Raw(' checked')}><span>${t}</span></label>`;
const boxes = (e, there) => DETAILS.filter((d) => !!d[3] === there).map(([k, l, eg]) => h`<label>${l}<textarea name="d_${k}" rows="2" maxlength="500" placeholder="${eg}">${e.details?.[k]}</textarea></label>`);
export function editor(e, { action, error, editing, back, last }) {
  const fixed = editing && e.chosen;
  return page({ title: editing ? `Edit ${e.title}` : 'New invite', host: true, theme: e.theme, hero: h`<h1>${editing ? 'Edit invite' : 'New invite'}</h1>`, body: h`${banner(error, true)}<form method="post" action="${action}">
  <label>What is it?<input name="title" required maxlength="100" value="${e.title}" placeholder="Playtest night"></label>
  <label>The vibe <small>optional, one line</small><input name="vibe" maxlength="120" value="${e.vibe}" placeholder="Low-key, loud laughing, home by 10"></label>
  <label>Details <small>optional</small><textarea name="description" rows="4" maxlength="3000">${e.description}</textarea></label>
  <h2>When</h2>${!fixed && h`<p class="hint">One date makes a regular invite. Add more and guests mark which ones work. Leave the time blank if it's loose.</p>`}
  <ul class="daterows" id="rows">${(e.options?.length ? e.options : [{}]).map(dateRow)}</ul><template id="row">${dateRow()}</template>
  ${!fixed && h`<div class="row left adds"><button type="button" data-add="1">Add next day</button><button type="button" data-add="7">Add next week</button></div>`}
  <label>How long, in hours<input name="hours" type="number" min="0.5" max="72" step="0.5" required value="${e.hours ?? 3}"></label>
  <h2>Where</h2>${last && h`<p><a href="/host/new?place=${last.slug}">Start with the place and details from ${last.title}</a></p>`}<label>Place <small>optional</small><input name="location" maxlength="300" value="${e.location}"></label>${check('hide_location', e.hide_location, "Hide until they've replied")}
  <h2>Good to know</h2><p class="hint">All optional. Blank ones don't show.</p>${boxes(e, false)}
  <h2>Getting there</h2><p class="hint">All optional too. This section hides with the place if you ticked that box.</p>
  <label>Street address <small>makes one-tap transit directions</small><input name="d_map" maxlength="200" autocomplete="off" value="${e.details?.map}"></label>${boxes(e, true)}
  <h2>Who</h2><label>Fewest people to make it worthwhile <small>optional</small><input name="min_people" type="number" min="0" max="500" value="${e.min_people || ''}"></label>
  ${check('plus_ones', e.plus_ones, 'Guests can bring people')}${check('show_names', e.show_names, "Guests who've replied can see who else has")}
  <h2>Color</h2><fieldset class="swatches"><legend class="sr">Color</legend>${THEMES.map((t) => h`<label><input type="radio" name="theme" value="${t}"${theme(e.theme || 'tomato') === t && new Raw(' checked')}><span class="t-${t}"><i class="sr">${t}</i></span></label>`)}</fieldset>
  ${editing && check('notify', false, 'Email guests about this change')}
  <button class="go">${editing ? 'Save' : 'Create invite'}</button>${back && h`<p><a href="${back}">Back without saving</a></p>`}</form>` });
}
export function manage(ev, s, origin, o) {
  const url = `${origin}/e/${ev.slug}`, polling = !ev.final;
  const best = [...ev.options].sort((a, b) => b.yes - a.yes || b.maybe - a.maybe || (a.date + a.time < b.date + b.time ? -1 : 1));
  const text = polling ? `${ev.title}: which of these dates work for you? ${url}` : `${ev.title}, ${when(ev.final)}. Can you make it? ${url}`;
  const mark = { yes: 'Yes', maybe: 'If need be', no: 'No' };
  return page({ title: ev.title, host: true, theme: ev.theme, hero: h`<h1>${ev.title}</h1>${ev.cancelled ? h`<p class="stamp">Cancelled</p>` : h`<p class="when">${polling ? 'Picking a date' : when(ev.final)}</p>`}${ev.vibe && h`<p class="where">${ev.vibe}</p>`}${ev.location && h`<p class="where">${ev.location}</p>`}`,
    body: h`${banner(o.msg)}${o.failed.length > 0 && h`<p class="banner bad">${n(o.failed.length, 'email')} waiting to retry or failed: ${o.failed.map((x) => `${x.email} (${x.error})`).join(', ')}</p>`}
  ${!ev.cancelled && !ev.over && h`<section><h2>Share it</h2><p class="share" id="text">${text}</p><div class="row left"><button data-copy="#text">Copy message</button><a class="btn" href="${url}?new=1">See it as a guest</a></div></section>`}
  ${know(ev.details) && h`<details><summary>Good to know</summary>${know(ev.details)}</details>`}
  ${polling ? h`<section><h2>Dates</h2><ol class="tallies">${best.map((x) => h`<li>${leaf(x)}<div><p><b>${x.yes} can</b>${x.maybe > 0 && `, ${x.maybe} if need be`}${ev.min_people > 1 && x.yes >= ev.min_people && h` <em class="ok">Enough people</em>`}</p>
    ${!ev.cancelled && h`<form method="post" action="/host/e/${ev.slug}/lock" class="inline" data-confirm="Go with ${when(x)}?${s.from ? ' Everyone who replied gets an email.' : ''}"><input type="hidden" name="option" value="${x.id}"><label><span class="sr">Start time</span><input type="time" name="time" value="${x.time}"></label><button>Go with this one</button></form>`}</div></li>`)}</ol></section>`
      : h`<p class="count">${ev.going} going${ev.maybes > 0 && `, ${n(ev.maybes, 'maybe')}`}${ev.min_people > 1 && `. You wanted at least ${ev.min_people}.`}</p>`}
  <section><h2>Replies</h2>${ev.guests.length ? h`<ul class="guests">${ev.guests.map((g) => h`<li><p><b>${g.name}</b>${g.plus_ones > 0 && ` +${g.plus_ones}`} ${!polling && h`<span class="s-${g.status}">${said[g.status]}</span>`}</p><small>${g.engine ? 'Replied from their own engine' : g.email || 'Email deleted'}</small>
    ${polling && h`<p class="dots">${ev.options.map((x) => { const a = g.votes[x.id] || 'no'; return h`<span class="${a}">${bits(x.date).mon} ${bits(x.date).day}: ${mark[a]}</span>`; })}</p>`}${g.note && h`<p class="pre note">${g.note}</p>`}
    <div class="row left">${!ev.cancelled && !ev.over && h`<a href="/r/${g.token}">Change for them</a>`}<form method="post" action="/host/e/${ev.slug}/remove" data-confirm="Remove ${g.name}?"><input type="hidden" name="guest" value="${g.id}"><button class="link">Remove</button></form></div></li>`)}</ul>` : h`<p>No replies yet.</p>`}</section>
  <section><h2>Manage</h2><div class="row left">${!ev.cancelled && h`<a class="btn" href="/host/e/${ev.slug}/edit">Edit</a>`}<a class="btn" href="/host/new?from=${ev.slug}">Copy to a new invite</a></div>
  ${!ev.cancelled && !ev.over && h`${s.from && ev.guests.some((g) => g.email) && h`<details><summary>Email everyone</summary><form method="post" action="/host/e/${ev.slug}/message"><label>Message<textarea name="text" rows="4" required maxlength="3000"></textarea></label>${!polling && check('skip_no', true, "Leave out people who can't make it")}<button>Send to guests</button></form></details>`}
  <details><summary>Cancel this event</summary><form method="post" action="/host/e/${ev.slug}/cancel"><label>Anything to say? <small>optional</small><textarea name="text" rows="2" maxlength="1000"></textarea></label><button>Cancel event${s.from && ' and email guests'}</button></form></details>`}
  <details><summary>Delete this event</summary><form method="post" action="/host/e/${ev.slug}/delete" data-confirm="Delete this event and every reply? This can't be undone."><p>Removes the event and all replies for good. Guests aren't told, so cancel first if anyone's expecting it.</p><button>Delete for good</button></form></details></section>` });
}
export const settingsPage = (s, o) => page({ title: 'Settings', host: true, hero: h`<h1>Settings</h1>`, body: h`${banner(o.msg)}${banner(o.error, true)}<form method="post">
  <label>Your name, as guests see it<input name="host" required maxlength="60" value="${s.host === 'Your host' ? '' : s.host}"></label>
  <label>Time zone<input name="tz" required list="zones" value="${s.tz}"></label><datalist id="zones">${Intl.supportedValuesOf('timeZone').map((z) => h`<option value="${z}">`)}</datalist>
  <label>Your email <small>for replies and new RSVP alerts</small><input name="email" type="email" maxlength="200" value="${s.email}"></label>${check('alerts', s.alerts === '1', 'Email me when someone replies')}
  <label>Send invites from<input name="from" type="email" maxlength="200" value="${s.from}" placeholder="invites@yourdomain.com"></label>
  <p class="hint">Must be on a domain you've turned on under Email Sending in Cloudflare. Leave blank to run without email.</p>
  <label>Delete guest emails this many days after an event<input name="keep_days" type="number" min="1" max="365" required value="${s.keep_days}"></label><button class="go">Save</button></form>
  ${s.from && s.email && h`<form method="post" action="/host/settings/test"><button>Send me a test email</button></form>`}` });
export const remotePage = (p, o) => page({ title: p.title, host: true, theme: p.theme, hero: hero(p), body: h`${banner(o.msg)}${banner(o.error, true)}
  ${o.gone && h`<p class="banner bad">This invite isn't reachable any more. Here's how it last looked.</p>`}${about(p)}
  ${!p.cancelled && !p.over && !o.gone && replyForm(p, { ...o, email: false })}<p class="hint">From <a href="${p.url}" rel="noreferrer">${new URL(p.url).host}</a>. ${o.reply ? 'Your engine checks it for changes every hour.' : `${p.host} will see your name, answer and note, but no email address.`}</p>
  ${o.reply && h`<form method="post" action="${o.action}/delete" data-confirm="Withdraw your reply and remove this invite?"><button class="link">Withdraw and remove</button></form>`}` });
