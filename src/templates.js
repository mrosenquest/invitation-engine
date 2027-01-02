import { plain } from './punctuation.js';
// Everything a host can pick instead of typing. Adding a line here is all it takes to add an option.
// Each option is stored as plain text, one per line, so older engines can still read it.
export const VIBES = ['Low-key', 'Quiet on purpose', 'Mostly silent', 'Talkative', 'Loud laughing', 'Competitive, kindly', 'Warm lamps', 'Sweatpants', 'Phones away', 'Slightly nerdy', 'Deeply nerdy', 'Home by 10', 'Loud, but nobody has to talk', 'Outdoorsy, within reason'];

export const PICKS = {
  space: ['One big table.', 'A couch and one very good chair.', 'Couches, plural.', 'Floor cushions, if you\'re the type.', 'A backyard with a fire going.', 'Cozy. That means small.', 'Music low enough to talk over.', 'It runs cold. Bring a layer.'],
  flow: ['Drift in whenever.', 'We start on time, gently.', 'Food first, then the thing.', 'Straight to the thing.', "There's a break in the middle.", 'Quiet at first, talking after.', 'Winds down on its own.', "There's a hard stop, and I'll call it."],
  food: ['Snacks, the good kind.', 'Full dinner.', 'Pizza shows up at some point.', "Potluck. Bring a thing or don't.", 'Something without meat.', 'Something vegan.', 'Something gluten-free.', 'Tea. So much tea.', 'Allergies? Put them in your note.', 'No food. Eat first.'],
  drinks: ['Sober night. No alcohol, no THC.', 'Good drinks without booze.', 'NA beer, the kind that tastes like beer.', 'Beer and wine.', 'THC drinks, clearly labeled.', 'Edibles, labeled and kept away from the snacks.', 'Alcohol, but no THC.', 'THC, but no alcohol.', 'Smoking stays outside.', 'Bring what you like to drink.', '21 and over.'],
  animals: ['A dog who will want to meet you.', 'A dog who needs a minute.', 'A cat.', 'A cat who will ignore you.', 'A cat who will choose you.', 'They can go in another room. Just ask.', 'No animals.'],
  access: ['Bathroom on the main floor.', "Bathroom's upstairs.", 'No steps to get in.', 'A few steps up.', 'A full flight of stairs, no elevator.', "There's an elevator.", 'Wheelchairs fit, bathroom included.', 'A room to be alone in for a minute.'],
  bring: ['Just yourself.', 'Something to drink.', 'Something to share.', 'Slippers or thick socks.', "A friend who'd enjoy it.", 'Nothing. Just come.'],
  bike: ['Lock up out front.', 'Bikes can come inside.', "There's a bike share dock nearby."],
  car: ['Street parking is easy.', 'Street parking is a sport.', 'Permit zone. Ask me for a pass.', "There's a driveway."],
  door: ['Ring the bell.', "It's open, walk in.", "Text me, I'll come down.", 'My name is on the buzzer.', 'Side gate, then follow the noise.', 'Shoes off inside.'],
  home: ['Trains run all night.', "Check the last train, it's early.", 'Rides come fast here.', "I'll walk you to the train.", 'The couch is yours if you need it.'],
};
// The same questions, answered for going out.
const OUT = {
  space: ['Loud. Earplugs are normal.', 'Quiet enough to talk.', 'Dark, with seats.', 'Standing the whole time.', 'Outside, whatever the weather does.', 'Crowded, but we can hang at the edges.', "There's room to step out for air.", 'It runs cold. Bring a layer.'],
  flow: ['We meet outside and go in together.', 'Go in whenever. Find me inside.', "There's an intermission.", 'No talking during, plenty after.', 'We stop when the first person is tired.', 'You can leave partway through.', "There's a hard stop, and I'll call it."],
  food: ['Eat before you come.', 'We eat first, then go.', 'We eat after.', "There's food there.", 'Separate checks.', 'Something without meat on the menu.', 'Something vegan on the menu.', 'Something gluten-free on the menu.', 'Outside snacks are allowed.', 'Allergies? Put them in your note.'],
  drinks: ['Sober plan. No alcohol, no THC.', "There's a bar, with good options without booze.", "There's a bar, and it's easy to skip.", 'No bar.', 'THC drinks on the menu.', 'No THC, please.', '21 and over. Bring ID.', 'All ages.'],
  access: ['No steps to get in.', "There's an elevator.", 'Stairs, and no way around them.', 'Wheelchair seating. Tell me and we\'ll sit there too.', 'A lot of standing.', 'A lot of walking.', 'Places to sit along the way.', 'Bathrooms are easy to find.', 'Bathrooms are far. Plan ahead.'],
  bring: ['Just yourself.', 'Your ticket, on your phone.', 'ID.', 'Earplugs.', 'A layer.', 'Comfortable shoes.', 'Water.', 'Small bag only, they check.', 'Cash.'],
  meet: ['Out front, fifteen minutes before.', "Inside, by the entrance.", "I'll text you where I'm standing.", "I'll be early, so you won't stand there alone.", 'We can ride over together.', "Running late? Go in, I'll find you."],
  after: ['Food nearby, for anyone with words left.', 'One quiet drink, or a tea.', 'Dessert. Not negotiable.', 'We walk back to the train together.', 'Straight home. Bed.'],
  bike: PICKS.bike.filter((x) => !/inside/.test(x)), car: ['Parking costs extra there.', 'Street parking is a sport.', "There's a lot.", 'I have room in my car.'],
  home: ['Trains run all night.', "Check the last train, it's early.", 'Rides get pricey right after. Wait ten minutes.', "I'll walk you to the train."],
};
export const TIX = ["Can't swing the price? Tell me quietly.", 'General admission, so no assigned seats.', 'Assigned seats. Tell me first and we\'ll sit together.', 'The cheap seats are fine seats.', 'The site adds fees at the end.', 'No refunds.', 'Refunds are easy.', "It'll probably sell out.", "It won't sell out. Take your time.", 'Free if you\'re a member.'];
// Some answers only make sense at certain outings, named here by what's in the middle of the map. Anything not listed is
// offered everywhere. Leave access and allergies off this list: those are always worth offering.
const SHOWS = 'stage rows', TICKETED = 'stage rows gallery diamond stalls lanes', NOT_A_MEAL = 'stage rows gallery gogo diamond trail stalls lanes board';
export const ONLY = {
  "There's an intermission.": SHOWS, 'No talking during, plenty after.': SHOWS, 'Earplugs.': 'stage gogo', 'Loud. Earplugs are normal.': 'stage gogo', 'Your ticket, on your phone.': 'stage rows gallery diamond stalls',
  'Dark, with seats.': 'stage rows gogo', 'Standing the whole time.': 'stage gallery gogo stalls', 'Outside, whatever the weather does.': 'stage rows diamond trail stalls dinner', 'Crowded, but we can hang at the edges.': 'stage gallery gogo stalls diamond', 'Small bag only, they check.': 'stage rows gallery diamond',
  'Eat before you come.': NOT_A_MEAL, 'We eat first, then go.': NOT_A_MEAL, 'We eat after.': NOT_A_MEAL, "There's food there.": NOT_A_MEAL, 'Outside snacks are allowed.': NOT_A_MEAL, 'Food nearby, for anyone with words left.': NOT_A_MEAL,
  'General admission, so no assigned seats.': 'stage rows diamond', "Assigned seats. Tell me first and we'll sit together.": 'stage rows diamond', 'The cheap seats are fine seats.': 'stage rows diamond', 'The site adds fees at the end.': TICKETED, 'No refunds.': TICKETED, 'Refunds are easy.': TICKETED, "It'll probably sell out.": TICKETED, "It won't sell out. Take your time.": TICKETED, "Free if you're a member.": TICKETED,
};
// An answer that's already been picked is always offered back, wherever it came from.
export const suits = (options, scene, saved = '') => options.filter((o) => !scene || !ONLY[o] || ONLY[o].split(' ').includes(scene) || plain(saved).split('\n').includes(o));
export const picksFor = (k, out) => (out && OUT[k]) || PICKS[k];
export const NOTES_OUT = ["I don't know many people. Intros welcome.", "I'll meet you inside.", 'Can we ride over together?', "I'll skip the part after.", "I might head out early.", 'I need an aisle seat.', "I'll mostly listen.", "I don't drink.", "I don't eat meat."];
export const NOTES = ["I don't know many people. Intros welcome.", 'I might be late.', "I might head out early.", "I'll mostly listen.", "I don't drink.", "I don't eat meat.", "I'm allergic to cats.", "I'm bringing something.", 'I need a chair with a back.'];
// Trips get their own, by what kind it is. The first four show before anything is opened, so the most useful go first.
const HELLO = "I don't know many people. Intros welcome.", EATS = ["I don't drink.", "I don't eat meat."];
export const NOTES_TRIP = {
  day: [HELLO, 'I could use a ride.', 'I might need to head back early.', 'I get carsick.', "I'll mostly listen.", ...EATS],
  road: [HELLO, 'I get carsick.', 'I need regular stops.', 'I need a real bed.', "I'll want some quiet time.", 'I snore.', ...EATS],
  stay: [HELLO, "I'll get there late the first day.", 'I need a real bed.', "I'll want some quiet time.", 'I might head home early.', 'I snore.', ...EATS],
  camp: ['I can bring camping gear.', 'I might need to borrow some gear.', "I'll get there late the first day.", 'I need a real bed.', HELLO, "I've never camped before.", "I'll want some quiet time.", 'I might head home early.', 'I snore.', ...EATS],
};
// True of a person wherever they go, so a guest can keep these on their own phone. The rest are about one night.
export const STANDING = [HELLO, "I don't drink.", "I don't eat meat.", "I'm allergic to cats.", 'I need a chair with a back.', 'I get carsick.', 'I need regular stops.', 'I need a real bed.', 'I snore.', "I'll mostly listen."];
export const notesFor = (d = {}) => !d.out ? NOTES : d.trip ? NOTES_TRIP[d.scene === 'camp' ? 'camp' : d.trip] || NOTES_TRIP.stay : NOTES_OUT;

