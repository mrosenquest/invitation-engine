// The demo: both sides of the site, with made-up people. It uses the real pages, so it can't fall behind them,
// and it never touches the database. Whatever a visitor does is carried along in the page's address and nowhere else.
import { h, endOf, startOf } from './util.js';
import { tally, bySoon, publicView, askView, replyView } from './db.js';
import { fromTemplate, unpack, TEMPLATES } from './templates.js';
import { clean, fromEvent, fromForm as templateFrom } from './shelf.js';
import * as V from './views.js';
import { planFor } from './trips.js';
import { ROLES } from './roles.js';
import { gaming } from './util.js';
import { addUp, dayIn } from './visits.js';

// The pretend host's own place, the same one everywhere in here.
const PLACE = { location: '12 Example St', hide_location: 0, details: { map: '12 Example St', access: 'A few steps up.\nBathroom on the main floor.', animals: 'A cat who will ignore you.', train: 'Two blocks from the station. Use the north exit.' } };
// The pretend host has made one template. Anything a visitor makes is shown back to them and then forgotten, like the rest.
export const SHELF = [{ ...clean({ name: 'Puzzle night', line: 'A thousand pieces, no deadline.', vibe: 'Quiet on purpose, warm lamps', theme: 'plum', scene: 'craft', hours: 3, min: 2, rules: 'leave,circle', about: "One big puzzle on the table. Sit down, find an edge piece, and talk if you feel like it.",
  d: { space: ['One big table.'], flow: ['Drift in whenever.', "We stop when it's done, or at ten."], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['Just yourself.'] }, more: { flow: ['Somebody else can have the last piece.'], bring: ['A puzzle to swap.'] } }), key: 'my_puzzles222' }];
const ORIGIN = 'https://invite.example.com', HOST = 'Sam', YOU = 'Jules', YOUR = 'jules@example.com';
const S = { host: HOST, from: 'invites@example.com', email: 'sam@example.com', alerts: '1', keep_days: '30' };
const SAID = {
  replied: `Got it. Switch to Host up top, and you'll see your answer land on ${HOST}'s side.`, saved: `Changed. Switch to Host to see it from ${HOST}'s side.`,
  asked: `Asked. That was the hard part. Switch to Host to see it arrive, and to answer it yourself.`, undone: 'Taken back.', openoff: "Done. You won't see those here.", openon: "Things you can ask to come to will show up here. We won't email you about them.",
  letin: "They're in. On the real one, an email with the details is on its way to them.", passed: 'Taken care of. On the real one, they just got a kind note you never had to write.', locked: 'Date set. On the real one, everyone who replied just got an email with a calendar file.',
  sent: 'On the real one, that just went to your guests by email.', cancelled: 'Event canceled. On the real one, guests just got an email.', deleted: 'Deleted.', removed: 'Removed.', ticked: 'Noted.', kept: "On the real one, that's saved. Here, nothing is.", shelved: "On the real one, that'd be at the top of your list from now on. Here, nothing is saved.", mail: 'On the real one, an email is on its way.',
};

/* ---------- what's happened so far: "s100-yes_a501-no" ---------- */
const read = (d) => new Map(String(d || '').slice(0, 1500).split('_').map((x) => x.match(/^([a-z]\d{0,5})-([a-z0-9]{1,6})$/)).filter(Boolean).slice(-60).map((m) => [m[1], m[2]]));
const wrote = (did) => [...did].map(([k, v]) => `${k}-${v}`).join('_');

