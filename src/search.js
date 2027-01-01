// Turns what's been decided into searches on other people's sites. Only ever a link: nothing is sent until someone taps it,
// and then it's a place, dates and a head count, never a name. No affiliate codes, ever.
// Each address here was tried by hand. Sites that dropped the details on the way in were left out.
import { h, when } from './util.js';
const q = encodeURIComponent, add = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const nightsOf = (o) => o.last ? Math.round((Date.parse(o.last) - Date.parse(o.date)) / 864e5) : 0;
// The dates to search with: the ones that are set, or the ones most people can do.
export function searchDates(ev) {
  const today = new Date().toISOString().slice(0, 10), o = ev.final || [...ev.options].filter((x) => x.date >= today).sort((a, b) => b.yes - a.yes || (a.date < b.date ? -1 : 1))[0];
  return o && o.date >= today ? { from: o.date, to: o.last || o.date, nights: nightsOf(o), loose: !ev.final } : null;
}
export function searches(kind, { where, from, to, people, trip, camp }) {
  const nights = from < to, n = Math.min(16, Math.max(1, people)), city = where.replace(/\s*,\s*/g, ',').replace(/\s+/g, '-');
  if (kind === 'ride') return [trip !== 'day' && ['Flights', 'Google Flights', `https://www.google.com/travel/flights?q=${q(`Flights to ${where} on ${from}${nights ? ` through ${to}` : ''}`)}`], ['Rental cars', 'KAYAK', `https://www.kayak.com/cars/${q(city).replace(/%2C/g, ',')}/${from}/${to}`], ['Trains and buses', 'Google', `https://www.google.com/search?q=${q(`trains and buses to ${where} ${when({ date: from })}`)}`]].filter(Boolean);
  if (kind === 'stay' && nights) return [['Hotels', 'Google', `https://www.google.com/travel/search?q=${q(`hotels in ${where} ${from} to ${to}`)}`], ['Homes and cabins', 'Airbnb', `https://www.airbnb.com/s/${q(where.replace(/\s*,\s*/g, '--').replace(/\s+/g, '-'))}/homes?checkin=${from}&checkout=${to}&adults=${n}`], camp && ['Campsites', 'Google', `https://www.google.com/search?q=${q(`campsites near ${where} ${from} to ${to}`)}`]].filter(Boolean);
  if (kind === 'do') return [['Tours and day trips', 'Viator', `https://www.viator.com/searchResults/all?text=${q(where)}`], ['Events that week', 'Google', `https://www.google.com/search?q=${q(`events in ${where} ${from}${nights ? ` to ${to}` : ''}`)}`]];
  return [];
}
// Said plainly, because it costs people money. Rules differ by airline and change often, so this says what to check, not who does what.
const ADVICE = {
  ride: ["Compare here, then book on the airline's or rental company's own site.", 'Before you book a flight', [
    "Book with the airline itself. If a flight changes or gets canceled, the airline can fix it with you. If another site sold you the ticket, you may have to go back through them.",
    "In the US, when you book at least seven days ahead, the airline has to let you cancel within 24 hours for a full refund or hold the fare for a day. Tickets bought from other sites aren't covered by that rule.",
    "Be careful with basic economy. Depending on the airline, you may not be able to change it, choose a seat, sit with the rest of us or bring a full-size carry-on. Read that airline's rules, then compare the price with a bag and a seat added.",
    "Renting a car? Check the charge for extra drivers, young drivers and dropping it off somewhere else."]],
  stay: ["Compare here, then check the hotel's own site before you book.", 'Before you book a place', [
    "Booking with the hotel usually makes changes simpler, and member rates and perks often only count that way.",
    "Look at the last day you can cancel for free, and put it in the note so everyone knows.",
    "Compare the total, with cleaning fees, resort fees, parking and tax in it."]],
  do: ["Look here for ideas, then check the place's own site before you book.", 'Before you book something', ["The museum, tour or park itself often has the same ticket without an added fee.", "Check whether it's refundable if the weather or the plan changes."]],
};
export function searchView(kind, s, perks = []) {
  const A = ADVICE[kind]; if (!s || !A) return '';
  const links = s.where && s.from ? searches(kind, s) : [];
  const fact = (people) => `${s.where}, ${when({ date: s.from, last: s.to > s.from ? s.to : '' })}${people ? `, ${s.people} ${s.people === 1 ? 'person' : 'people'}` : ''}`;
  return h`<div class="find">${links.length > 0 ? h`<p class="hint">${s.loose ? "The dates aren't set, so this uses the best ones so far. Don't buy anything you can't get refunded yet. " : ''}Already filled in where the site allows: ${fact(kind === 'stay')}. They won't know who's going.</p><p class="row left">${links.map(([t, by, u]) => h`<a class="btn" href="${u}" rel="noreferrer nofollow">${t} <small>on ${by}</small></a>`)}</p>` : s.edit && !s.where ? h`<p class="hint"><a href="${s.edit}">Say where you're headed</a>, and searches for this fill themselves in.</p>` : ''}
  <p><b>${A[0]}</b></p>${perks.length > 0 && kind !== 'do' && h`<p>Look at the perks first: ${perks.join(', ')}.</p>`}<details class="advice"><summary>${A[1]}</summary><ul class="rules plainlist">${A[2].map((t) => h`<li>${t}</li>`)}</ul></details></div>`;
}
export const spotFor = (ev, i) => { const d = searchDates(ev); if (!d || !i?.day || i.kind !== 'stay') return d; const from = add(d.from, i.day - 1); return { ...d, from, to: i.nights ? add(from, i.nights) : d.to > from ? d.to : add(from, 1) }; };
