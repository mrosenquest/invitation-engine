// Roles on a camping trip: what each one covers, how many people it wants, and how long it takes in a day.
// People can take one for the whole trip or for some of the days. It never says who's doing more.
import { h, Raw } from './util.js';

// What a new trip starts with: title, what it covers, how many people, minutes, and whether it's only the first and last day.
export const ROLES = [
  ['Breakfast crew', 'Coffee, and something hot.', 2, 45],
  ['Dinner crew', 'Plan it, cook it.', 2, 90],
  ['Dishes', 'Wash up, and put the food away for the night.', 2, 30],
  ['Fire keeper', 'Check the local fire rules, light it, and put it all the way out.', 1, 60],
  ['Water and coolers', 'Refills and ice.', 1, 20],
  ['Setup and pack-up', 'Tents, tarps, and a last look around. Everyone who can.', 0, 120, 1],
];
export const MINS = [10, 15, 20, 30, 45, 60, 90, 120, 180, 240];
export const STYLES = [['roles', 'Roles to sign up for', 'Cooking, dishes, the fire. Each says how long it takes in a day.'], ['loose', 'Keep it loose', 'One short list, and people pitch in.']];
export const lasts = (m) => m < 60 ? `${m} minutes` : m === 60 ? 'an hour' : `${Math.floor(m / 60)}${m % 60 ? '½' : ''} hours`.replace('1½ hours', 'an hour and a half');
export const takes = (i) => !i.mins ? '' : `About ${lasts(i.mins)} ${i.ends ? 'on the first and last day' : 'a day'}`;
const half = (m) => m < 60 ? Math.max(5, Math.round(m / 5) * 5) : Math.round(m / 30) * 30;
// What a day comes to if it's shared out. An average, so it says nothing about anybody.
export const shared = (items, people) => { const all = items.filter((i) => i.kind === 'role' && i.state === 'set' && i.mins && !i.ends).reduce((n, i) => n + i.mins * (i.room || 1), 0); return all && people > 1 ? `Shared out, it comes to about ${lasts(half(all / people))} each a day.` : ''; };
// Which days still need somebody. Each person covers the days they picked, or all of them.
export const short = (room, n, people) => { const need = room || 1; return [...Array(n)].map((_, d) => d + 1).filter((d) => people.filter((p) => !p.days.length || p.days.includes(d)).length < need); };
export const readDays = (list, n) => { const d = [...new Set(list.map(Number))].filter((x) => Number.isInteger(x) && x >= 1 && x <= n).sort((a, b) => a - b); return d.length === n ? [] : d; };

const post = (at, act, i, button, cls) => h`<form method="post" action="${at}"><input type="hidden" name="do" value="${act}"><input type="hidden" name="item" value="${i.id}"><button${cls && h` class="${cls}"`}>${button}<span class="sr">: ${i.title}</span></button></form>`;
const who = (i) => (i.people || []).map((x) => `${x.me ? 'you' : x.name || 'a guest'}${x.on ? ` (${x.on})` : ''}${x.maybe ? ' (maybe)' : ''}`).join(', ');
export const roleGist = (i) => i.title;
export const roleFields = (i = {}) => h`<label>What's the role?<input name="title" required maxlength="100" value="${i.title}" placeholder="Keeper of the coffee"></label><label>What does it cover? <small>optional</small><textarea name="note" rows="2" maxlength="500">${i.note}</textarea></label>
  <div class="two"><label>About how long?<select name="mins"><option value="0">Not sure</option>${[...new Set([...MINS, ...(i.mins ? [i.mins] : [])])].sort((a, b) => a - b).map((m) => h`<option value="${m}"${(i.mins ?? 30) === m && new Raw(' selected')}>${lasts(m).replace(/^an hour/, '1 hour').replace('1 hour and a half', '1½ hours')}</option>`)}</select></label><label>When?<select name="ends"><option value="0">Every day</option><option value="1"${i.ends && new Raw(' selected')}>First and last day</option></select></label></div>
  <label>How many people?<select name="room"><option value="0">Anyone who'd like to</option>${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => h`<option value="${n}"${(i.room ?? 1) === n && new Raw(' selected')}>${n}</option>`)}</select></label>`;
// Each role is one short row: what, how long, who's on it and what's open. Tapping it shows the rest.
export function roleView(i, p, at, o) {
  const pick = !i.ends && p.days?.length > 1, mine = (i.people || []).find((x) => x.me)?.days || [], here = o.at === i.id, names = who(i);
  return h`<li id="i${i.id}">${here && o.said && h`<p class="banner" role="status">${o.said}</p>`}<details class="role"${here && new Raw(' open')}><summary><h4>${i.title}</h4><small>${takes(i) || 'No time on it yet'}${i.room > 0 && `, ${i.room === 1 ? 'one person' : `${i.room} people`}`}<span class="sr">. </span></small>${names && h`<span><b>On it:</b> ${names}<span class="sr">. </span></span>`}${i.open && h`<span class="open">${i.open}</span>`}</summary>
  ${i.note && h`<p class="pre">${i.note}</p>`}${p.act && h`<div class="row left">${i.in && !mine.length ? '' : post(at, 'in', i, pick ? 'I can do the whole trip' : 'Count me in', i.in ? '' : 'solid')}${i.in && post(at, 'out', i, 'Hand it back', 'link')}</div>
  ${pick && h`<form method="post" action="${at}"><input type="hidden" name="do" value="in"><input type="hidden" name="item" value="${i.id}"><input type="hidden" name="some" value="1"><fieldset class="days"><legend>${i.in ? 'Your days' : 'Or just some days'}</legend>${p.days.map((d, n) => h`<label class="check"><input type="checkbox" name="days" value="${n + 1}"${i.in && (!mine.length || mine.includes(n + 1)) && new Raw(' checked')}><span>${d}</span></label>`)}</fieldset><button>${i.in ? 'Save my days' : 'I can do those days'}</button></form>`}
  ${i.edit && h`<details><summary>Change this role<span class="sr">: ${i.title}</span></summary><form method="post" action="${at}"><input type="hidden" name="do" value="edit"><input type="hidden" name="item" value="${i.id}"><input type="hidden" name="rev" value="${i.rev}">${roleFields(i)}<button>Save</button></form>${post(at, 'off', i, 'Take it off the plan', 'link')}</details>`}`}</details></li>`;
}
// For anyone who'd sooner help than sign up. No job attached.
export function helpers(p, at, said) {
  const on = p.items.filter((i) => i.kind === 'help' && i.state !== 'off'), me = on.some((i) => i.own), names = on.map((i) => `${i.own ? 'you' : i.by || 'a guest'}${i.maybe ? ' (maybe)' : ''}`).join(', ');
  return (on.length > 0 || p.act) && h`<div class="helpers" id="f-help">${said && h`<p class="banner" role="status">${said}</p>`}${names && h`<p><b>Happy to help wherever:</b> ${names}.</p>`}${p.act && h`<form method="post" action="${at}"><input type="hidden" name="do" value="help"><input type="hidden" name="on" value="${me ? '' : '1'}"><button${me && h` class="link"`}>${me ? 'Take me off the helpers' : "I'll pitch in wherever"}</button></form>${!me && h`<p class="hint">No job attached. People will know they can ask you.</p>`}`}</div>`;
}
export const styleBrief = (style) => style === 'roles' ? "There are a few roles going, each with how long it takes in a day. Take one, take a day of one, or say you'll pitch in wherever." : style === 'loose' ? "It's a loose plan: one short list, and people pitch in." : '';
