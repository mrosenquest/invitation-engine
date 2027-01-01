// The cost engine. It sits beside the invite: it reads the plan, adds what the host knows, and works out what a person should expect to spend.
// It estimates. It never holds money, splits a bill or keeps track of who owes whom. All amounts are in cents.
import { h, Raw } from './util.js';
import { all, run } from './db.js';
import { insuranceView, billsView, INSURE } from './extras.js';
import { span } from './trips.js';

export const PER = { person: 'per person', pnight: 'per person, per night', pday: 'per person, per day', group: 'in total, shared', night: 'per night, shared', day: 'per day, shared' };
const SHARED = new Set(['group', 'night', 'day']);
export const ROLE = { all: 'Everyone', pick: 'One of several choices', some: 'Optional', no: "Don't count it" };
export const PAYS = { '': 'Not decided', own: 'Everyone pays their own', back: 'One person pays, the rest pay them back', gift: "It's on me" };
export const STATUS = { guess: 'A guess', quote: "A price I've seen", booked: 'Booked' };
export const CURS = ['USD', 'CAD', 'MXN', 'EUR', 'GBP', 'AUD', 'JPY'];
const NAMES = { ride: 'Getting there and around', stay: 'Sleeping', do: 'Things to do', other: 'Everything else' }, ORDER = ['ride', 'stay', 'do', 'other'];
// Costs people forget. A tap adds the line, and the amount comes after.
export const FORGOT = [['Food and groceries', 'pday'], ['Gas or charging', 'group'], ['Tolls and parking', 'group'], ['Checked bags and seats', 'person'], ['Getting to and from the airport', 'person'], ['Tips', 'person'], ['Travel insurance', 'person']];
const SIGN = { '€': 'EUR', '£': 'GBP', '¥': 'JPY' };