/* ---------- made-up people, real pages ---------- */
function world(tz, did) {
  const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: tz });
  const make = (id, key, slug, dates, guests, more = {}) => {
    const t = fromTemplate(key), { details = {}, asks = [], ...rest } = more;
    const options = dates.map(([n, time, back], i) => ({ id: id * 100 + i, date: day(n), time, last: back ? day(back) : '' }));
    const ev = { ...t, id, slug, tz, options, location: '12 Example St', hide_location: 0, repeat: '', series: slug, next_slug: null, owner: null, owner_name: null, cancelled: +did.has('c' + id), seq: 0, open: '', area: '', shareable: 0, ...rest, checked: 1, details: { ...t.details, map: rest.location || '12 Example St', ...details } };
    ev.guests = guests.map(([n, name, said, x = {}]) => ({ id: id * 100 + n, token: `t${id * 100 + n}`, name, email: `${name.toLowerCase()}@example.com`, engine: 0, plus_ones: 0, note: '', ticket: 0, listed: 1, via: null, created: 0, ...x,
      ...(Array.isArray(said) ? { status: null, votes: Object.fromEntries(options.map((o, i) => [o.id, said[i]])) } : { status: said, votes: {} }) }));
    // The visitor is always guest 0. Where they start out uninvited or unanswered, they turn up once they've replied.
    const mine = did.get('s' + id * 100); if (mine && !ev.guests.some((g) => g.id === id * 100)) ev.guests.push({ id: id * 100, token: `t${id * 100}`, name: YOU, email: YOUR, engine: 0, status: mine, votes: {}, plus_ones: 0, note: '', ticket: 0, listed: 1, via: null, created: 0 });
    ev.asks = asks.map(([n, name, note]) => ({ id: id * 100 + n, event_id: id, name, email: `${name.toLowerCase()}@example.com`, note, status: 'new' }));
    if (ev.open && did.get('j') === 'y') ev.asks.push({ id: id * 100 + 90, event_id: id, name: YOU, email: YOUR, note: '', status: 'new' });
    ev.asks = ev.asks.filter((a) => { const was = did.get('a' + a.id); if (was === 'yes') ev.guests.push({ id: a.name === YOU ? id * 100 : a.id, token: `t${a.name === YOU ? id * 100 : a.id}`, name: a.name, email: a.email, engine: 0, status: 'yes', votes: {}, plus_ones: 0, note: a.note, ticket: 0, listed: 0, via: null, created: 0 }); return !was; });
    const lock = did.get('l' + id); ev.chosen = options.length === 1 ? options[0].id : options.some((o) => o.id === +lock) ? +lock : null;
    for (const g of ev.guests) {
      if (g.id === id * 100) for (const o of options) if (did.has('v' + o.id)) g.votes[o.id] = did.get('v' + o.id);
      if (options.length > 1 && ev.chosen) g.status = g.votes[ev.chosen] || 'no';
      if (did.has('s' + g.id) && (options.length === 1 || ev.chosen)) g.status = did.get('s' + g.id);
      if (did.has('k' + g.id)) g.ticket = +(did.get('k' + g.id) === 'y');
    }
    ev.guests = ev.guests.filter((g) => !did.has('z' + g.id));
    // A trip's plan: what's on it, who's down for what, and one thing that moved since the visitor last looked.
    const ago = Date.now() - 36e5; ev.told = 0; ev.budget = more.budget || '{}'; ev.costs = (more.costs || []).map(([n, item, label, low, high, per, x = {}]) => ({ id: id * 100 + n, item_id: item ? id * 100 + item : null, label, low, high, per, count: 1, role: '', status: 'guess', pays: '', was: '', ...x }));
    ev.items = (more.items || []).map(([n, kind, title, x = {}]) => { const iid = id * 100 + n, { who = [], ...rest } = x, people = new Set(who.map((w) => id * 100 + w)); if (did.get('i' + iid) === 'y') people.add(id * 100); if (did.get('i' + iid) === 'n') people.delete(id * 100);
      return { id: iid, kind, title, day: 0, time: '', cost: '', link: '', note: '', room: 0, state: 'set', was: '', off: '', host: 0, by: null, done: 0, rev: 0, created: 0, ...rest, ...(rest.by === undefined ? { host: 1 } : { by: id * 100 + rest.by }), ...(did.has('q' + iid) ? { state: did.get('q' + iid) === 'y' ? 'set' : 'idea' } : {}), host_in: +(did.get('h' + iid) === 'y'), people: [...people].filter((g) => ev.guests.some((y) => y.id === g && y.status !== 'no')).map((g) => ({ item_id: iid, guest_id: g, at: 1, days: (x.on || {})[g - id * 100] || '' })) }; });
    for (const [key, n, who] of [['b', 80, { by: id * 100 }], ['g', 81, { host: 1, by: null }]]) if (+did.get(key + id) > 0 && +did.get(key + id) <= 4) ev.items.push({ id: id * 100 + n, kind: 'drive', title: 'Can drive', day: 0, time: '', cost: '', link: '', note: '', room: +did.get(key + id), state: 'set', was: '', off: '', host: 0, done: 0, rev: 0, created: 0, host_in: 0, people: [], ...who });
    for (const [key, n, who] of [['n', 82, { by: id * 100 }], ['m', 83, { host: 1, by: null }]]) if (did.get(key + id) === 'y') ev.items.push({ id: id * 100 + n, kind: 'help', title: 'Happy to help', day: 0, time: '', cost: '', link: '', note: '', room: 0, state: 'set', was: '', off: '', host: 0, done: 0, rev: 0, created: 0, host_in: 0, people: [], ...who });
    ev.news = ev.items.flatMap((i) => (more.news || []).filter(([n]) => id * 100 + n === i.id).map(([, what, was]) => ({ item_id: i.id, at: ago, by: 0, did: what, was })));
    for (const g of ev.guests) g.seen = did.has('u' + id) && g.id === id * 100 ? Date.now() : 0;
    return tally(ev);
  };
  return [
    make(1, 'soup', 'soupnight2', [[5, '18:30']], [[0, YOU, 'yes'], [1, 'Theo', 'yes', { note: "I don't eat meat." }], [2, 'Wren', 'yes', { via: 100 }], [3, 'Noor', 'maybe', { note: 'I might be late.' }], [4, 'Dana', 'no']], { shareable: 1, min_people: 3, details: { spots: '8', ...PLACE.details } }),
    make(2, 'patio', 'patioday22', [[9, '19:00'], [10, '19:00'], [16, '14:00']], [[0, YOU, ['yes', 'no', 'maybe']], [1, 'Kit', ['yes', 'yes', 'no']], [2, 'Theo', ['yes', 'maybe', 'yes']], [3, 'Ash', ['yes', 'no', 'yes'], { note: 'I can bring two folding chairs.' }]], { min_people: 4 }),
    make(3, 'concert', 'theshow222', [[20, '20:00']], [[1, 'Noor', 'yes', { ticket: 1 }], [2, 'Kit', 'yes'], [3, 'Theo', 'maybe']], { location: 'The venue on Example Ave', details: { price: 'About $30, with fees', link: 'https://tickets.example.com/', buyby: day(13) } }),
    // The one the front page opens. It's at home, so the floor plan shows, and the visitor hasn't answered it, so their answer counts.
    make(4, 'supper', 'dinnerhere', [[12, '18:30']], [[1, 'Dana', 'yes', { note: 'I need a chair with a back.' }], [2, 'Wren', 'yes'], [3, 'Kit', 'maybe']], { details: { spots: '6', ...PLACE.details } }),
    make(5, 'gogo', 'gogodraw22', [[15, '19:00']], [[1, 'Kit', 'yes'], [2, 'Noor', 'yes']], { open: 'known', area: 'North side', asks: [[1, 'Ash', 'I have my own pencils.']] }),
    make(6, 'reading', 'readers222', [[-6, '19:00']], [[0, YOU, 'yes'], [1, 'Dana', 'yes'], [2, 'Noor', 'yes']], { repeat: 'month' }),
    make(7, 'bowling', 'bowling222', [[18, '18:00']], [[1, 'Theo', 'yes'], [2, 'Dana', 'maybe']], { owner: 'wren@example.com', owner_name: 'Wren', location: 'The lanes on Example Ave' }),
    make(8, 'roadtrip', 'roadtrip22', [[40, '09:00', 43]], [[0, YOU, 'yes'], [1, 'Theo', 'yes'], [2, 'Noor', 'yes'], [3, 'Kit', 'maybe']], { details: { map: '', dest: 'Astoria, Oregon', miles: '340' }, title: 'Up the coast, slowly', location: 'Three nights up the coast', items: [
      [1, 'ride', "Theo's car, from the north side", { by: 1, day: 1, time: '09:00', room: 3, who: [2], note: 'Quiet car until the first coffee.' }], [2, 'ride', 'The train, for anyone who prefers a window', { day: 1, time: '10:15', cost: 'About $35' }],
      [13, 'ride', "Sam's car, with the cooler", { day: 1, time: '09:00', room: 4, who: [3] }], [3, 'stay', 'The cabin with the porch', { state: 'idea', day: 1, cost: 'About $60 a night', room: 6, who: [1, 2] }], [4, 'stay', 'The old motel with the good sign', { state: 'idea', by: 2, day: 1, cost: 'About $45 a night', who: [3] }],
      [5, 'do', 'The lighthouse', { day: 2, time: '14:00', who: [0, 1] }], [6, 'do', 'Pie, in the town that only does pie', { state: 'idea', by: 1, day: 3, who: [2] }], [7, 'job', 'Snacks for the ride', { who: [2] }], [8, 'job', 'First aid kit', {}], [9, 'perk', 'Hotel status, with late checkout', { by: 2, room: 4, note: 'Works if the rooms are on my booking.' }], [10, 'been', "I've been there before", { by: 1, who: [2], note: 'Go up the lighthouse early. Bring a wind layer.' }], [11, 'drive', 'Can drive', { by: 1, room: 3 }], [12, 'drive', 'Can drive', { by: 2, room: 2, note: 'Not after dark.' }]],
      budget: '{"show":true,"cap":60000}', costs: [[1, 1, '', 0, 0, 'person'], [2, 0, 'Food and groceries', 3500, 5500, 'pday', { pays: 'own' }], [3, 0, 'Gas or charging', 9000, 9000, 'group', { pays: 'back' }], [4, 0, 'Tolls and parking', null, null, 'group']],
      news: [[5, 'moved', `${new Date(Date.now() + 40 * 864e5).toLocaleDateString('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric' })}, 2 pm`], [6, 'new', '']] }),
    make(9, 'video', 'gamenite22', [[26, '18:30']], [[0, YOU, 'yes'], [1, 'Kit', 'yes'], [2, 'Theo', 'yes'], [3, 'Ash', 'maybe']], { details: { tvs: '2', consoles: '3', systems: 'Switch 2\nGameCube\nSteam Deck', games: 'Mario Kart\nSmash Bros\nJackbox' }, items: [
      [1, 'extra', 'More controllers', { who: [2] }], [2, 'extra', 'A power strip'], [3, 'console', 'A PlayStation', { by: 1, note: 'With two controllers.' }], [4, 'game', 'Overcooked', { by: 3 }]] }),
    make(10, 'cabin', 'campsite22', [[54, '10:00', 56]], [[0, YOU, 'yes'], [1, 'Dana', 'yes'], [2, 'Theo', 'yes'], [3, 'Noor', 'yes'], [4, 'Kit', 'maybe']], { details: { map: '', dest: 'Baraboo, Wisconsin' }, title: 'Two nights under trees', location: 'A campsite by the lake', items: [
      ...ROLES.map(([title, note, room, mins, ends], n) => [n + 1, 'role', title, { note, room, mins, ends, ...[{ who: [1] }, { who: [2, 3], on: { 3: '1,2' } }, { who: [3], on: { 3: '1' } }, { who: [2] }, {}, { who: [1, 2, 3] }][n] }]), [7, 'role', 'Keeper of the coffee', { by: 1, note: 'I own four kinds of pour-over.', room: 1, mins: 15, who: [1] }], [8, 'help', 'Happy to help', { by: 4 }], [9, 'ride', "Dana's car", { by: 1, day: 1, time: '10:00', room: 3, who: [3] }], [10, 'job', 'Book the cabin or the site', { done: 1, host_in: 1 }], [11, 'job', 'Groceries', {}]] }),
  ].filter((e) => !did.has('x' + e.id));
}
// The one the front page shows, before anybody's touched it.
export const dinner = (tz) => publicView(world(tz, new Map()).find((e) => e.slug === 'dinnerhere'), { ...S, tz }, ORIGIN, false);
// An invite from somebody else's site, answered from this one.
function priya(tz, did) {
  if (did.has('w')) return [];
  const t = fromTemplate('dinner'), date = new Date(Date.now() + 23 * 864e5).toLocaleDateString('en-CA', { timeZone: tz }), reply = { name: HOST, status: did.get('p') || 'yes', plusOnes: 0, note: '', votes: {}, listed: true };
  const ev = tally({ ...t, title: 'Dinner out', description: "A small table somewhere we can hear each other.", id: 9, slug: 'dinnerout2', tz, location: 'The corner place', hide_location: 0, repeat: '', open: '', cancelled: 0, options: [{ id: 900, date, time: '18:30' }], chosen: 900, asks: [], guests: [{ id: 901, name: HOST, status: reply.status, plus_ones: 0, votes: {}, listed: 1 }, { id: 902, name: 'Ash', status: 'yes', plus_ones: 0, votes: {}, listed: 1 }] });
  return [{ id: 1, gone: 0, url: 'https://priya.example.com/e/dinnerout2', data: { ...publicView(ev, { host: 'Priya' }, 'https://priya.example.com', ev.guests[0]) }, reply }];
}