// `d` starts ticked. `more` is offered as well, unticked, just for that kind of night.
export const TEMPLATES = {
  patio: { name: 'Patio party', line: 'Fresh air, cold drinks, nowhere to be.', vibe: 'Low-key, talkative', theme: 'lake', scene: 'patio', hours: 4, min: 0, plus: 1, rules: 'leave,listen',
    about: "A few hours outside, with snacks and no agenda. Wander in, find a chair, and stay as long as it's good.",
    d: { space: ['Outside, with indoors close by.'], flow: ['Drift in whenever.'], food: ['Something off the grill.', 'Something without meat.'], drinks: ['Good drinks without booze.', 'Bring what you like to drink.'], bring: ['A layer, for when the sun goes.'] }, more: { space: ["There's shade, for those of us who burn.", 'String lights once it gets dark.', "There's a fire pit."], flow: ['Rain moves it inside.', "Rain calls it off. I'll tell you that morning.", 'Lawn games, strictly optional.'], bring: ['A folding chair.', 'Bug spray.', 'Something for the grill.'] } },
  games: { name: 'Board games, nothing serious', line: 'Short games, easy rules, low stakes.', also: ['tabletest', "Testing a game that isn't finished?", 'Start from that instead'], vibe: 'Loud laughing, sweatpants', theme: 'marigold', scene: 'board', hours: 3, min: 3, rules: 'leave,listen',
    about: 'Come for one game or stay for five. Nothing longer than an hour, nothing with a rulebook you could prop a door open with.',
    d: { space: ['One big table.'], flow: ['Drift in whenever.', 'Someone always explains the rules.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['A game, if you have one itching.'] }, more: { flow: ['Sitting one out is fine.', 'Two tables, so you can switch.'] } },
  tabletest: { of: 'games', name: 'Game test night', line: "The rules are broken. That's the point.", vibe: 'Low-key, slightly nerdy, home by 10', theme: 'fern', scene: 'cards', hours: 3, min: 3, rules: 'leave,listen,circle',
    about: "A game that isn't finished yet. You play, I take notes, and nobody has to be good at it.",
    d: { space: ['One big table.'], flow: ['Rules get taught. Twice, if needed.', 'We play, then talk about what broke.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['Just yourself.'] }, more: { flow: ['Honest feedback is a gift.', 'You can quit a game halfway.', 'The pieces are paper, and the rules may change midway.'], bring: ['A game of yours that needs breaking.'] } },
  couples: { name: 'Couples game night', line: 'Two on two. Bring your favorite teammate.', vibe: 'Competitive, kindly', theme: 'tomato', scene: 'pairs', hours: 3, min: 4, plus: 1, rules: 'late,bail',
    about: "Two-on-two board games, with plenty of laughing in between.",
    d: { flow: ['Teams swap halfway, so everyone mixes.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.', 'Beer and wine.'], bring: ['The other half of your team.'] }, more: { flow: ['Nobody plays against their own partner.', 'Coming solo? You get matched up.'] } },
  video: { name: 'Video game night', line: 'Mario Kart, Smash Bros, whatever gets plugged in.', also: ['playtest', "Testing a game that isn't finished?", 'Start from that instead'], vibe: 'Loud laughing, sweatpants', theme: 'ink', scene: 'console', gear: 'yes', hours: 3, min: 4, rules: 'leave,late',
    about: "Short rounds, controllers passed around, and everyone gets a turn.",
    d: { space: ['Couches, plural.'], flow: ['Last place picks the next one.', 'Watching is a real way to play.', 'Steering assist carries no shame.'], food: ['Pizza shows up at some point.'], drinks: ['Good drinks without booze.'], bring: ['A controller, if you have one.'] }, more: { flow: ['Winner stays on. Two rounds, tops.', 'Beginners get the good controller.', "There's a bracket, for those who need one.", 'Items on.', 'Items off, for the purists.', 'A second screen for beginners.'], bring: ['A console, if yours travels.', 'A game we should all try.'] } },
  // A variant: offered from inside another kind of night, and not on the front shelf.
  playtest: { of: 'video', name: 'Game test night', line: "The game is broken. That's the point.", vibe: 'Low-key, slightly nerdy, home by 10', theme: 'ink', scene: 'console', gear: 'no', hours: 3, min: 3, rules: 'leave,circle',
    about: "A game that isn't finished yet. You play, I take notes, and nobody has to be good at it.",
    d: { space: ['Couches, plural.'], flow: ['You get shown how it works. Twice, if needed.', 'We play, then talk about what broke.', 'Watching is a real way to play.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['Just yourself.'] }, more: { flow: ['Honest feedback is a gift.', 'You can quit a game halfway.', "I'd like to record the screen. Never you."], bring: ['A game of yours that needs breaking.'] } },
  draw: { name: 'Figure drawing', line: 'All levels, including none.', vibe: 'Quiet on purpose, warm lamps', theme: 'plum', scene: 'easels', hours: 2, min: 3, rules: 'late,circle,bail',
    about: 'Short poses, then long ones. All levels, including none. Share your page if you feel like it.',
    d: { flow: ['Quick poses first, long ones after.', "There's a break in the middle.", 'No photos, of anyone.', "Please respect the model's boundaries."], food: ['Tea. So much tea.'], bring: ['Paper and something to draw with.'] }, more: { flow: ['The model is clothed.', 'The model is nude.', 'We take turns posing, clothed. Opting out is fine.'], bring: ["Supplies are here if you don't have any."] } },
  book: { name: 'Book club', line: 'Read it, half-read it, come anyway.', vibe: 'Talkative, warm lamps', theme: 'tomato', scene: 'circle', hours: 2, min: 3, rules: 'listen,circle,bail',
    about: "One book. We talk about it for a while and then we talk about everything else.",
    d: { space: ['A couch and one very good chair.'], flow: ["Didn't finish it? Come anyway.", 'An hour on the book, then it dissolves into snacks.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['The book.'] }, more: { flow: ['Spoilers will happen.', 'Questions go out ahead, so you can think.', 'We pick the next one before you leave.'] } },
  language: { name: 'Language club', line: 'Speaking it badly, together.', vibe: 'Talkative, low-key', theme: 'marigold', scene: 'cafe', hours: 2, min: 3, rules: 'leave,late,listen',
    about: 'An evening of speaking it badly, together. Every level, and nobody corrects you unless you ask.',
    d: { flow: ['Small tables, two or three people each.', 'Topic cards, so nobody has to think of one.'], food: ['Snacks, the good kind.'], drinks: ['Good drinks without booze.'], bring: ['A phrase you like.'] }, more: { flow: ["There's a beginners' table.", 'English breaks every half hour.', 'Corrections only if you ask.'] } },
  movie: { name: 'Movie night', line: 'Two hours of not having to talk.', vibe: 'Mostly silent, phones away', theme: 'ink', scene: 'film', hours: 3, min: 2, rules: 'leave,quiet',
    about: "One film, lights down, no talking required. That's the beauty of it.",
    d: { space: ['Couches, plural.'], flow: ['The film starts half an hour after doors.', 'Subtitles on.'], food: ['Popcorn, obviously.'], drinks: ['Good drinks without booze.'], bring: ['Slippers or thick socks.'] }, more: { flow: ['Talking after, if you want to.', 'We vote on the film first.'] } },
  craft: { name: 'Bring your own project', line: 'Hands busy, conversation optional.', vibe: 'Low-key, quiet on purpose', theme: 'lake', scene: 'craft', hours: 3, min: 2, rules: 'leave',
    about: 'Knitting, mending, miniatures, that thing you started in March. Hands busy, conversation optional.',
    d: { space: ['One big table.'], flow: ['Drift in whenever.'], food: ['Tea. So much tea.'], bring: ["Whatever you're working on."] }, more: { flow: ['Talk if you feel like it.', 'Show it off at the end, or hide it.'], bring: ['Scraps and spares to swap.'] } },
  reading: { name: 'Silent reading party', line: 'We read. Then we go home.', vibe: 'Mostly silent, phones away', theme: 'fern', scene: 'reading', hours: 2, min: 2, rules: 'leave,quiet,circle',
    about: "Everyone reads their own book in the same room, and then we go home. It's wonderful.",
    d: { space: ['A couch and one very good chair.'], flow: ['An hour of quiet, then talking if you like.'], food: ['Tea. So much tea.'], bring: ["Whatever you're reading."] }, more: { space: ['Enough lamps for everyone.'], bring: ['A book to give away.'] } },
  supper: { name: 'Dinner at my place', line: 'I cook. You sit down.', vibe: 'Talkative, warm lamps', theme: 'plum', scene: 'dinner', hours: 3, min: 2, rules: 'leave,listen,bail',
    about: 'Dinner at a real table, with no dress code. Come hungry.',
    d: { space: ['One big table.'], flow: ['We eat about half an hour in.'], food: ['Full dinner.', 'Allergies? Put them in your note.'], drinks: ['Good drinks without booze.'], bring: ['Just yourself.'] }, more: { flow: ['Company in the kitchen is welcome.', "Nobody's allowed to do the dishes."], food: ['Takeout, on real plates.', 'Dessert, too.'], bring: ['Dessert, if you feel like it.'] } },
  soup: { name: 'Soup night', line: 'Potluck, takeout, whatever. Low effort, high comfort.', vibe: 'Low-key, warm lamps', theme: 'tomato', scene: 'dinner', hours: 2.5, min: 3, rules: 'leave,bail',
    about: "Soup, potluck, takeout, whatever's easiest. Low effort, high comfort.",
    d: { space: ['One big table.'], flow: ["Food's out the whole time. Arrive whenever."], food: ['Something warm, in a bowl.', 'Something without meat.'], drinks: ['Good drinks without booze.'], bring: ['Just yourself.'] }, more: { food: ['One big pot of soup.', "Potluck. Bring a thing or don't.", 'Takeout, on real plates.'], bring: ['Bread, if you pass some.'] } },
  // Going out. Same promises, somebody else's chairs.
  concert: { out: 1, name: 'A show', line: 'Live music, earplugs, a spot near the back.', vibe: 'Loud, but nobody has to talk', theme: 'ink', scene: 'stage', hours: 3, min: 2, rules: 'leave,wander,cost', tickets: 'own',
    about: "A band I like. We'll stand near the back, where the sound is good and it's easy to step out.",
    d: { space: ['Loud. Earplugs are normal.'], flow: ['We meet outside and go in together.'], bring: ['Your ticket, on your phone.', 'Earplugs.'], meet: ["I'll be early, so you won't stand there alone."] }, more: { flow: ['We skip the opener.', 'We catch the opener.'], bring: ['I have spare earplugs.'] } },
  theater: { out: 1, name: 'Theater or comedy', line: 'Sit in the dark. Let them do the talking.', vibe: 'Mostly silent, phones away', theme: 'tomato', scene: 'rows', hours: 2.5, min: 2, rules: 'cost', tickets: 'buy',
    about: "Good seats, a few rows back, so you can just watch.",
    d: { space: ['Dark, with seats.'], flow: ['We meet outside and go in together.', "There's an intermission."], bring: ['A layer.'], meet: ['Out front, fifteen minutes before.'] }, more: { flow: ['No crowd work, I checked.', 'Latecomers wait in the lobby, so aim early.'] } },
  cinema: { out: 1, name: 'At the movies', line: 'Two hours of company, no conversation.', vibe: 'Mostly silent, phones away', theme: 'plum', scene: 'rows', hours: 3, min: 2, rules: 'leave,cost', tickets: 'own',
    about: "One film, big screen. Sit with us or sit where you like to sit. We'll talk after, or we won't.",
    d: { space: ['Dark, with seats.'], flow: ['Go in whenever. Find me inside.', 'No talking during, plenty after.'], food: ['Popcorn, obviously.'], bring: ['A layer.'], meet: ["Running late? Go in, I'll find you."] }, more: { flow: ['There are twenty minutes of trailers.', 'Open captions.'] } },
  museum: { out: 1, name: 'Museum, slowly', line: 'Look at things. Read every little sign.', vibe: 'Quiet on purpose, slightly nerdy', theme: 'lake', scene: 'gallery', hours: 2, min: 2, rules: 'leave,cost', tickets: 'book',
    about: "A couple of rooms, not the whole building. Split up, read every sign, and meet at the café to report back.",
    d: { space: ['Quiet enough to talk.'], flow: ['We split up and meet at the café.', 'We stop when the first person is tired.'], bring: ['Comfortable shoes.'], access: ['Places to sit along the way.'], meet: ['Inside, by the entrance.'] }, more: { flow: ['We each pick one thing to show the others.', 'Gift shop is part of it.'] } },
  gogo: { out: 1, name: 'Figure drawing at a go-go bar', line: 'Oddly specific. Please tip the model.', vibe: 'Loud, but nobody has to talk', theme: 'ink', scene: 'gogo', hours: 2, min: 3, rules: 'leave,after,cost,dry',
    about: "One dancer will model for the group. A few 5-minute poses, a few 10-minute poses, and a final 25-minute pose with some breaks in between. Please buy a drink and tip the model.",
    d: { space: ['A hole-in-the-wall gay bar. Dim, and slightly sticky.'], flow: ['All levels, including none.', 'The model wears very little.', 'No photos, of anyone.', "Please respect the model's boundaries."], drinks: ["There's a bar, with good options without booze.", '21 and over. Bring ID.'], bring: ['A small sketchbook and a pencil.', 'Small bills, for tips.'], meet: ["I'll be early, so you won't stand there alone."], after: ['Food nearby, for anyone with words left.'] },
    more: { space: ['We have a corner to ourselves.'], flow: ['The model is nude.', 'We start early, before it fills up.', 'Stay after and watch the show.', 'Share your page if you feel like it.'], bring: ['I have spare pencils and paper.', "A clip light, if you can't draw in the dark."] } },
  ballgame: { out: 1, name: 'A ballgame', line: 'Three hours of sitting outside, with snacks.', vibe: 'Low-key, talkative', theme: 'fern', scene: 'diamond', hours: 4, min: 2, rules: 'leave,wander,cost', tickets: 'buy',
    about: "You don't have to know the rules, or care who wins. It's mostly sitting outside with a pretzel.",
    d: { space: ['Outside, whatever the weather does.'], flow: ['Someone always explains the rules.'], food: ["There's food there."], bring: ['A layer.', 'Small bag only, they check.'], meet: ["I'll text you where I'm standing."] }, more: { space: ['Seats in the shade.'], flow: ['We leave before the crowd does.'] } },
  gamecafe: { out: 1, name: 'Board game café', line: "Someone else's games. Someone else's dishes.", vibe: 'Loud laughing, low-key', theme: 'marigold', scene: 'board', hours: 3, min: 3, rules: 'leave,listen,circle,cost',
    about: "A table, a wall of games, and staff who explain the rules so none of us have to.",
    d: { space: ['Quiet enough to talk.'], flow: ['Go in whenever. Find me inside.', 'Short games first.'], food: ["There's food there.", 'Separate checks.'], bring: ['Just yourself.'], meet: ['The table is under my name.'] }, more: { flow: ['We have the table for three hours.'] } },
  dinner: { out: 1, name: 'A meal out', line: 'Breakfast, lunch or dinner, away from the speaker.', vibe: 'Talkative, low-key', theme: 'tomato', scene: 'dinner', hours: 2, min: 2, rules: 'listen,circle,cost',
    about: "Brunch, lunch, dinner, or pie at four in the afternoon. A small table somewhere we can hear each other. The menu's worth a look ahead of time, if you're someone who likes to decide early.",
    d: { space: ['Quiet enough to talk.'], flow: ["There's a reservation, so we can walk right in."], food: ['Separate checks.', 'Something without meat on the menu.'], bring: ['Just yourself.'], meet: ['The table is under my name.'] }, more: { flow: ['We order a lot and share.', 'Everyone orders their own.'], food: ['Prix fixe: a set menu at a set price.', 'Small plates, meant for sharing.', 'Order at the counter, then find a table.', 'Cash only.', 'The tip is already included.', 'They need the table back at a set time.', 'They charge for no-shows, so tell me if plans change.'] } },
  walk: { out: 1, name: 'A walk somewhere green', line: "Side by side, at an easy pace.", vibe: 'Quiet on purpose, low-key', theme: 'fern', scene: 'trail', hours: 2, min: 2, rules: 'leave,wander',
    about: "An easy walk with trees in it. Conversation comes and goes, and nobody minds when it goes.",
    d: { space: ['Outside, whatever the weather does.'], flow: ['The slowest person sets the pace.', 'We turn back whenever.'], bring: ['Comfortable shoes.', 'Water.'], meet: ["I'll be early, so you won't stand there alone."] }, more: { flow: ['Flat the whole way.', 'One real hill.', 'Dogs are welcome.', 'Heavy rain moves it to a café.'] } },
  market: { out: 1, name: 'Market or fair', line: 'Browse, snack, leave with a candle.', vibe: 'Low-key, home by 10', theme: 'marigold', scene: 'stalls', hours: 2, min: 2, rules: 'leave,listen,cost', tickets: 'door',
    about: "Stalls, snacks, and things nobody needs. We do a lap together and then everyone's free to drift.",
    d: { space: ['Crowded, but we can hang at the edges.'], flow: ['One lap together, then drift.'], food: ["There's food there."], bring: ['Cash.', 'Comfortable shoes.'], meet: ["I'll text you where I'm standing."] }, more: { flow: ['We go early, before the crowd.'], bring: ['A bag for the things you swore you wouldn\'t buy.'] } },
  bowling: { out: 1, name: 'Bowling', line: 'Bumpers are available to everyone.', vibe: 'Loud laughing, competitive, kindly', theme: 'lake', scene: 'lanes', hours: 2, min: 4, rules: 'leave,listen,cost',
    about: "Two games, borrowed shoes. Being bad at it is the traditional way to play.",
    d: { space: ['Loud, in a cheerful way.'], flow: ['Two games, then we see.', 'Bumpers up, if you want them.'], food: ["There's food there."], bring: ['Socks.'], meet: ['Inside, by the entrance.'] }, more: { flow: ["Keeping score is fine. So is not."] } },
  // Trips. `plan` is what's on the plan to begin with: a kind from src/trips.js, and what it says.
  daytrip: { out: 1, trip: 'day', name: 'A day trip', line: 'Gone by nine, home in your own bed.', vibe: 'Low-key, talkative', theme: 'marigold', scene: 'van', hours: 10, min: 2, rules: 'leave,wander,cost,bail',
    about: "Somewhere close enough to be back by bedtime. One or two good things, a proper lunch, and nobody running from sight to sight.",
    plan: [['do', 'A proper lunch'], ['job', 'Snacks for the ride'], ['job', 'The playlist']],
    d: { flow: ['One or two good things, not six.', 'Home the same night.'], access: ['Places to sit along the way.'], bring: ['Comfortable shoes.', 'Water.', 'A layer.'], meet: ["I'll be early, so you won't stand there alone."] }, more: { flow: ['We take the train, so nobody has to drive.', 'We stop whenever somebody needs to.'], bring: ['Something for the drive.'], food: ['We stop for lunch.'] } },
  roadtrip: { out: 1, trip: 'road', name: 'A road trip', line: 'The stops are the point.', vibe: 'Talkative, slightly nerdy', theme: 'tomato', scene: 'van', hours: 10, min: 2, rules: 'leave,wander,cost',
    about: "A few days, a car or two, and a loose idea of the direction. We'll stop for the odd museum and the good pie.",
    plan: [['job', 'Book somewhere to sleep'], ['job', 'Snacks for the ride'], ['job', 'The playlist'], ['job', 'First aid kit']],
    d: { space: ['Quiet in the car is normal.'], flow: ['We stop whenever somebody needs to.', 'Nobody drives tired. We swap, or we stop.'], bring: ['One bag each.', 'A layer.', 'Chargers.', 'Any medication you need, and a day extra.'] }, more: { space: ['Everyone gets a turn by the window.'], flow: ["Back roads where there's time.", 'No more than four hours of driving a day.'], access: ['Lots of sitting, with stops to stretch.'], food: ['Groceries for some of it, diners for the rest.'] } },
  getaway: { out: 1, trip: 'stay', name: 'A few days away', line: 'A new city, at the speed of a nap.', vibe: 'Low-key, outdoorsy, within reason', theme: 'lake', scene: 'town', hours: 10, min: 2, rules: 'leave,listen,cost',
    about: "A few days somewhere that isn't here. There's a plan, most of it's optional, and an afternoon alone with a book counts as seeing the place.",
    plan: [['job', 'Book the place to stay'], ['do', 'One good dinner together'], ['do', 'An afternoon with nothing planned']],
    d: { space: ['Time alone is built in.'], flow: ['One thing together each day. The rest is yours.', "Get there however suits you. We'll meet at the place."], bring: ['ID.', 'Comfortable shoes.', 'Chargers.', 'Any medication you need, and a day extra.'] }, more: { space: ['Everyone gets a door that closes.', 'Some of us will be sharing a room.'], flow: ['Slow mornings.'], access: ['A lot of walking, with transit as a backup.'], bring: ['A passport. Check the date on it.'], food: ["We cook some nights and go out on others."] } },
  cabin: { out: 1, trip: 'stay', style: 'roles', name: 'A cabin or a campsite', line: 'Trees, a fire, bad phone signal.', vibe: 'Quiet on purpose, outdoorsy, within reason', theme: 'fern', scene: 'camp', hours: 10, min: 2, rules: 'leave,wander,cost',
    about: "A couple of nights somewhere with more trees than people. Cards, a fire, and long stretches of nobody saying anything.",
    plan: [['job', 'Book the cabin or the site'], ['job', 'Groceries'], ['job', 'Something to play'], ['job', 'First aid kit'], ['do', 'A fire, if the weather allows']],
    d: { space: ['Trees, and not much phone signal.'], flow: ['Slow mornings.', 'We cook together, or near each other.'], food: ['Groceries get shared. Allergies? Put them in your note.'], bring: ['A layer.', 'A flashlight.', 'Bug spray.', 'Any medication you need, and a day extra.'] }, more: { space: ['Everyone gets a door that closes.', 'Some of us will be sharing a room.'], access: ['There is a real bathroom, with a shower.', 'The bathroom is a walk from the tents.', 'The ground is uneven.'], bring: ['A sleeping bag.', 'A towel.'] } },
};
// The third part says where it belongs: at home, out, or either.
export const sceneFits = (x, out) => x[2] === 'both' || (x[2] === 'out') === !!out;
export const SCENES = [['cards', 'Card table'], ['board', 'Board game', 'both'], ['pairs', 'Two small tables'], ['console', 'Screen and controllers'], ['film', 'Screen, lights down'], ['easels', 'Easels'], ['circle', 'Chairs in a circle'], ['cafe', 'Café tables'], ['craft', 'Work table'], ['reading', 'Scattered chairs'], ['dinner', 'Dinner table', 'both'], ['patio', 'Patio table and umbrella'],
  ['stage', 'A stage', 'out'], ['rows', 'Rows of seats', 'out'], ['gallery', 'Pictures on the walls', 'out'], ['gogo', 'A go-go box', 'out'], ['diamond', 'A ball field', 'out'], ['trail', 'A path through trees', 'out'], ['stalls', 'Market stalls', 'out'], ['lanes', 'Bowling lanes', 'out'], ['van', 'A van on the road', 'out'], ['camp', 'A campfire and tents', 'out'], ['town', 'A few city blocks', 'out']];
const lines = (a) => (a || []).join('\n');
// Fills in an invite from a template, whether it's one of these or one a host made. `set`, `names`, `pass` and `repeat` are only on theirs.
export const unpack = (t, key) => ({ title: t.name, vibe: t.vibe, description: t.about, theme: t.theme, hours: t.hours, min_people: t.min, plus_ones: t.plus || 0, show_names: t.names ?? 1, ...(t.pass && { shareable: 1 }), ...(t.repeat && { repeat: t.repeat }), more: t.more, t: key, tpl: t,
  details: { ...Object.fromEntries(Object.entries(t.d).map(([k, v]) => [k, lines(v)])), ...t.set, rules: t.rules, scene: t.scene, ...(t.scene === 'console' && { gear: t.gear || t.set?.gear || 'no' }), ...(t.out ? { out: '1', tickets: t.tickets || '', trip: t.trip || '', style: t.style || '' } : {}) } });
export const fromTemplate = (key) => TEMPLATES[key] ? unpack(TEMPLATES[key], key) : null;

/* ---------- finding one ----------
   Words people might type that aren't in the template itself. */
const WORDS = {
  patio: 'backyard barbecue bbq cookout garden yard summer outside outdoors picnic birthday', games: 'tabletop boardgames', couples: 'double date pairs partners teams', video: 'gaming videogames nintendo playstation xbox switch tournament', draw: 'art sketch sketching life model',
  book: 'novel reading', language: 'conversation practice spanish french', movie: 'film tv show watch screening quiet', craft: 'crafts knit knitting sew sewing crochet painting stitch', reading: 'books quiet', supper: 'party cook cooking birthday holiday', soup: 'dinner meal',
  concert: 'gig band music festival', theater: 'play musical standup improv ballet opera', cinema: 'film matinee', museum: 'gallery art exhibit aquarium zoo', gogo: 'art sketch sketching life', ballgame: 'baseball sports stadium hockey basketball game', gamecafe: 'cafe tabletop boardgames',
  dinner: 'restaurant brunch cafe coffee birthday', walk: 'hike hiking park nature picnic outside outdoors dog', market: 'flea farmers shopping crafts outside', bowling: 'game', daytrip: 'beach drive train', roadtrip: 'drive driving', getaway: 'vacation travel weekend flight', cabin: 'camping camp tent woods lake weekend outside outdoors',
};
// What the search box looks through: the name, then what it's like, then each answer on its own, so a match can say which one it was.
// A variant isn't on the shelf, so it's found through the one it belongs to. public/app.js does the looking.
export function findable(t, key) {
  const also = t.also && TEMPLATES[t.also[0]], answers = [...Object.values(t.d), ...Object.values(t.more || {})].flat();
  return [t.name, [t.line, t.vibe, t.about, SCENES.find(([k]) => k === t.scene)?.[1], WORDS[key]].filter(Boolean).join(' '), ...new Set([...answers, ...(t.also ? [`${t.also[1]} ${also.name}, for ${also.of === 'video' ? 'playtesting a video game' : 'playtesting cards or a board game'}.`] : [])])].map((x) => x.replace(/[|\s]+/g, ' ')).join('|');
}
// Every answer any template has for one question, for the builder's own search. The ones already on offer are left out.
export const everyAnswer = (k, out, not = []) => { const have = new Set(not); return [...new Set(Object.values(TEMPLATES).filter((t) => !!t.out === !!out).flatMap((t) => [...(t.d[k] || []), ...(t.more?.[k] || [])]))].filter((x) => !have.has(x)); };
// Splits saved text back into the options that were ticked and whatever was typed.
export function split(text, options, sep = '\n') {
  const key = (x) => plain(x).trim().toLowerCase(), by = new Map(options.toReversed().map((o) => [key(o), o])), on = new Set(); let rest = String(text || '');
  if (sep === '\n') rest = rest.split('\n').filter((l) => { const o = by.get(key(l)); if (o) on.add(o); return !o; }).join('\n').trim();
  else { // Vibes are one line, and an option can hold a comma itself, so match longest first.
    for (const o of [...options].sort((a, b) => b.length - a.length)) { const m = `, ${plain(rest).toLowerCase()}, `.indexOf(`, ${key(o)}, `); if (m >= 0) { on.add(o); rest = `${rest.slice(0, m).replace(/, $/, '')}, ${rest.slice(m + o.length + 2)}`.replace(/^, |, $/g, ''); } }
  }
  return { on, rest };
}
export const join = (picked, typed, sep = '\n') => {
  const all = [...new Set([...picked, typed].map((x) => String(x || '').trim()).filter(Boolean))];
  return sep === '\n' ? all.join('\n') : all.map((x, i) => i ? x[0].toLowerCase() + x.slice(1) : x).join(', ');
};