export const budgetOf = (x) => { let b = {}; try { b = JSON.parse(x || '{}') || {}; } catch { /* start over */ } return { heads: +b.heads || 0, cushion: [0, 10, 20, 30].includes(b.cushion) ? b.cushion : 10, cur: CURS.includes(b.cur) ? b.cur : 'USD', cap: +b.cap || 0, show: !!b.show }; };
export const cash = (c, cur) => new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(Math.round(c / 100));
const range = (lo, hi, cur) => cash(lo, cur) === cash(hi, cur) ? cash(lo, cur) : `${cash(lo, cur)} to ${cash(hi, cur)}`;
export const amount = (v) => { const t = String(v ?? '').replace(/[^\d.]/g, ''); return t && /^\d{0,7}(\.\d{0,2})?$/.test(t) && t !== '.' ? Math.round(+t * 100) : null; };
// Reads a price somebody typed on the plan, like "About $60 a night". The box says "per person", so that's how it's taken.
export function readPrice(text, cur) {
  const t = String(text || ''); if (!t) return null;
  if (/^\s*(free|nothing|no cost)\b/i.test(t)) return { low: 0, high: 0, per: 'person' };
  for (const [s, c] of Object.entries(SIGN)) if (t.includes(s) && c !== cur) return null;
  const n = t.match(/(\d[\d,]*(?:\.\d{1,2})?)(?:\s*(?:-|–|to|or)\s*\D{0,2}(\d[\d,]*(?:\.\d{1,2})?))?/); if (!n) return null;
  const a = amount(n[1]), b = n[2] ? amount(n[2]) : a; if (a === null || b === null) return null;
  // "$900 for all of us" is one price to share, whatever the box says.
  if (/\b(total|altogether|shared|split|whole|all of us|for all|for everyone|between us)\b|\bin all\b/i.test(t)) return { low: Math.min(a, b), high: Math.max(a, b), per: /night/i.test(t) && !/nights/i.test(t) ? 'night' : 'group' };
  return { low: Math.min(a, b), high: Math.max(a, b), per: /night/i.test(t) ? 'pnight' : /\bday|daily/i.test(t) ? 'pday' : 'person' };
}
export function linesOf(ev, b) {
  const live = ev.items.filter((i) => i.state !== 'off' && ['ride', 'stay', 'do'].includes(i.kind)), nights = span(ev) - 1, out = [];
  for (const i of live) {
    const own = ev.costs.find((c) => c.item_id === i.id), read = readPrice(i.cost, b.cur), same = live.filter((x) => x.kind === i.kind), set = same.filter((x) => x.state === 'set');
    const auto = i.kind === 'do' ? (i.state === 'set' ? 'all' : 'some') : set.length && i.state !== 'set' ? 'no' : (set.length || same.length) > 1 ? 'pick' : 'all';
    out.push({ id: own?.id, item: i.id, kind: i.kind, label: i.title, low: own ? own.low : read?.low ?? null, high: own ? own.high : read?.high ?? null, per: own?.per || read?.per || 'person', count: own?.count || 1, role: own?.role || auto, set: own?.role || '', status: own?.status || 'guess', pays: own?.pays || '',
      nights: i.nights || Math.max(1, nights - Math.max(0, (i.day || 1) - 1)), read: !own && !!read, idea: i.state === 'idea', moved: own && own.was !== i.cost ? i.cost || 'nothing' : '' });
  }
  for (const c of ev.costs) if (!c.item_id) out.push({ id: c.id, item: 0, kind: 'other', label: c.label, low: c.low, high: c.high, per: c.per, count: c.count, role: c.role || 'all', set: c.role, status: c.status, pays: c.pays, nights: Math.max(1, nights) });
  return out;
}
// What one person pays for one line, when n people go.
const each = (l, v, n, days) => l.per === 'person' ? v : l.per === 'pnight' ? v * l.nights : l.per === 'pday' ? v * days : (v * l.count * (l.per === 'night' ? l.nights : l.per === 'day' ? days : 1)) / n;
export const headsFor = (ev, b) => b.heads || Math.max(2, ev.min_people || 0, ev.going + 1);
export function estimate(ev, b = budgetOf(ev.budget), n = headsFor(ev, b), lines = linesOf(ev, b)) {
  const days = span(ev), parts = Object.fromEntries(ORDER.map((k) => [k, [0, 0]])), pays = {}, gift = [0, 0], some = [0, 0], booked = [0, 0], unknown = [], choices = [];
  const put = (to, a, b2) => { to[0] += a; to[1] += b2; }, paid = (k, a, b2) => put(pays[k] ||= [0, 0], a, b2), at = (l) => [each(l, l.low, n, days), each(l, l.high, n, days)];
  for (const l of lines) {
    if (l.role === 'no') continue; if (l.low === null) { unknown.push(l.label); continue; }
    if (l.role === 'pick') continue;
    const [lo, hi] = at(l); if (l.role === 'some') { put(some, lo, hi); continue; }
    if (l.pays === 'gift') { put(gift, lo * n, hi * n); continue; }
    put(parts[l.kind], lo, hi); paid(l.pays, lo, hi); if (l.status === 'booked') put(booked, lo, hi);
  }
  // Two cabins on the list means one cabin in the bill, so choices count once: the cheapest to the dearest.
  for (const k of ORDER) { const some2 = lines.filter((l) => l.role === 'pick' && l.kind === k), ok = some2.filter((l) => l.low !== null && l.pays !== 'gift'); if (!ok.length) continue;
    const v = ok.map(at), lo = Math.min(...v.map((x) => x[0])), hi = Math.max(...v.map((x) => x[1])); put(parts[k], lo, hi); paid(ok.every((l) => l.pays === ok[0].pays) ? ok[0].pays : '', lo, hi); if (some2.length > 1) choices.push({ kind: k, names: some2.map((l) => l.label) }); }
  const low = ORDER.reduce((s, k) => s + parts[k][0], 0), high = ORDER.reduce((s, k) => s + parts[k][1], 0), up = 1 + b.cushion / 100;
  return { n, low: low, high: high * up, plain: high, cushion: high * (up - 1), parts, pays, gift, some, booked, unknown, choices, shared: lines.some((l) => l.role !== 'no' && l.role !== 'some' && l.low && SHARED.has(l.per)), any: high > 0 || gift[1] > 0 };
}
// What guests see, if the host says so. Costs the host added themselves keep their names, unless the place is still hidden.
// Things on the plan only show as a kind, so nothing about the plan leaks, and no one person's costs show.
export function publicEstimate(ev, host, named) {
  if (!ev.details.trip || ev.cancelled) return null; const b = budgetOf(ev.budget); if (!b.show) return null;
  const lines = linesOf(ev, b), e = estimate(ev, b, undefined, lines); if (!e.any) return null;
  const mine = lines.filter((l) => !l.item && l.role === 'all' && l.high && l.pays !== 'gift').map((l) => ({ name: l.label, about: range(each(l, l.low, e.n, span(ev)), each(l, l.high, e.n, span(ev)), b.cur) })), show = named && mine.length <= 5;
  return { about: range(e.low, e.high, b.cur), people: e.n, parts: [...ORDER.filter((k) => e.parts[k][1] && !(show && k === 'other')).map((k) => ({ name: NAMES[k], about: range(...e.parts[k], b.cur) })), ...(show ? mine : [])], cushion: b.cushion, some: e.some[1] ? range(...e.some, b.cur) : '', open: lines.some((l) => l.low === null && l.role !== 'no' && l.role !== 'some'), back: e.pays.back ? range(...e.pays.back, b.cur) : '', gift: e.gift[1] > 0 };
}
export const estimateView = (e, host) => e && h`<section class="tix"><h2>What it might cost</h2><p class="lead">About ${e.about} per person, with ${e.people} people.</p><dl class="cost sums">${e.parts.map((p) => h`<div><dt>${p.name}</dt><dd>${p.about}</dd></div>`)}</dl>
  ${e.cushion > 0 && h`<p>The top figure has ${e.cushion}% added for surprises.</p>`}${e.back && h`<p>About ${e.back} of that would be paid back to whoever books it.</p>`}${e.gift && h`<p>Some of it is on ${host}, and isn't counted here.</p>`}${e.some && h`<p>Optional things could add about ${e.some}.</p>`}${e.open && h`<p>A few prices aren't known yet, so it could go up.</p>`}
  <p class="hint">${host}'s best guess, not a bill. This site never handles money.</p></section>`;

