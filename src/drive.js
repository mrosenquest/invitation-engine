// Road trips: who's up for driving, and for how long at a stretch. It adds up hours and never tells anyone to drive.
import { h, Raw } from './util.js';

export const MPH = 55, MOST_HOURS = 4; // A road-trip average, with towns and gas in it.
const half = (x) => Math.round(x * 2) / 2, hrs = (x) => x === 1 ? '1 hour' : `${x} hours`, far = (x) => Math.round(x * MPH / 5) * 5;
// The cars on a plan: a settled ride with a set number of seats. A train or a flight isn't one, however many seats it has.
// `room` is for riders, so the driver makes one more. `wheel` is how many hours the people in it would drive, one turn each.
export const carsIn = (items = []) => items.filter((i) => i.kind === 'ride' && i.state === 'set' && i.room > 0 && !/\b(trains?|bus|buses|coach|flights?|planes?|ferry|ferries|amtrak|subway|shuttle)\b/i.test(i.title)).map((i) => ({ title: i.title, seats: i.room + 1, taken: 1 + i.room - (i.left ?? i.room) + (i.over || 0), wheel: i.wheel || 0, mine: !!(i.own || i.in) }));
// Maybes show, but aren't counted on.
export const drivers = (p) => { const list = p.items.filter((i) => i.kind === 'drive' && i.state !== 'off'), sure = list.filter((i) => !i.maybe); return { list, hours: sure.reduce((n, i) => n + i.room, 0), sure: sure.length, maybe: list.length > sure.length }; };
export function covered({ hours, sure, maybe }, miles) {
  const need = miles / MPH, tail = maybe ? " Maybes aren't counted." : '';
  if (!sure) return (miles ? `The longest day is about ${miles} miles, so roughly ${hrs(half(need) || 0.5)} at the wheel. Nobody has said they'd drive yet.` : "Nobody has said they'd drive yet.") + tail;
  if (!miles) return `One turn each adds up to ${hrs(hours)}, or about ${far(hours)} miles.${tail}`;
  return `The longest day is about ${miles} miles, so roughly ${hrs(half(need) || 0.5)} at the wheel. ${hours >= need ? 'One turn each covers it.' : `One turn each gets you about ${far(hours)} miles. The rest needs another driver, another day, or somebody going again after a real rest.`}${tail}`;
}
const perCar = (c, miles) => `${c.title}: ${!c.wheel ? "nobody in it has said how long they'd drive yet." : !miles ? `${hrs(c.wheel)} between them, or about ${far(c.wheel)} miles.` : c.wheel * MPH >= miles ? 'one turn each covers it.' : `one turn each gets about ${far(c.wheel)} of the ${miles} miles.`}`;
export function driveView(p, { at, said, edit }) {
  const d = drivers(p), cars = carsIn(p.items), many = cars.length > 1, miles = +p.miles || 0, mine = d.list.find((i) => i.own), ride = many && cars.find((c) => c.mine), pool = many ? (ride ? ride.wheel : 0) : d.hours, others = Math.max(0, mine && !mine.maybe && (!many || ride) ? pool - mine.room : pool), need = miles / MPH;
  const tell = many ? `${miles ? `The longest day is about ${miles} miles, so roughly ${hrs(half(need) || 0.5)} at the wheel. ` : ''}Each car needs its own drivers.${d.maybe ? " Maybes aren't counted." : ''}` : covered(d, miles);
  return h`<details class="fold part"${(said || (p.act && !mine)) && new Raw(' open')}><summary><h3>Who can drive</h3><small>${d.list.length ? d.list.map((i) => `${i.own ? 'You' : i.by || 'A guest'}, ${hrs(i.room)}${i.maybe ? ' (maybe)' : ''}`).join('. ') : 'Nobody yet'}</small></summary><div id="f-drive">${said && h`<p class="banner" role="status">${said}</p>`}
  <p>${tell}</p>${many && h`<ul class="plan-days">${cars.map((c) => h`<li>${perCar(c, miles)}</li>`)}</ul>${d.list.length > 0 && h`<h4>Up for driving</h4>`}`}${d.list.length > 0 && h`<ul class="plan-days">${d.list.map((i) => h`<li><b>${i.own ? 'You' : i.by || 'A guest'}</b>, up to ${hrs(i.room)} at a stretch${i.maybe && ' (maybe)'}.${i.note && ` ${i.note}`}</li>`)}</ul>`}
  ${p.act && h`<form method="post" action="${at}" data-drive="${others}" data-miles="${+p.miles || 0}" data-mph="${MPH}" data-who="${!many ? 'with one turn each' : ride ? 'in your car, with one turn each' : 'on your own, until you pick a car'}"><input type="hidden" name="do" value="drive"><fieldset class="pick far"><legend>Would you drive, and for how long at a stretch?</legend>${[0, 1, 2, 3, 4].map((x) => h`<label><input type="radio" name="hours" value="${x}" required${mine?.room === x && new Raw(' checked')}><span>${x ? h`${hrs(x)}<small>about ${far(x)} miles</small>` : "I'd rather not"}</span></label>`)}</fieldset>
  <p class="hint" data-sum role="status" hidden></p><label>Anything to add? <small>optional</small><input name="note" maxlength="200" value="${mine?.note}" placeholder="Not after dark, and not in the snow"></label><button${!mine && h` class="solid"`}>Save</button></form>
  <p class="hint">"I'd rather not" doesn't show to anyone. ${!many && 'These numbers are for one car. Add another under "Rides and trains" and each gets its own. '}Whoever drives, stop every two hours or so, and swap if you're tired. Rental cars usually need every driver on the contract. In someone's own car, ask whether their insurance covers you.</p>`}${edit && !p.miles && h`<p><a class="btn" href="${edit}">Add the distance</a></p>`}</div></details>`;
}
