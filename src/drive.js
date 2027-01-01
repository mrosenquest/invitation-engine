// Road trips: who's up for driving, and for how long at a stretch. It adds up hours and never tells anyone to drive.
import { h, Raw } from './util.js';

export const MPH = 55, MOST_HOURS = 4; // A road-trip average, with towns and gas in it.
const half = (x) => Math.round(x * 2) / 2, hrs = (x) => x === 1 ? '1 hour' : `${x} hours`, far = (x) => Math.round(x * MPH / 5) * 5;
// Maybes show, but aren't counted on.
export const drivers = (p) => { const list = p.items.filter((i) => i.kind === 'drive' && i.state !== 'off'), sure = list.filter((i) => !i.maybe); return { list, hours: sure.reduce((n, i) => n + i.room, 0), sure: sure.length, maybe: list.length > sure.length }; };
export function covered({ hours, sure, maybe }, miles) {
  const need = miles / MPH, tail = maybe ? " Maybes aren't counted." : '';
  if (!sure) return (miles ? `The longest day is about ${miles} miles, so roughly ${hrs(half(need) || 0.5)} at the wheel. Nobody has said they'd drive yet.` : "Nobody has said they'd drive yet.") + tail;
  if (!miles) return `One turn each adds up to ${hrs(hours)}, or about ${far(hours)} miles.${tail}`;
  return `The longest day is about ${miles} miles, so roughly ${hrs(half(need) || 0.5)} at the wheel. ${hours >= need ? 'One turn each covers it.' : `One turn each gets you about ${far(hours)} miles. The rest needs another driver, another day, or somebody going again after a real rest.`}${tail}`;
}
export function driveView(p, { at, said, edit }) {
  const d = drivers(p), mine = d.list.find((i) => i.own), others = mine && !mine.maybe ? d.hours - mine.room : d.hours, tell = covered(d, +p.miles);
  return h`<details class="fold part"${(said || (p.act && !mine)) && new Raw(' open')}><summary><h3>Who can drive</h3><small>${d.list.length ? d.list.map((i) => `${i.own ? 'You' : i.by || 'A guest'}, ${hrs(i.room)}${i.maybe ? ' (maybe)' : ''}`).join('. ') : 'Nobody yet'}</small></summary><div id="f-drive">${said && h`<p class="banner" role="status">${said}</p>`}
  <p>${tell}</p>${d.list.length > 0 && h`<ul class="plan-days">${d.list.map((i) => h`<li><b>${i.own ? 'You' : i.by || 'A guest'}</b>, up to ${hrs(i.room)} at a stretch${i.maybe && ' (maybe)'}.${i.note && ` ${i.note}`}</li>`)}</ul>`}
  ${p.act && h`<form method="post" action="${at}" data-drive="${others}" data-miles="${+p.miles || 0}" data-mph="${MPH}"><input type="hidden" name="do" value="drive"><fieldset class="pick far"><legend>Would you drive, and for how long at a stretch?</legend>${[0, 1, 2, 3, 4].map((x) => h`<label><input type="radio" name="hours" value="${x}" required${mine?.room === x && new Raw(' checked')}><span>${x ? h`${hrs(x)}<small>about ${far(x)} miles</small>` : "I'd rather not"}</span></label>`)}</fieldset>
  <p class="hint" data-sum role="status" hidden></p><label>Anything to add? <small>optional</small><input name="note" maxlength="200" value="${mine?.note}" placeholder="Not after dark, and not in the snow"></label><button${!mine && h` class="solid"`}>Save</button></form>
  <p class="hint">"I'd rather not" is a fine answer, and it doesn't show. These numbers are for one car, and a second one needs its own drivers. Whoever drives, stop every two hours or so, and swap if you're tired. Rental cars usually need every driver on the contract. In someone's own car, ask whether their insurance covers you.</p>`}${edit && !p.miles && h`<p><a class="btn" href="${edit}">Add the distance</a></p>`}</div></details>`;
}