/* ---------- changing it ---------- */
const clean = (v, max) => (typeof v === 'string' ? v : '').replace(/[\0-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max), own = (o, v, or) => Object.hasOwn(o, v) ? v : or;
export const COST_SAID = { saved: 'Saved.', badnum: "That amount didn't look like a number, so nothing changed.", added: 'Added. Put a price on it when you have one.', gone: 'Removed.', plan: "Using the plan's price again.", fuel: 'Worked out and added.', insured: 'Added, at the usual 4% to 10% of the rest. Change it when you have a real quote.', lots: "That's as many lines as this can hold." };
export async function changeCosts(db, ev, f) {
  const act = f.get('do'), b = budgetOf(ev.budget), i = ev.items.find((x) => x.id === +f.get('item')), mine = ev.costs.find((x) => x.id === +f.get('line') && !x.item_id);
  const save = (x) => run(db, 'UPDATE events SET budget = ? WHERE id = ?', JSON.stringify({ ...b, ...x }), ev.id);
  if (act === 'settings') { const cap = f.get('cap') ? amount(f.get('cap')) : 0; if (cap === null) return 'badnum'; await save({ heads: Math.min(200, Math.max(0, Math.trunc(+f.get('heads')) || 0)), cushion: +f.get('cushion'), cur: f.get('cur'), cap }); return 'saved'; }
  if (act === 'show') { await save({ show: !!f.get('on') }); return 'saved'; }
  if (act === 'plan' && i) { await run(db, 'DELETE FROM costs WHERE item_id = ? AND event_id = ?', i.id, ev.id); return 'plan'; }
  if (act === 'drop' && mine) { await run(db, 'DELETE FROM costs WHERE id = ? AND event_id = ?', mine.id, ev.id); return 'gone'; }
  const room = ev.costs.filter((c) => !c.item_id).length < 40, insert = (label, low, high, per) => run(db, "INSERT INTO costs (event_id, label, low, high, per, count, created) VALUES (?,?,?,?,?,1,?)", ev.id, label, low, high, per, Date.now());
  if (act === 'forgot') { const t = FORGOT.find(([x]) => x === f.get('label')); if (!t || ev.costs.some((c) => c.label === t[0])) return ''; if (!room) return 'lots'; 
    // Insurance is priced from everything else, so it can start with a guess.
    const e = t[0] === 'Travel insurance' && estimate(ev, b), from = e && e.plain > 0; await insert(t[0], from ? Math.round(e.low * INSURE[0]) : null, from ? Math.round(e.plain * INSURE[1]) : null, t[1]); return from ? 'insured' : 'added'; }
  if (act === 'fuel') {
    const [miles, eff, price] = ['miles', 'eff', 'price'].map((k) => amount(f.get(k))), cars = Math.min(20, Math.max(1, Math.trunc(+f.get('cars')) || 1)); if (!miles || !eff || price === null) return 'badnum';
    const total = Math.round((miles / eff) * price * cars), had = ev.costs.find((c) => !c.item_id && c.label === 'Gas or charging'); if (!had && !room) return 'lots';
    if (had) await run(db, "UPDATE costs SET low = ?, high = ?, per = 'group', count = 1 WHERE id = ?", total, total, had.id); else await insert('Gas or charging', total, total, 'group'); return 'fuel';
  }
  if (act !== 'line') return '';
  const low = f.get('low') ? amount(f.get('low')) : undefined, top = f.get('high') ? amount(f.get('high')) : undefined; if (low === null || top === null) return 'badnum';
  const a = low ?? top ?? null, z = top ?? low ?? null, v = [a === null ? null : Math.min(a, z), a === null ? null : Math.max(a, z), own(PER, f.get('per'), 'person'), Math.min(50, Math.max(1, Math.trunc(+f.get('count')) || 1)), own(ROLE, f.get('role'), ''), own(STATUS, f.get('status'), 'guess'), own(PAYS, f.get('pays'), '')], sets = 'low = ?, high = ?, per = ?, count = ?, role = ?, status = ?, pays = ?';
  if (i && ['ride', 'stay', 'do'].includes(i.kind)) await run(db, `INSERT INTO costs (low, high, per, count, role, status, pays, event_id, item_id, label, was, created) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,'',?10,?11) ON CONFLICT(item_id) DO UPDATE SET low = ?1, high = ?2, per = ?3, count = ?4, role = ?5, status = ?6, pays = ?7, was = ?10`, ...v, ev.id, i.id, i.cost, Date.now());
  else { const label = clean(f.get('label'), 80); if (!label) return '';
    if (mine) await run(db, `UPDATE costs SET ${sets}, label = ? WHERE id = ? AND event_id = ?`, ...v, label, mine.id, ev.id);
    else if (!room) return 'lots'; else await run(db, 'INSERT INTO costs (low, high, per, count, role, status, pays, event_id, label, created) VALUES (?,?,?,?,?,?,?,?,?,?)', ...v, ev.id, label, Date.now()); }
  return 'saved';
}
export const loadCosts = async (db, ev) => { ev.costs = await all(db, 'SELECT * FROM costs WHERE event_id = ? ORDER BY id', ev.id); };

/* ---------- the host's page ---------- */
const sel = (name, label, val, opts) => h`<label>${label}<select name="${name}">${opts.map(([v, t]) => h`<option value="${v}"${String(v) === String(val) && new Raw(' selected')}>${t}</option>`)}</select></label>`;
const plain = (c) => c === null || c === undefined ? '' : String(c % 100 ? (c / 100).toFixed(2) : c / 100), sums = (rows) => h`<dl class="cost sums">${rows.map(([a, b]) => h`<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>`;
const lineForm = (l, at) => h`<form method="post" action="${at}"><input type="hidden" name="do" value="line">${l.item ? h`<input type="hidden" name="item" value="${l.item}">` : h`<input type="hidden" name="line" value="${l.id}"><label>What is it?<input name="label" required maxlength="80" value="${l.label}" placeholder="Ski passes"></label>`}
  <div class="two"><label>Amount<input name="low" inputmode="decimal" maxlength="12" value="${plain(l.low)}"></label><label>Up to <small>optional</small><input name="high" inputmode="decimal" maxlength="12" value="${l.high !== l.low ? plain(l.high) : ''}"></label></div>
  ${sel('per', 'That price is', l.per, Object.entries(PER))}${sel('count', 'How many of them?', l.count || 1, [...Array(12)].map((_, n) => [n + 1, n + 1]))}<p class="hint">Rooms, cars or sites, when the price is shared. Otherwise leave it at 1.</p>
  ${sel('role', "Who's it for?", l.set || '', [...(l.item ? [['', `Decide from the plan${l.role ? ` (${ROLE[l.role].toLowerCase()})` : ''}`]] : []), ...Object.entries(ROLE)].filter(([v]) => l.item || v !== 'pick'))}${sel('status', 'How sure is it?', l.status || 'guess', Object.entries(STATUS))}${sel('pays', "How's it being paid for?", l.pays || '', Object.entries(PAYS))}<button>Save</button></form>`;
export function costsBody(ev, at, home, said, host) {
  const b = budgetOf(ev.budget), lines = linesOf(ev, b), e = estimate(ev, b, undefined, lines), money = (x) => range(x[0], x[1], b.cur), days = span(ev);
  const line = (l) => h`<li><h3>${l.label}</h3><p class="hint">${[l.item ? (l.idea ? 'An idea on the plan' : 'On the plan') : '', ROLE[l.role], STATUS[l.status], l.pays && PAYS[l.pays]].filter(Boolean).join('. ')}</p><p>${l.low === null ? 'No price yet.' : h`${money([l.low, l.high])} ${PER[l.per]}${l.count > 1 && SHARED.has(l.per) && `, times ${l.count}`}${/night/.test(l.per) && `, for ${l.nights} ${l.nights === 1 ? 'night' : 'nights'}`}. ${(l.per !== 'person') && h`<b>About ${money([each(l, l.low, e.n, days), each(l, l.high, e.n, days)])} each.</b>`}`}${l.read && h` <small>Read from the plan.</small>`}</p>
    ${l.moved && h`<div class="banner"><p>The plan now says ${l.moved}. This is still using your number.</p><form method="post" action="${at}"><input type="hidden" name="do" value="plan"><input type="hidden" name="item" value="${l.item}"><button>Use the plan's<span class="sr">: ${l.label}</span></button></form></div>`}
    <details><summary>${l.low === null ? 'Add a price' : 'Change it'}<span class="sr">: ${l.label}</span></summary>${lineForm(l, at)}${!l.item && h`<form method="post" action="${at}"><input type="hidden" name="do" value="drop"><input type="hidden" name="line" value="${l.id}"><button class="link">Remove it<span class="sr">: ${l.label}</span></button></form>`}</details></li>`;
  const ns = [...new Set([e.n - 2, e.n - 1, e.n, e.n + 1, e.n + 2, e.n + 4].filter((x) => x >= 2))], forgot = FORGOT.filter(([t]) => !ev.costs.some((c) => c.label === t)), payRows = Object.entries(PAYS).filter(([k]) => e.pays[k]?.[1]).map(([k, t]) => [t, `${money(e.pays[k])} each`]), fuel = lines.find((l) => l.label === 'Gas or charging');
  return h`${said && h`<p class="banner" role="status">${said}</p>`}
  ${e.any ? h`<p class="lead"><b>About ${range(e.low, e.high, b.cur)} per person</b>, with ${e.n} people${b.heads ? '' : ' (you, and everyone going so far)'}.</p><p>${range(e.low * e.n + e.gift[0], e.high * e.n + e.gift[1], b.cur)} for the whole trip.${b.cap > 0 && ` ${e.low > b.cap ? `That's over the ${cash(b.cap, b.cur)} each you were hoping for, even at the low end.` : e.high > b.cap ? `It could go over the ${cash(b.cap, b.cur)} each you were hoping for.` : `That's inside the ${cash(b.cap, b.cur)} each you were hoping for.`}`}</p>`
    : h`<p class="lead">No prices yet. Add one below, or put a cost on something in the plan, and the total starts here.</p>`}
  <p class="hint">Only you can see this page. It follows the plan, so when the plan changes, so does this.</p>
  ${e.any && h`<h2>Where it goes</h2>${sums([...ORDER.filter((k) => e.parts[k][1]).map((k) => [NAMES[k], `${money(e.parts[k])} each`]), ...(e.cushion ? [[`${b.cushion}% for surprises`, `up to ${cash(e.cushion, b.cur)} each`]] : []), ...(e.gift[1] ? [['On you, and not in the per-person figure', money(e.gift)]] : []), ...(e.some[1] ? [['Optional extras, not counted', `${money(e.some)} each`]] : [])])}
  ${e.choices.map((c) => h`<p class="hint">Counting one of these, not all of them: ${c.names.join(', ')}. If people need more than one, set each to "Everyone".</p>`)}${e.unknown.length > 0 && h`<p><b>No price yet:</b> ${e.unknown.join(', ')}.</p>`}
  <h2>How it's being paid for</h2>${payRows.length > 0 && sums(payRows)}${e.pays.back && h`<p>Whoever books the shared things would be covering about ${range(e.pays.back[0] * e.n, e.pays.back[1] * e.n, b.cur)} until people pay them back.</p>`}${e.booked[1] > 0 && h`<p>Booked so far: ${money(e.booked)} each.</p>`}
  ${e.shared && h`<h2>If more or fewer come</h2><p>Shared costs get spread around, so the head count matters.</p>${sums(ns.map((x) => { const y = estimate(ev, b, x, lines); return [`${x} people${x === e.n ? ', as planned' : ''}`, `${range(y.low, y.high, b.cur)} each`]; }))}`}`}
  <h2>The numbers</h2>${lines.length ? h`<ul class="things">${lines.map(line)}</ul>` : h`<p>Nothing here yet.</p>`}
  ${forgot.length > 0 && h`<form method="post" action="${at}" class="quick"><input type="hidden" name="do" value="forgot"><p class="hint">Things people forget. One tap adds the line.</p><div>${forgot.map(([t]) => h`<button name="label" value="${t}">${t}</button>`)}</div></form>`}
  <details class="adder"><summary>Add something else</summary>${lineForm({ per: 'person', low: null, high: null, label: '', set: 'all' }, at)}</details>
  <details><summary>Work out gas or charging</summary><form method="post" action="${at}"><input type="hidden" name="do" value="fuel"><div class="two"><label>Miles, there and back<input name="miles" inputmode="decimal" required maxlength="8"></label><label>Cars${new Raw('<input name="cars" inputmode="numeric" maxlength="2" value="1">')}</label></div><div class="two"><label>Miles per gallon, or per kWh<input name="eff" inputmode="decimal" required maxlength="6"></label><label>Price per gallon, or per kWh<input name="price" inputmode="decimal" required maxlength="6"></label></div><button>${fuel ? 'Work it out again' : 'Work it out'}</button></form></details>
  ${span(ev) > 1 && insuranceView(e.any ? range(e.low * INSURE[0], e.plain * INSURE[1], b.cur) : '')}
  <h2>How to count</h2><form method="post" action="${at}"><input type="hidden" name="do" value="settings">${sel('heads', 'Plan for how many people, you included?', b.heads, [[0, 'You, and everyone going so far'], ...[...Array(29)].map((_, n) => [n + 2, `${n + 2} people`])])}
  ${sel('cushion', 'Room for surprises', b.cushion, [[0, 'None'], [10, '10% on top'], [20, '20% on top'], [30, '30% on top']])}<label>Hoping to stay under, per person <small>optional</small><input name="cap" inputmode="decimal" maxlength="10" value="${b.cap ? plain(b.cap) : ''}"></label>${sel('cur', 'Currency', b.cur, CURS.map((c) => [c, c]))}<p class="hint">Put everything in one currency. This doesn't convert.</p><button>Save</button></form>
  <h2>Show guests?</h2><p>${b.show ? 'Guests see the per-person figure and what it goes toward, including the names of costs you added here.' : 'Guests see nothing from this page. You can show them the per-person figure and what it goes toward, including the names of costs you added here.'} They never see your limit, how sure you are or who's paying whom.</p>${b.show ? h`<form method="post" action="${at}"><input type="hidden" name="do" value="show"><button>Stop showing it</button></form>` : h`<form method="post" action="${at}"><input type="hidden" name="do" value="show"><input type="hidden" name="on" value="1"><button>Show guests the estimate</button></form>`}
  <p class="hint last">This is an estimate. It doesn't take payments or keep track of who owes what. These do that part well.</p>${billsView()}<p><a class="tap" href="${home}">Back to ${ev.title}</a></p>`;
}
// The short version, for the event's own page.
export const costsCard = (ev, at) => { const b = budgetOf(ev.budget), e = estimate(ev, b); return h`<section><h2>What it might cost</h2><p>${e.any ? `About ${range(e.low, e.high, b.cur)} per person, with ${e.n} people.${e.unknown.length ? ` ${e.unknown.length} ${e.unknown.length === 1 ? 'thing has' : 'things have'} no price yet.` : ''}` : 'Nothing has a price yet.'} ${b.show ? 'Guests can see this.' : 'Only you can see this.'}</p><p><a class="btn" href="${at}">Work out the costs</a></p></section>`; };
