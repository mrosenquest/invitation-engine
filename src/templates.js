// Everything a host can pick instead of typing. Adding a line here is all it takes to add an option.
// Each option is stored as plain text, one per line, so older engines can still read it.
export const VIBES = ['Low-key', 'Quiet on purpose', 'Mostly silent', 'Talkative', 'Loud laughing', 'Competitive, kindly', 'Warm lamps', 'Sweatpants', 'Phones away', 'Slightly nerdy', 'Deeply nerdy', 'Home by 10'];

export const PICKS = {
  space: ['One big table.', 'A couch and one very good chair.', 'Couches, plural.', 'Floor cushions, if you\'re the type.', 'A backyard with a fire going.', 'Cozy. That means small.', 'Music low enough to talk over.', 'It runs cold. Bring a layer.'],
  flow: ['Drift in whenever.', 'We start on time, gently.', 'Food first, then the thing.', 'Straight to the thing.', "There's a break in the middle.", 'Quiet at first, talking after.', 'Winds down on its own.', "There's a hard stop, and I'll call it."],
  food: ['Snacks, the good kind.', 'Full dinner.', 'Pizza shows up at some point.', 'Jalapeño poppers. Not that kind of party.', "Potluck. Bring a thing or don't.", 'Something without meat.', 'Something vegan.', 'Something gluten-free.', 'Tea. So much tea.', 'Allergies? Put them in your note.', 'No food. Eat first.'],
  drinks: ['Sober night. No alcohol, no THC.', 'Good drinks without booze.', 'NA beer, the kind that tastes like beer.', 'Beer and wine.', 'THC drinks, clearly labeled.', 'Edibles, labeled and kept away from the snacks.', 'Alcohol, but no THC.', 'THC, but no alcohol.', 'Smoking stays outside.', "Poppers. Oh, so it's that kind of party.", 'Bring what you like to drink.', '21 and over.'],
  animals: ['A dog who will want to meet you.', 'A dog who needs a minute.', 'A cat who will ignore you.', 'A cat who will choose you.', 'They can go in another room. Just ask.', 'No animals.'],
  access: ['Bathroom on the main floor.', "Bathroom's upstairs.", 'No steps to get in.', 'A few steps up.', 'A full flight of stairs, no elevator.', "There's an elevator.", 'Wheelchairs fit, bathroom included.', 'A room to be alone in for a minute.'],
  bring: ['Just yourself.', 'Something to drink.', 'Something to share.', 'Slippers or thick socks.', "A friend who'd get it.", 'Nothing. I mean it.'],
  bike: ['Lock up out front.', 'Bikes can come inside.', "There's a bike share dock nearby."],
  car: ['Street parking is easy.', 'Street parking is a sport.', 'Permit zone. Ask me for a pass.', "There's a driveway."],
  door: ['Ring the bell.', "It's open, walk in.", "Text me, I'll come down.", 'My name is on the buzzer.', 'Side gate, then follow the noise.', 'Shoes off inside.'],
  home: ['Trains run all night.', "Check the last train, it's early.", 'Rides come fast here.', "I'll walk you to the train.", 'The couch is yours if you need it.'],
};
export const NOTES = ["I don't know anyone. Be nice.", 'I might be late.', "I'll leave early, nothing personal.", "I'll mostly listen.", "I don't drink.", "I don't eat meat.", "I'm allergic to cats.", "I'm bringing something.", 'I need a chair with a back.'];