// Nine quiet days of visits to nobody's website.
const opens = (tz) => [[0, 'front', 'direct', 4], [0, 'demo', 'inside', 3], [1, 'about', 'friends.example.com', 6], [1, 'demo', 'inside', 2], [2, 'demo', 'direct', 5], [3, 'new', 'inside', 4], [4, 'front', 'link', 3], [5, 'about', 'direct', 2], [6, 'guest', 'inside', 3], [7, 'front', 'friends.example.com', 2], [8, 'front', 'direct', 1]]
  .map(([ago, page, source, n]) => ({ day: dayIn(tz, Date.now() - ago * 864e5), page, source, n }));

/* ---------- tips ----------
   Each one goes right after a bit of the real page. The tests fail if a tip loses its place. */
export const TIPS = {
  'host': [
    ['<main class="wrap">', 'What am I looking at?', "Everything you're hosting, soonest first. \"Picking a date\" means guests are still voting. \"Asking\" means a past guest would like to come and is waiting on you. Tap any of them."],
    ['<h2>Friends are hosting</h2>', "Why is Wren's event here?", 'You gave Wren a set of keys in Settings, so Wren can host without running a website. Wren only sees Wren\'s events. You can see them all because you run the place, and guests are told so.'],
    ['<h2>Invited to</h2>', "What's Priya's dinner doing here?", "Priya runs a separate copy of this site. Paste a friend's invite link and you can answer from yours, next to your own plans. Priya sees your name and your answer, and never gets your email address."],
  ],
  'host/e': [
    ['<div id="f-p-role">', 'Who decides the times?', "They start as guesses, and you can change them. People take a role for the whole trip or for some of the days, and anyone can add one of their own."],
    ['<h2>What it might cost</h2>', 'Is this splitting the bill?', "No. It's a private page for working out what people should expect to spend. Nobody pays anything here, and it doesn't track who owes what."],
    ["<h2>Who's bringing what</h2>", 'Who adds to this?', "Guests do, if they feel like it. You can also ask for something, like more controllers, and whoever has one can say so. If they can't make it after all, what they offered comes off the list."],
    ['<h2>The plan</h2>', 'Who can change this?', "Anyone coming can add to it. Rides and jobs go straight on. Places to stay and things to do are ideas until you settle them. If the dates move, the days move along with them."],
    ["<h2>Tell everyone what's changed</h2>", 'Do people get an email every time something changes?', 'No. Changes wait for them on their own page. When enough has moved to be worth an email, the words are already here, and you decide whether to send it.'],
    ['<h2>Dates</h2>', 'How does picking a date work?', "Guests mark what works. Best date goes on top, and it says so when you've got enough people. Pick one, and everyone who voted hears about it. Try it."],
    ['<h2>Asking to come</h2>', "Who's asking, and what happens if I pass?", "A past guest who could see this was happening, but not the address or who's going. If you pass, they get a short, kind email that's already written. Nobody else finds out."],
    ['who said yes has a ticket.</p>', 'Does this sell tickets?', "No. It says who's buying, what it costs and by when, and guests check off that they have theirs. The site never touches the money."],
    [`<p>Invited by ${YOU}</p>`, 'How does it know who invited whom?', "You let guests pass this one along, so each has their own link. Both people were told you'd see it. Other guests can't."],
    ['<h2>Share it</h2>', 'How do people get the invite?', 'You send it, however you already talk to them. The site never contacts anyone who hasn\'t replied, so nobody gets an email they didn\'t ask for.'],
    ['<h2>Replies</h2>', 'Who else can see this?', "Only you. Guests can see each other's names if you allow it, and anyone can stay off that list. Emails and notes are deleted 30 days after the event, and names after a year."],
  ],
  'host/costs': [
    ['<h2>Where it goes</h2>', 'Where do these numbers come from?', 'Prices people put on the plan, plus what the host adds here. Two places to stay count as one, from the cheapest to the dearest, until one is settled.'],
    ['<h2>If more or fewer come</h2>', 'Why does the price change with the head count?', 'A shared cabin or a tank of gas costs the same whoever turns up. The more people share it, the less each one pays.'],
  ],
  'host/settings': [['<h2 id="hosts">Friends who can host</h2>', "What's a set of keys?", 'Add a friend here and they can make events on your site, in their own name, from their own page. No password, nothing to install. You can take the keys back any time.']],
  'host/place': [['<main class="wrap">', 'Who can see this?', "Only you, until it's on an invite. If you change the place on an invite, the rest of this clears, so your address can't end up on somebody else's party."]],
  'host/visits': [['<h2>How they got here</h2>', 'Does this track people?', "No. It knows a page was opened and which site the link was on. It can't tell one person from another, it never counts invites, and it's off until you turn it on."]],
  'templates': [['<main class="wrap">', "What's a template?", "A kind of night, already filled in. The site comes with a shelf of them, and these are the ones you made. Nobody else sees them, and changing one never touches an invite you've already sent."]],
  'templates/new': [
    ['<h2 id="rest">What it fills in</h2>', 'How much of this matters?', "A name is enough. Everything underneath is already filled in from what you started with, and you can go through it answer by answer if that's your idea of a good time."],
    ['<div id="f-know">', "What if the answer I want isn't here?", 'Type a word in the box below and it looks through the answers from every template. If nobody has said it yet, say it your way.'],
  ],
  'choose': [['<h2 id="yours">Yours</h2>', 'Where did this one come from?', "You made it. Start from any kind of night, or from something you've already hosted, and keep it the way you like it."]],
  'new': [
    ['<h2>When</h2>', "Don't know the date yet?", 'Add a few. Guests mark which ones work, and you pick later.'],
    ['<h2 id="rest">Already written for you</h2>', 'Do I have to go through all this?', "No. A date is enough, and you could stop there. Whatever's blank doesn't show. Each answer is one less thing for somebody to wonder about on the way over."],
    ['<div id="f-who">', 'Who ends up seeing this?', 'Whoever you send the link to. It\'s never listed anywhere. You can let past guests ask to come, or let guests pass it along, and both start off.'],
  ],
  'guest': [
    ['<h2>Things you can ask to come to</h2>', "Why can I see something I wasn't invited to?", `You said you'd like to, and ${HOST} left this one open to past guests. You can see roughly where it is, not the address or who's going. ${HOST} won't know you looked, only if you ask.`],
    ['<h2>You hear about each new one</h2>', 'Will this email me a lot?', 'Once for each new date, because you asked. Otherwise you only hear about things you replied to: a confirmation, news from the host and a reminder.'],
    ['<h2>Remembering you</h2>', 'Is this an account?', "No. No password, no app, no phone number. You replied with an email address, and it sends you a private link to this page. Delete everything whenever you like."],
  ],
  'guest/i': [
    ['<main class="wrap">', "What's the picture?", 'The place, drawn from what the host said is true. No cat in the details, no cat on the plan. The numbers match the list below, and seats fill as people reply.'],
    ['<label>Your name', 'Do I type this every time?', "Not if you'd rather not. On the real one, once you've replied, your own browser can keep your usual answers for next time. There's still no account, and the site never holds a copy."],
    ['<h2>Can you make it?</h2>', 'What happens to my email address?', `Only the host sees it. It's for this event, then it's deleted. "Can't" gets the nicest message on the site.`],
  ],
  'guest/e': [
    ['<h2>The plan</h2>', 'What can I do here?', `Take a seat, back an idea, pick up a job, or add something of your own. If a thing you said yes to moves, it asks whether it still works. ${HOST} settles the ideas.`],
    ['<h2>Know someone who\'d like this?</h2>', 'Why is this link mine?', `${HOST} said guests can pass this one along. Your link tells ${HOST} the person came from you. Whoever opens it is told that before they reply.`],
    ['<main class="wrap">', 'Can I change my mind?', "Yes, as often as you like, right here. The host sees the new answer."],
  ],
  'guest/open': [['<main class="wrap">', 'What am I allowed to see?', "What it is, what it's like, when, and roughly where. The address, the directions and who's going come with a yes."]],
};
const tip = (q, a, open) => String(V.demoTip(q, a, open));

