# House style

**Parties for introverts.** For people who think too much, as if paid by the hour, and would like to stop for an evening.

## The idea

Dread lives in the unknowns: where to stand, whether there's food, how to leave. So the invite answers those first, calmly and in detail. Preparation is the hospitality.

Test every change with one question: *does this remove something a guest would have wondered about on the way over?*

## The floor plan

The signature. Every invite draws the room from what the host filled in.

- Draw only what's true. No animals in the details, no animal on the plan. Steps are steps and a bathroom is a bathroom, and the line underneath says it's a sketch.
- Numbers on the plan match the numbers in the list.
- Seats fill as people reply. Eight seats, never more, and fewer if the host only has room for a few.
- The lamp is dim until a guest replies, then it comes up. That's the one big animation. Don't add a second.
- Thin even lines, seen from above, rounded corners. The cat is the only solid shape.

## Kinds of night

Each template changes what's in the middle of the room: a card table, easels in a ring, a screen with controllers. Eight seats in every one, arranged the way people would really sit.

- The template does the writing. A host should be able to pick a date and stop.
- Name the thing people are quietly worried about, then remove it. "Steering assist carries no shame."
- Video game nights are one kind of night, whatever's being played. The host says how many TVs and consoles there are, and names a few games. If the host likes, guests can offer a console, a game or a controller, and the invite says turning up with nothing is fine too.
- A patio is still at home, so it keeps the floor plan, with a fence, a gate and a grill in place of the walls and the sofa.
- Less common nights can be a variant, offered from inside the one they're closest to, like a game test from video game night or board games.
- A host's own templates come first in the list, and sound however the host likes. The shelf that comes with the site sounds like this page.
- New ones go in `src/templates.js`, and new furniture in `src/plan.js`.

## Quick and everything

Long pages fold. A closed part shows its name and what's inside, in the host's own words, so closed is a summary and never a mystery. On an invite it's whole sentences, stairs and animals first, and then a line naming what's left. What counts as worth knowing early is `MUST` in `src/views.js`. One switch opens or closes the lot. The host's form asks for a name, a date and a place, then offers Create. Everything after that is a bonus.

Then one last look, before anything can be shared. It's a list to read down, not a form to fill in: each fact on its own line in the words guests will see, closed unless it's blank. It asks about stairs and animals at home even when the host hasn't, it always says who can come and who sees who, and it never asks "Are you sure?" Two phone screens is the most it gets.

Replying is short. The answer, a name and an email come first. Anything about next time waits until they've answered.

## Going out

An outing gets a map instead of a floor plan: the place in the middle, a street lamp for the lamp, where to meet, and a dotted path to whatever comes after. Indoor places have walls. Open-air ones have a dotted edge.

- The worries are different: finding people, being stuck, what it costs. Answer those three first.
- Tickets say who buys, how much and by when, in plain words, before the fun details.
- Someone who can't afford it should find a kind way to say so.

## Going away

A trip is an outing with a plan. The worries are: how am I getting there, where am I sleeping, can I be alone for a bit, and what happens if it changes.

- A plan is a few plain sentences, never a grid, a board or a progress bar.
- Ideas and settled things say which they are in words.
- When something moves, say what it was and what it is now. Then ask once, and let it go.
- Roles say what they cover and how long they take, so a yes isn't a surprise. Times are guesses, and say "about".
- Driving is offered, never assigned. Say the hours and the miles, and that stopping is normal.
- Leave room in it. "An afternoon with nothing planned" is a real plan.

## Options

Blank boxes make people freeze, so offer answers.

- An option is a true, specific sentence that a host might say out loud. "Street parking is a sport."
- Useful first, funny second. Stairs, allergies, alcohol, THC and nudity are always said plainly.
- Sober options come first in their list and never sound like the lesser choice.
- Some answers carry a safety line guests see underneath, like edibles. Those live in `cautions` in `src/util.js` and are never funny.
- Offer only what could be true. Nobody needs earplugs for brunch. Outing answers that don't fit everywhere are listed in `ONLY` in `src/templates.js`, but access and allergies are always offered.
- About six on show, the rest under "more", and always a box for your own words.

## Rooms

A theme is a room: a wall, a color to write on it with, and a lamp.

| Room | Wall | Writing | Lamp | Stored as |
| --- | --- | --- | --- | --- |
| Den (default) | `#134a40` | `#eaf6e9` | `#ffcf6e` | `fern` |
| Library | `#6d1f2f` | `#ffeade` | `#ffb066` | `tomato` |
| Kitchen | `#f2c23a` | `#2b1d4e` | `#fff7d6` | `marigold` |
| Porch | `#2f3f92` | `#eef1ff` | `#ffd48a` | `lake` |
| Attic | `#cbb9ee` | `#2a1745` | `#fffbe0` | `plum` |
| Basement | `#2a2735` | `#f1eefb` | `#8fe3dc` | `ink` |

The page under the plan is mixed from the wall color, light or dark to match the guest's phone. Text on any room, and small print on any page, needs 7 to 1 contrast. Lamp color means light, or the main button in the dark. Never use it for decoration.

## The signature

A small lamp and the words "Invitation Engine" at the foot of every page, in the same quiet color as the small print. If the host wants to be reachable, their name and email sit beside it. Never bigger, never at the top of an invite, and never in an email.

## The picture on a texted link

One per room, in `public/cards`: the wall, the lamp turned on, and "You’re invited" with a real apostrophe. It's the same for every event in that room, so it never promises a cat that isn't there. The title and date come from the event.

## Type

- **Corben Bold** for titles and headings. It looks upholstered. Sentence case, never all caps.
- **Bricolage Grotesque** for everything else, at 17px or larger for reading.

## Voice

A dry, considerate host who has thought about this more than they'll admit. Queer, elder millennial, in bed at a reasonable hour. The longer version is in [PRODUCT.md](PRODUCT.md).

- Say the useful thing first. A joke can follow if it's short.
- Name the thing before you call it "it", "one" or "them". People land in the middle of a page. Someone's copy of Invitation Engine is their site, never their engine.
- Give permission, but only what's the site's to give. "Maybe is a real answer." Never say what a host will do, or what they're fine with. That's theirs to say, and a template's line counts only once they've seen it.
- Say what's welcome, not what won't go wrong. "There's a quiet spot. Use it any time." Reassure once, where it matters, and trust people after that. If the description says come whenever, the rules don't have to. If a checkbox says it, the sentence above it can go.
- Where there's a model, say something about consent. Keep it plain, short and friendly, with nothing that could be read two ways. "Please respect the model's boundaries."
- Never coax. No "Don't miss out", no countdowns, no "Are you sure?"
- A no gets the warmest reply on the site.
- No exclamation marks.
- US English. "Canceled," "check the box," "afterward."
- Real punctuation: “ ” ‘ ’ and never " or '. Type either in the code, and `src/punctuation.js` sets it on the way out. Words drawn into a picture have to be right already. Periods and commas go inside the quotes, a range of numbers takes an en dash, and a quoted question doesn't get a comma after it.
- Don't guess at anyone's gender, partner or family. "They" is right there.
- No slang from people half our age, and none left over from 2012.

| Instead of | Write |
| --- | --- |
| You're in! 🎉 | The lamp's on for you. |
| Sorry you can't make it | Thanks for letting us know. Hope to see you another time. |
| No upcoming events | Nothing on the calendar. Enjoy it. |
| Invalid date | One of those dates has already gone by. Pick a new one. |

Errors and anything about money, safety or deleting things stay plain.