// `d` starts ticked. `more` is offered as well, unticked, just for that kind of night.
export const TEMPLATES = {
  playtest: { name: 'Playtest night', line: "The games are broken. That's the point.", vibe: 'Low-key, slightly nerdy, home by 10', theme: 'fern', scene: 'cards', hours: 3, min: 4, rules: 'leave,listen,circle',
    about: "A few games that aren't finished yet. You play, I take notes, and nobody has to be good at it.",
    d: { space: ['One big table.'], flow: ['Rules get taught. Twice, if needed.', 'We play, then talk about what broke.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['Just yourself.'] }, more: { flow: ['Blunt feedback is a gift.', 'You can quit a game halfway.'], bring: ['A game of yours that needs breaking.'] } },
  games: { name: 'Board games, nothing serious', line: 'Short games, easy rules, low stakes.', vibe: 'Loud laughing, sweatpants', theme: 'marigold', scene: 'board', hours: 3, min: 3, rules: 'leave,late,listen',
    about: 'Come for one game or stay for five. Nothing longer than an hour, nothing with a rulebook you could prop a door open with.',
    d: { space: ['One big table.'], flow: ['Drift in whenever.', 'Someone always explains the rules.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['A game, if you have one itching.'] }, more: { flow: ['Sitting one out is fine.', 'Two tables, so you can switch.'] } },
  couples: { name: 'Couples game night', line: 'Two on two. Still speaking afterwards.', vibe: 'Competitive, kindly', theme: 'tomato', scene: 'pairs', hours: 3, min: 4, plus: 1, rules: 'late,bail',
    about: "Two-on-two board games. Bring the person you'd like to still be on good terms with tomorrow.",
    d: { flow: ["Teams swap halfway, for everyone's sake."], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.', 'Beer and wine.'], bring: ['The other half of your team.'] }, more: { flow: ['Nobody plays against their own partner.', 'Coming solo? You get matched up.'] } },
  kart: { name: 'Mario Kart night', line: 'Last place picks the next cup.', vibe: 'Loud laughing, sweatpants', theme: 'ink', scene: 'console', hours: 3, min: 4, rules: 'leave,late',
    about: 'Short rounds, controllers passed around. Last place picks the next cup.',
    d: { space: ['Couches, plural.'], flow: ['Four play, everyone else heckles.', 'Steering assist carries no shame.'], food: ['Pizza shows up at some point.'], drinks: ['Good drinks without booze.'], bring: ['A controller, if you have one.'] }, more: { flow: ['Beginners get the good controller.', "There's a bracket, for those who need one."] } },
  smash: { name: 'Smash Bros night', line: 'Winner stays on. Two rounds, tops.', vibe: 'Competitive, kindly', theme: 'lake', scene: 'console', hours: 3, min: 4, rules: 'leave,late',
    about: 'Winner stays on, two rounds at most, so nobody spends the night watching one person be good at it.',
    d: { space: ['Couches, plural.'], flow: ['Winner stays on. Two rounds, tops.', 'Items on.'], food: ['Pizza shows up at some point.'], drinks: ['Good drinks without booze.'], bring: ['A controller, if you have one.'] }, more: { flow: ['Items off, for the purists.', 'A second screen for beginners.'] } },
  draw: { name: 'Figure drawing', line: 'All levels, including none.', vibe: 'Quiet on purpose, warm lamps', theme: 'plum', scene: 'easels', hours: 2, min: 3, rules: 'late,circle,bail',
    about: 'Short poses, then long ones. All levels, including none. Nobody looks at your page unless you offer it.',
    d: { flow: ['Quick poses first, long ones after.', "There's a break in the middle.", 'No photos, of anyone.'], food: ['Tea. So much tea.'], bring: ['Paper and something to draw with.'] }, more: { flow: ['The model is clothed.', 'The model is nude.', 'We take turns posing, clothed. Opting out is fine.'], bring: ["Supplies are here if you don't have any."] } },
  book: { name: 'Book club', line: 'Read it, half-read it, come anyway.', vibe: 'Talkative, warm lamps', theme: 'tomato', scene: 'circle', hours: 2, min: 3, rules: 'listen,circle,bail',
    about: "One book, finished or not. We talk about it for a while and then we talk about everything else.",
    d: { space: ['A couch and one very good chair.'], flow: ["Didn't finish it? Come anyway.", 'An hour on the book, then it dissolves into snacks.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['The book, finished or not.'] }, more: { flow: ['Spoilers will happen.', 'Questions go out ahead, so you can think.', 'We pick the next one before you leave.'] } },
  language: { name: 'Language club', line: 'Speaking it badly, together.', vibe: 'Talkative, low-key', theme: 'marigold', scene: 'cafe', hours: 2, min: 3, rules: 'leave,late,listen',
    about: 'An evening of speaking it badly, together. Every level, and nobody corrects you unless you ask.',
    d: { flow: ['Small tables, two or three people each.', 'Topic cards, so nobody has to think of one.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['A phrase you like.'] }, more: { flow: ["There's a beginners' table.", 'English breaks every half hour.', 'Corrections only if you ask.'] } },
  movie: { name: 'Movie night', line: 'Two hours of not having to talk.', vibe: 'Mostly silent, phones away', theme: 'ink', scene: 'film', hours: 3, min: 2, rules: 'leave,quiet',
    about: "One film, lights down, no talking required. That's the beauty of it.",
    d: { space: ['Couches, plural.'], flow: ['The film starts half an hour after doors.', 'Subtitles on.'], food: ['Popcorn, obviously.'], drinks: ['Good drinks without booze.'], bring: ['Slippers or thick socks.'] }, more: { flow: ['Talking after, if you want to.', 'We vote on the film first.'] } },
  craft: { name: 'Bring your own project', line: 'Hands busy, conversation optional.', vibe: 'Low-key, quiet on purpose', theme: 'lake', scene: 'craft', hours: 3, min: 2, rules: 'leave,late,listen',
    about: 'Knitting, mending, miniatures, that thing you started in March. Hands busy, conversation optional.',
    d: { space: ['One big table.'], flow: ['Drift in whenever.', 'Talk if you feel like it.'], food: ['Tea. So much tea.'], bring: ["Whatever you're working on."] }, more: { flow: ['Show it off at the end, or hide it.'], bring: ['Scraps and spares to swap.'] } },
  reading: { name: 'Silent reading party', line: 'We read. Then we go home.', vibe: 'Mostly silent, phones away', theme: 'fern', scene: 'reading', hours: 2, min: 2, rules: 'leave,quiet,circle',
    about: "Everyone reads their own book in the same room, and then we go home. It's wonderful.",
    d: { space: ['A couch and one very good chair.'], flow: ['An hour of quiet, then talking if you like.'], food: ['Tea. So much tea.'], bring: ["Whatever you're reading."] }, more: { space: ['Enough lamps for everyone.'], bring: ['A book to give away.'] } },
  soup: { name: 'Soup night', line: 'Dinner with the stakes taken out.', vibe: 'Low-key, warm lamps', theme: 'tomato', scene: 'dinner', hours: 2.5, min: 3, rules: 'leave,late,bail',
    about: 'A big pot of something, and bread. Dinner with the stakes taken out.',
    d: { space: ['One big table.'], flow: ['Soup is ready the whole time. Arrive whenever.'], food: ['Full dinner.', 'Something without meat.'], drinks: ['Good drinks without booze.'], bring: ['Just yourself.'] }, more: { food: ['Two soups, one of them vegan.'], bring: ['Bread, if you pass some.'] } },
};
export const SCENES = [['cards', 'Card table'], ['board', 'Board game'], ['pairs', 'Two small tables'], ['console', 'Screen and controllers'], ['film', 'Screen, lights down'], ['easels', 'Easels'], ['circle', 'Chairs in a circle'], ['cafe', 'Café tables'], ['craft', 'Work table'], ['reading', 'Scattered chairs'], ['dinner', 'Dinner table']];
const lines = (a) => (a || []).join('\n');
export function fromTemplate(key) {
  const t = TEMPLATES[key]; if (!t) return null;
  return { title: t.name, vibe: t.vibe, description: t.about, theme: t.theme, hours: t.hours, min_people: t.min, plus_ones: t.plus || 0, show_names: 1, more: t.more, t: key,
    details: { ...Object.fromEntries(Object.entries(t.d).map(([k, v]) => [k, lines(v)])), rules: t.rules, scene: t.scene } };
}
// Splits saved text back into the options that were ticked and whatever was typed.
export function split(text, options, sep = '\n') {
  const by = new Map(options.map((o) => [o.toLowerCase(), o])), on = new Set(); let rest = String(text || '');
  if (sep === '\n') rest = rest.split('\n').filter((l) => { const o = by.get(l.trim().toLowerCase()); if (o) on.add(o); return !o; }).join('\n').trim();
  else { // Vibes are one line, and an option can hold a comma itself, so match longest first.
    for (const o of [...options].sort((a, b) => b.length - a.length)) { const m = `, ${rest.toLowerCase()}, `.indexOf(`, ${o.toLowerCase()}, `); if (m >= 0) { on.add(o); rest = `${rest.slice(0, m).replace(/, $/, '')}, ${rest.slice(m + o.length + 2)}`.replace(/^, |, $/g, ''); } }
  }
  return { on, rest };
}
export const join = (picked, typed, sep = '\n') => {
  const all = [...new Set([...picked, typed].map((x) => String(x || '').trim()).filter(Boolean))];
  return sep === '\n' ? all.join('\n') : all.map((x, i) => i ? x[0].toLowerCase() + x.slice(1) : x).join(', ');
};