// Takes a real page and sets it up for the demo: links stay inside, tips go in, and the bar goes on top.
function stage(html, { role, d, key, open = true, intro = '' }) {
  const keep = (to) => { const [u, hash] = to.split('#'); return `${u}${d ? `${u.includes('?') ? '&' : '?'}d=${d}` : ''}${hash ? '#' + hash : ''}`; };
  const inside = (to) => {
    const u = to.replace(ORIGIN, '');
    if (/^\/(about|usual|setup\.txt|style\.css|icon\.svg|app\.js)/.test(u)) return u;
    if (u === '/demo') return u;
    if (u.startsWith('/demo')) return keep(u);
    if (/^\/(mine\/)?host\/new/.test(u)) return keep('/demo/new' + (u.match(/\?t=\w+/)?.[0] || ''));
    if (/^\/(mine\/)?host\/templates/.test(u)) return keep('/demo' + u.replace(/^.*?host/, ''));
    if (/^\/host/.test(u)) return keep('/demo' + u);
    if (/^\/mine/.test(u)) return keep('/demo/guest' + u.slice(5));
    if (/^\/r\//.test(u)) return keep(`/demo/${role}${u}`);
    if (/^\/e\//.test(u)) return keep('/demo/guest/i' + u.slice(2).replace(/\?.*/, ''));
    return keep(`/demo/${role}`);
  };
  // Nothing in the demo may touch what a visitor really keeps in this browser.
  let out = html.replaceAll(' data-forget', '').replace(/ (href|action)="(\/[^"]*|https:\/\/invite\.example\.com\/[^"]*)"/g, (_, k, u) => ` ${k}="${inside(u)}"`);
  out = out.replace(/<nav>(?:(?!<\/nav>)[\s\S])*?Demo\. [\s\S]*?<\/nav>/, '').replace(/<form method="post" action="[^"]*\/logout[^"]*">[\s\S]*?<\/form>/, '');
  // The first tip that fits this page starts open, so the most particular ones are listed first. After you've done something, what happened comes before any tip.
  const done = out.match(/<main class="wrap">\s*<p class="banner" role="status">[\s\S]*?<\/p>/)?.[0]; let first = open && !done;
  for (const [mark, q, a] of TIPS[key] || []) { const at = done && done.startsWith(mark) ? done : mark, i = out.indexOf(at); if (i < 0) continue; out = out.slice(0, i + at.length) + tip(q, a, first) + out.slice(i + at.length); first = false; }
  return out.replace('<main class="wrap">', `<main class="wrap">${intro}`).replace(/(<body[^>]*>)/, `$1${V.demoBar(role, d)}`);
}

export async function demo(c, path, method, kit) {
  const { req, url, tz } = c, { html, go, missing, readEvent, fromForm, calendar } = kit, did = read(url.searchParams.get('d')), d = wrote(did), evs = world(tz, did), byId = (id) => evs.find((e) => e.id === +id), bySlug = (s) => evs.find((e) => e.slug === s);
  const msg = Object.hasOwn(SAID, url.searchParams.get('m')) ? SAID[url.searchParams.get('m')] : '', post = method === 'POST', f = post ? await req.formData() : null, s = { ...S, tz };
  const show = (page, role, key, more = {}, status = 200) => html(stage(String(page), { role, d, key, ...more }), status);
  const then = (to, m, ...changes) => { for (const [k, v] of changes) { did.delete(k); did.set(k, v); } const n = wrote(did); return go(`${to}?m=${m}${n ? `&d=${n}` : ''}`); };
  const answer = (v) => ['yes', 'maybe', 'no'].includes(v) ? v : null;
  let m;
  if (path === '/demo') return kit.front(V.demoHome(kit.maker));

  /* making one */
  if (path === '/demo/new') {
    const past = "One of those dates has already gone by. Pick a new one.", at = '/demo', action = '/demo/new';
    if (!post) { const key = url.searchParams.get('t'), tpl = TEMPLATES[key] || SHELF.find((x) => x.key === key), out = key === 'out' || !!tpl?.out, base = (tpl && unpack(tpl, key)) || { show_names: 1, t: out ? 'out' : 'blank', details: out ? { out: '1', scene: 'stage' } : {} }, home = !out && url.searchParams.get('place') !== 'none' && PLACE; return show(key ? V.editor(home ? { ...base, location: home.location, details: { ...base.details, ...home.details } } : base, { at, action, mail: true, kept: home && kit.inPlace(home) }) : V.chooser(at, SHELF), 'host', key ? 'new' : 'choose', { open: false }); }
    const back = f.has('back'); f.delete('back');
    let { e, error } = readEvent(f); e.tpl = TEMPLATES[e.t] || SHELF.find((x) => x.key === e.t); e.more = e.tpl?.more; if (!e.details.out) kit.elsewhere(e, PLACE); if (!error && e.options.some((o) => endOf(o, tz, e.hours) < Date.now())) error = past;
    if (error || back) return show(V.editor(e, { at, action, mail: true, error: back ? '' : error }), 'host', 'new', { open: false }, error && !back ? 400 : 200);
    const typed = [...f].filter(([k, v]) => typeof v === 'string' && k !== 'looked').slice(0, 300);
    // The last look comes between making it and sharing it, here as well. Whatever it asks about isn't carried along, so the new answers win.
    if (!f.has('looked')) { const asked = V.askedOn(e); return show(V.checkPage({ ...e, items: (TEMPLATES[e.t]?.plan || []).filter((_, i) => e.start?.includes(i)).map(([kind, title]) => ({ kind, title, state: 'set' })) }, { at, by: HOST, action, keep: e.details.out ? undefined : e.location === PLACE.location, hidden: typed.filter(([k]) => !asked.has(k)) }), 'host', 'check', { open: false }); }
    const options = e.options.map((o, i) => ({ ...o, id: i + 1 })), ev = tally({ ...e, id: 0, slug: 'demo', tz, cancelled: 0, options, chosen: options.length === 1 ? 1 : null, guests: [], asks: [], items: [], news: [], costs: [], budget: '{}' });
    return show(V.invitePage(publicView(ev, s, ORIGIN, false), { action: '/demo/reply', mail: true, keep: 30, demo: V.demoTop(HOST, typed) }), 'host', '');
  }
  if (path === '/demo/templates' || path.startsWith('/demo/templates/')) {
    const at = '/host', rest = path.slice('/demo/templates'.length), was = SHELF.find((x) => rest.startsWith('/' + x.key)), o = { at, action: path, was };
    if (!rest) return show(V.shelfPage(SHELF, { at, msg }), 'host', 'templates');
    if (!was && rest !== '/new') return missing();
    if (post) { if (rest.endsWith('/delete')) return then('/demo/templates', 'deleted'); const { e } = readEvent(f), t = templateFrom(e, f); return t.name ? then('/demo/templates', was ? 'kept' : 'shelved') : show(V.builder(t, { ...o, error: 'Give it a name.' }), 'host', 'templates/new', { open: false }, 400); }
    const key = url.searchParams.get('t'), ev = bySlug(url.searchParams.get('from')), like = TEMPLATES[key] || SHELF.find((x) => x.key === key);
    if (!was && !ev && !key) return show(V.chooser(at, SHELF, true), 'host', '');
    return show(was ? V.builder(was, o) : ev ? V.builder(fromEvent(ev), { ...o, from: ev.title }) : V.builder(like ? { ...clean(like), name: '' } : clean({ out: key === 'out' }), { ...o, like: like?.name }), 'host', 'templates/new', { open: false });
  }
  if (path === '/demo/reply') return post ? show(V.demoReply(HOST), 'host', '') : go('/demo');

  /* hosting */
  if (path === '/demo/host') return show(V.dashboard([...evs].sort(bySoon), priya(tz, did), s, { msg }), 'host', 'host', { intro: V.demoIntro(`You're ${HOST}, and these are your events. Tap around. Everyone in here is made up.`) });
  if (path === '/demo/host/settings') return post ? then('/demo/host/settings', 'kept') : show(V.settingsPage(s, { msg, hosts: [{ name: 'Wren', email: 'wren@example.com', n: 1 }] }), 'host', 'host/settings');
  if (path === '/demo/host/visits') return post ? then('/demo/host/visits', 'kept') : show(V.visitsPage(addUp(opens(tz), tz), { msg, on: true }), 'host', 'host/visits');
  if (path === '/demo/host/place') return post ? then('/demo/host/place', 'kept') : show(V.placePage(PLACE, { at: '/host', msg }), 'host', 'host/place');
  if (path.startsWith('/demo/host/settings/')) return post ? then('/demo/host/settings', 'kept') : go('/demo/host/settings');
  if (path.startsWith('/demo/host/invites')) {
    const [inv] = priya(tz, did), at = '/demo/host/invites/1'; if (path.endsWith('/delete') && post) return then('/demo/host', 'removed', ['w', 'y']);
    if (!inv) return then('/demo/host', 'removed'); if (post) return answer(f.get('status')) ? then(at, 'kept', ['p', f.get('status')]) : go(at);
    return show(V.remotePage(inv.data, { reply: inv.reply, action: '/host/invites/1', clashes: {}, msg }), 'host', '');
  }
  if ((m = path.match(/^\/demo\/host\/r\/t(\d{3,4})$/))) {
    const ev = byId(Math.floor(m[1] / 100)), g = ev?.guests.find((x) => x.id === +m[1]); if (!g) return missing();
    if (post) return answer(f.get('status')) ? then(`/demo/host/e/${ev.slug}`, 'kept', ['s' + g.id, f.get('status')]) : then(`/demo/host/e/${ev.slug}`, 'kept');
    return show(V.replyPage(publicView(ev, s, ORIGIN, g), replyView(g), { token: g.token, slug: ev.slug, mail: true }), 'host', '');
  }
  if ((m = path.match(/^\/demo\/host\/r\/t(\d{3,4})\/delete$/))) { const ev = byId(Math.floor(m[1] / 100)); return ev && post ? then(`/demo/host/e/${ev.slug}`, 'removed', ['z' + m[1], 'y']) : go('/demo/host'); }
  if ((m = path.match(/^\/demo\/host\/e\/([a-z0-9]{10})(?:\/(edit|lock|message|cancel|delete|remove|ticket|ask))?$/))) {
    const ev = bySlug(m[1]), act = m[2], home = `/demo/host/e/${m[1]}`; if (!ev) return missing();
    if (act === 'edit') return post ? then(home, 'kept') : show(V.editor({ ...ev, options: ev.final ? [ev.final] : ev.options }, { at: '/host', action: `/host/e/${ev.slug}/edit`, mail: true, others: true, editing: true, back: `/host/e/${ev.slug}` }), 'host', 'new', { open: false });
    if (!act) return show(V.manage(ev, s, ORIGIN, { at: '/host', plan: planFor(ev, s, { host: true }), msg, failed: [] }), 'host', 'host/e');
    if (!post) return go(home + (d ? `?d=${d}` : ''));
    if (act === 'lock') return ev.options.some((o) => o.id === +f.get('option')) ? then(home, 'locked', ['l' + ev.id, String(+f.get('option'))]) : go(home);
    if (act === 'ask') { const a = ev.asks.find((x) => x.id === +f.get('ask')), yes = f.get('say') === 'yes'; return a ? then(home, yes ? 'letin' : 'passed', ['a' + a.id, yes ? 'yes' : 'no']) : go(home); }
    const g = ev.guests.find((x) => x.id === +f.get('guest'));
    if (act === 'ticket') return g ? then(home, 'ticked', ['k' + g.id, f.get('on') ? 'y' : 'n']) : go(home);
    if (act === 'remove') return g ? then(home, 'removed', ['z' + g.id, 'y']) : go(home);
    if (act === 'cancel') return then(home, 'cancelled', ['c' + ev.id, 'y']);
    if (act === 'delete') return then('/demo/host', 'deleted', ['x' + ev.id, 'y']);
    return then(home, 'sent');
  }

  // Joining and settling stick. Anything typed doesn't, because it would have to go in the address.
  const planned = (ev, at, who) => { const a = f.get('do'), i = ev.items.find((x) => x.id === +f.get('item')), yes = { in: 'y', still: 'y', out: 'n' }[a], set = { settle: 'y', unsettle: 'n' }[a];
    if (a === 'drive' && /^[0-4]$/.test(f.get('hours'))) return then(at, 'ticked', [(who === 'host' ? 'g' : 'b') + ev.id, f.get('hours')]);
    if (a === 'help') return then(at, 'ticked', [(who === 'host' ? 'm' : 'n') + ev.id, f.get('on') ? 'y' : 'n']);
    if (a === 'seen') return then(at, 'ticked', ['u' + ev.id, 'y']); if (!i) return then(at, 'kept'); return yes ? then(at, 'ticked', [(who === 'host' ? 'h' : 'i') + i.id, yes]) : set && who === 'host' ? then(at, 'ticked', ['q' + i.id, set]) : then(at, 'kept'); };
  if ((m = path.match(/^\/demo\/host\/e\/([a-z0-9]{10})\/(plan|tell|costs)$/))) { const ev = bySlug(m[1]); return !ev || !(ev.details.trip || (m[2] === 'plan' && sharing(ev.details))) ? missing() : m[2] === 'costs' ? (post ? then(`/demo/host/e/${m[1]}/costs`, 'kept') : show(V.costsPage(ev, s, { at: '/host' }), 'host', 'host/costs')) : !post ? go(`/demo/host/e/${m[1]}`) : m[2] === 'tell' ? then(`/demo/host/e/${m[1]}`, 'sent') : planned(ev, `/demo/host/e/${m[1]}`, 'host'); }

  /* being a guest */
  const mine = (ev) => ev.guests.find((g) => g.id === ev.id * 100), fresh = evs.find((e) => e.id === 4 && !e.cancelled && !mine(e)), openEv = evs.find((e) => e.open && !e.cancelled && !mine(e) && !did.has(`a${e.id * 100 + 90}`));
  if (path === '/demo/guest') {
    const rows = evs.filter(mine).map((ev) => ({ ev, g: mine(ev) })), off = did.get('o') === 'n', follows = evs.some((e) => e.id === 6) && !did.has('f') ? [{ title: TEMPLATES.reading.name, token: 'x' }] : [];
    return show(V.mineList(rows, follows, { host: HOST, full: false, fresh: true, msg, open: off ? null : openEv ? [{ p: askView(openEv, s), id: openEv.id, ask: openEv.asks.find((a) => a.email === YOUR) }] : [] }), 'guest', 'guest',
      { intro: V.demoIntro(`You're ${YOU}, and this is everything you've been invited to. Everyone in here is made up.`, fresh && { href: `/demo/guest/i/${fresh.slug}${d ? `?d=${d}` : ''}`, text: `${HOST} just sent you something`, sub: 'This is what opens when a friend texts you a link.' }) });
  }
  if ((m = path.match(/^\/demo\/guest\/i\/([a-z0-9]{10})$/))) {
    const ev = bySlug(m[1]) || (m[1] === 'demo' && null); if (!ev) return missing(); const g = mine(ev), as = { ...ev, guests: ev.guests };
    if (post) {
      const b = fromForm(f), st = answer(b.status); if (ev.final && !st) return show(V.invitePage(publicView(as, s, ORIGIN, false), { action: `/e/${ev.slug}`, mail: true, keep: 30, quiet: true, values: b, error: "Pick whether you're in, a maybe, or can't make it." }), 'guest', 'guest/i', {}, 400);
      return then(`/demo/guest/e/${ev.id * 100}`, 'replied', ...(ev.final ? [['s' + ev.id * 100, st]] : [['s' + ev.id * 100, 'yes'], ...ev.options.map((o) => ['v' + o.id, answer(b.votes[o.id]) || 'no'])]));
    }
    if (g && !url.searchParams.has('new') && ev.id === 4) return go(`/demo/guest/e/${g.id}${d ? `?d=${d}` : ''}`);
    return show(V.invitePage(publicView(as, s, ORIGIN, false), { action: `/e/${ev.slug}`, mail: true, keep: 30, quiet: true }), 'guest', 'guest/i');
  }
  if ((m = path.match(/^\/demo\/guest\/e\/(\d{1,2})00(\/invite\.ics|\/plan)?$/))) {
    const ev = byId(m[1]), g = ev && mine(ev), at = `/demo/guest/e/${m[1]}00`; if (!g) return missing();
    if (m[2] === '/plan') return post ? planned(ev, at, 'guest') : go(at);
    if (m[2]) return ev.final ? calendar(ev, ORIGIN) : missing();
    if (post) { const b = fromForm(f), st = answer(b.status); return ev.final ? (st ? then(at, 'saved', ['s' + g.id, st]) : go(at)) : then(at, 'saved', ...ev.options.map((o) => ['v' + o.id, answer(b.votes[o.id]) || 'no'])); }
    return show(V.replyPage(publicView(ev, s, ORIGIN, g), replyView(g), { plan: planFor(ev, s, { g }), base: `/mine/e/${g.id}`, phone: true, slug: ev.slug, mail: true, msg, share: ev.shareable && !ev.over && !ev.cancelled && g.status !== 'no' ? `${ORIGIN}/e/${ev.slug}?from=jules` : '' }), 'guest', 'guest/e');
  }
  if (path === '/demo/guest/open') return post ? then('/demo/guest', f.get('on') ? 'openon' : 'openoff', ['o', f.get('on') ? 'y' : 'n']) : go('/demo/guest');
  if ((m = path.match(/^\/demo\/guest\/open\/(\d)(\/undo)?$/))) {
    const at = `/demo/guest/open/${m[1]}`, ev = byId(m[1]); if (!ev?.open) return missing(); if (mine(ev)) return go(`/demo/guest/e/${ev.id}00?d=${d}`); if (ev !== openEv) return go(`/demo/guest${d ? `?d=${d}` : ''}`);
    if (post) return then(at, m[2] ? 'undone' : 'asked', ['j', m[2] ? 'n' : 'y']);
    return show(V.askPage(askView(ev, s), { at: `/mine/open/${ev.id}`, ask: ev.asks.find((a) => a.email === YOUR), msg }), 'guest', 'guest/open');
  }
  // Buttons that would email somebody, or make a phone forget.
  if (path.startsWith('/demo/guest')) return post ? then('/demo/guest', 'mail') : go(`/demo/guest${d ? `?d=${d}` : ''}`);
  return missing();
}
