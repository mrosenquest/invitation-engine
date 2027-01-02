# Product definition

What Invitation Engine is, what it promises, and what it won't become. Every change is checked against this page before it ships.

## In one line

Parties for introverts: an event invite site you run yourself, that asks nothing of a guest except an email address it will never spam.

## Telling someone about it

Use these as they are, or say them in your own words. The facts underneath have to stay true either way.

**In one breath**

> Invitation Engine is a free, open source event invite site you run yourself. Guests need an email address and nothing else: no app, no account, no phone number.

**To a friend, with the demo**

> Everything for inviting people to events is kind of terrible, so this exists.
>
> It's free. Guests need an email address, and that's all: no account, no app. Anyone can run their own copy, and if we both have one, we can answer each other's invites from our own sites.
>
> Here's a demo where you can play host or guest: [your site]/demo. The people and events are made up and nothing you do is saved. Everything else is the real thing.
>
> I'd love to know what you think. Where did you slow down? What did you skip? What's missing?

**Facts to keep straight**

- **What it costs:** free to run without email. With email and an address of your own, $5 a month plus about $10 a year for a domain, so about $70 a year. If the About page's price changes, this changes too.
- **"No account"** is about guests. Someone setting up their own copy needs free accounts at Cloudflare and GitHub.
- **Copies talk one invite at a time.** Someone pastes in a friend's link and answers from their own site. Nothing links up by itself.
- **The demo** uses the real pages with made-up people. It saves nothing and sends no email.

## Who it's for

- **Guests** who think too much, as if paid by the hour, and would like to unwind. They want to know what they're walking into, and they want an easy way out.
- **Hosts** who have people over, or take people out, and don't want to do it through an ad company or a group chat.
- **Friends of hosts** who'd like to host now and then without running a website.
- **Anyone who wants their own copy.** Assume they've never opened a terminal and never will.

When those pull in different directions, the guest wins.

## Whose sensibility it is

Queer elder millennial. That's the point of view behind the words and the choices. It isn't a door policy.

- **Family is whoever shows up.** Never assume anyone's gender, who they're with, whether they're with anyone, or whether they have kids. A plus one is a person.
- **People are who they say they are.** One name box, filled in however they like. Never ask for a legal name, a title or a gender.
- **Being seen is personal.** An invite can tell people things about a guest. Say who can see what, and lean private.
- **Quiet, sober and home by 10 are the good version of a night.** Knees and backs have opinions.
- **It remembers the web before the feed.** A link, a page a person made, nothing to join. Send the address, don't make anyone call.
- **Dry, and it means it.** Irony is the wrapping, kindness is what's inside. Full sentences. No borrowed slang, no baby talk, no brand trying to be a pal.
- **It doesn't announce itself.** No rainbow stuck on in June. You can tell from how you're treated.
- **References are a bonus.** If someone has never seen the thing, the sentence still has to work.

## The test for any new idea

1. Does it remove something a guest would have wondered about on the way over?
2. Can a host ignore it completely and still send a good invite?
3. Does it ask guests for anything new? If so, it had better be worth it.
4. Would it work for a stranger's copy, not just this one?
5. Does it break a promise below?
6. Has a real host or guest run into this? If nobody has, write it down and wait. That it would be interesting to build isn't a reason.

## Promises

`Checked by` names checks that `npm run preflight` runs. If one goes missing or fails, so does the preflight. `By eye` needs a person, or an AI that has looked at the actual pages.

### 1. A guest needs a name, an email address and an answer

No account, no password, no app, no phone number. Everything else is optional. Anyone tired of typing it can have their own browser fill in their usual answers, like a name, an allergy, or staying off the list. That's kept on their phone and never on the site, it's off until they ask for it, and one tap forgets it.

The form asks for those three things first. A note is optional and always in view, because that's where an allergy goes, and the ready answers wait behind one tap. Who sees their name, and what happens to their email, is said before the button. Offers about next time come after the reply, once.

- Checked by: `usual answers fill in, and stay in the browser`, `single-date reply`, `guest votes`, `bad email refused`, `an invite only insists on a name and an email`, `a guest sees where their emails go`, `a mistyped email can be put right`, `sharing an address gets a way forward`, `replying takes about one screen`, `offers about next time wait until after the reply`, `and only come up once`, `a host looking at a guest's reply never gets them`, `and answering for someone else skips them`
- By eye: The invite explains itself to someone who has never seen one of these.

### 2. Never spam

Guests hear about what they said yes, maybe or no to, and nothing else: a confirmation, news from the host, one reminder, and one more if there's a ticket they still need. They hear about the next one in a series only if they ask to. Someone who asks to come to an open event gets one answer. Open events themselves are never announced by email. Nothing promotional, ever, including for this project.

- Checked by: `confirmation went out and left no copy`, `reminder sent once`, `one email about tickets, only to who needs it`, `asking twice sends one link`, `stop link works`, `asking emails the host once`, `a pass is kind, and already written`, `a move that was emailed is not offered again`, `the host is told how many were emailed`, `three corrections is the most`
- By eye: Any new email is on the list above. If it isn't, the list, the README, the About page and the note under the reply button change too, or the email doesn't ship.

### 3. Guests' details stay with the host

Email addresses and notes never reach other guests, other engines or a public page. If the host hides the address, nothing gives it away before a reply. No trackers, nothing loaded from anyone else. If the host turns it on, the site counts how often its public pages are opened: the front page, About and the demo. It keeps the day, the page, which site the link was on, and a number. Never who opened them, and never an invite, a reply or anyone's own page. The host's own email shows only if they add one to show. Who else is coming is only for people who might come: a "can't" sees how many, and no names. Anyone's AI may read a page it's given. Search engines are asked to leave out every invite, reply and personal page. Only the front page, About and the demo's welcome can be found by searching, and only on the maker's own site.

- Checked by: `search engines are only offered the public pages`, `and only on the maker's own site`, `the test copy is never offered`, `an AI may read what it's pointed at`, `someone who can't come doesn't see who can`, `and does if that changes`, `the same goes while a date is being picked`, `the usual answers never leave the browser`, `private fields stay out of the api`, `no email address was shared`, `address hidden before replying`, `no directions leak before replying`, `a hidden place doesn't leak through its ticket link`, `how to pay waits for a reply`, `asking never reveals who was invited`, `pages load nothing from anyone else`, `browsers are told to block outsiders`, `the demo saves nothing`, `the host's email stays private unless they show it`, `an open event keeps the address, the names and the link back`, `before replying, only what the host settled shows`, `a hidden place hides the plan too`, `nothing is counted until the host says so`, `only public pages are counted`, `the count never says who`, `the host's phone can be left out`, `guests never get a counting cookie`, `the About page says what's counted`

### 4. It forgets

Guest emails and notes are deleted after the event, 30 days on unless the host changes it. Who invited whom goes at the same time. Names go a year after the event, and the host is left with how many came. Guests can delete all of it sooner, and a host who was expecting them gets one email saying so. The one exception is a guest's own choice: ask to see open events, and the site keeps their name, email and whose guest they were until they turn it off.

- Checked by: `who invited whom is forgotten with the emails`, `names go after a year, and the count stays`, `and another engine's copy forgets them too`, `emails deleted after 30 days`, `whoever asked is remembered, everyone else is still forgotten`, `only people who asked are kept`, `turning it off deletes them, with a fresh link`, `guest deletes everything`, `delete all removes only theirs`, `forget every phone`, `event delete cascades`, `deleting a reply takes your name off the plan, and keeps what was settled`, `and a ride keeps nothing of its driver`, `a plan forgets who did what, with the emails`, `deleting a trip deletes its plan`, `deleting says what goes, and who hears`, `a deleted reply tells the host`

### 5. Changing your mind is easy, and doing damage isn't

A private link or a remembered phone can change an answer. Deleting things, stopping emails or hosting takes a fresh link.

- Checked by: `the phone remembers`, `a remembered phone can change an answer`, `but holds no keys`, `a day-old link can look but not delete`, `a remembered phone needs a fresh link to host`, `same email cannot overwrite`, `guessing gets nowhere`, `the old private link stops working`, `after a day it takes the private link`

### 6. The invite answers the worry first

Where to go, how to get there, what it's like, what there is to eat and drink, what it costs, how to leave. The picture shows only what the host said is true, and says it's a sketch. Steps are drawn as steps, and a bathroom only if there is one. When an invite doesn't mention stairs or animals, the host is told before it goes out, because guests would read silence as "none".

- Checked by: `it says when stairs and animals haven't been mentioned`, `steps are drawn as steps, and a bathroom only if there is one`, `no rule mentions something that isn't there`, `notes fit the trip`, `vibe and details show, blanks do not`, `floor plan draws only what is there`, `a patio is drawn outdoors`, `the map draws only what is there`, `transit link is built right`, `address and directions shown after replying`, `the picture has as many seats as the host does`
- By eye: The numbers on the picture match the list, and nothing overlaps or gets cut off.

### 7. No pressure, in any direction

No is a good answer and gets the warmest reply. No countdowns, no "Are you sure?", no exclamation marks, no emoji. It sounds like [the house style](HOUSE-STYLE.md).

- Checked by: `a no is met kindly`, `maybe still works when full`, `nobody is shouted at or hurried`, `no invite says the same kind thing twice`
- By eye: New words sound like a dry, considerate host. Read them out loud. Nothing is reassured twice, and an ordinary night out doesn't read like a support group.

### 8. A host can pick a kind of night, pick a date and stop

Templates do the writing. A template can only guess, so every new invite gets one last look before it can be shared: the facts guests will plan around, a line each, already filled in. That includes everything the host is agreeing to: what it costs and who buys, how long it runs, how many can come, whether they can bring people, and whether guests see each other's names. If it's right, that's one tap. Options have character, and there's always room for your own words. Blanks don't show.

A host can keep their own place: the address, directions, stairs and animals. It fills in the next invite at home. Change the place on an invite and the rest of it clears, so nobody's home address ends up on somebody else's party.

- Checked by: `a new invite stops for one last look`, `nothing can be shared before it`, `it shows what guests will plan around, already filled in`, `changing something there changes the invite`, `and then it can be shared`, `saying it all looks right changes nothing, for every kind`, `the last look is short`, `the last look says who can come, and who sees who`, `a plus one never surprises the host`, `the last look keeps its sentences straight while you change them`, `a host's place is kept from the last look`, `and fills in the next one at home`, `unless they say not to`, `an outing never gets it`, `somewhere else means the home address doesn't come along`, `a place can be forgotten`, `every template is offered`, `a cat can just be a cat`, `dinner at home is its own kind of night`, `a game test starts from video game night`, `and a tabletop one starts from board games`, `templates open with their picks ticked`, `every template makes an invite from just a date`, `details survive an edit`, `editing brings the picks back`, `options suit the outing`
- By eye: A new question has ready answers, and is easy to skip.

### 9. Safety, health and money are said plainly

Sober options come first and never look like the lesser choice. Allergies, alcohol, THC, stairs and nudity get plain words. The site says who buys a ticket and what it costs. It never sells one or touches the money. What it costs is said again right above the answer, for anyone who skipped to it, and a host who's buying is never made to sound like they're treating.

- Checked by: `the cost is said right above the answer`, `buying tickets never reads as a gift`, `sober and THC options are both up front`, `THC is only in the heading when there is some`, `safety lines follow the right answers`, `guests see who buys, the cost and where the button goes`, `odd ticket links refused`, `guests can't mark themselves paid`, `two spots, five people at once, two get in`
- By eye: No jokes in a safety line, a price or a deadline.

### 10. Friends who host get a room, not the house

They see and change only their own events. Everyone involved is told who runs the site and that they can see replies. The site's owner can step in, or take the keys back.

- Checked by: `a friend never sees the owner's place`, `and has one of their own`, `friend can't reach the owner's event`, `or copy its address and details`, `friends can't reach each other's`, `invite is in their name, and honest about whose site it is`, `email is from them, replies go to them`, `keys come back, and events cancel if asked`

### 11. Engines talk, but only when asked

One engine can read and answer another's invites. Nobody can push anything at anyone. Whatever arrives from another engine is treated as untrusted, and older engines keep working.

- Checked by: `Adam replies from his engine`, `Adam changes his answer remotely`, `Adam's engine noticed the date`, `junk link refused`, `an older engine that knows nothing of tickets leaves it alone`, `a guest never has to know about other engines`
- By eye: Fields in `/api` were added, not renamed or removed.

### 12. Anyone can have one, and it stays theirs

Free to run without email, about $5 a month plus a domain with it. Set up from a browser. Updates never lose an event or a reply. Nothing in the code belongs to one particular host.

- Checked by: `nothing extra to install`, `the live version upgrades with its data intact`, `setup guide is readable as plain text`, `settings save`, `the test copy says it's a test`, `the real one never does`, `every kind of invite can be made in the demo`, `the front page shows its button without scrolling`, `one tap from the front page opens an invite`, `the front page shows an invite, and one tap answers it`, `and an answer to it shows up on the other side`, `the demo's host has a place that fills itself in`, `the demo has the last look too`, `every link in the demo goes somewhere, and stays in it`, `every tip has something to point at`, `the hello is only on the maker's own site`, `the hello waits to be asked and gets out of the way`
- By eye: No real person's name, address, domain or neighborhood in the code, the docs or the examples. The demo shows new features too, with a tip where one needs explaining. New features are off, or harmless, until someone turns them on. Prices quoted on the About page are still right.

### 13. It works on the phone in your hand

Small, quick and readable in the dark. Replying works even with scripts turned off. Invites travel by text, from the host's own phone, so the link looks like an invitation when it lands. The site never texts anyone itself.

- Checked by: `a texted link's card says when`, `texting an invite fills in the message`, `a guest texts their own link`, `a texted link has a picture`, `one dropped visit can't break the site for the next person`, `an invite is light enough for a bad signal`, `nothing scrolls sideways on a narrow screen`, `no server errors logged`, `the main button can be tapped on every kind of invite`
- By eye: Look at every changed page at 390 pixels wide, light and dark. Date and time boxes behave on an iPhone.

### 14. The host's side is locked

- Checked by: `host pages need a password`, `password guessing gets blocked`, `posts from other sites refused`, `html is escaped`

### 15. Everyone can use it

Accessibility is held to the gold star: all of WCAG 2.2 AA with no exceptions, and AAA wherever it can apply. That means 7 to 1 contrast in every room, light and dark, targets at least 44 pixels across, and everything doable from a keyboard. Pictures say in words what they show. Nothing depends on color, motion, sound or being quick. If a design can't meet it, the design changes.

- Checked by: `passes WCAG AA`, `passes WCAG AAA where a machine can tell`, `every room is readable`, `everything you tap is thumb-sized`, `nothing scrolls sideways on a narrow screen`, `headings go in order`, `a guest can reply with only a keyboard`
- By eye: Machines catch less than half of it. For anything new, listen to it with a screen reader, zoom to 200%, and tab through it. Link and button names make sense read on their own, and errors say what to do next.

### 16. It speaks US English, and punctuates it

US spelling, words, dates and clock: "canceled," "check the box," "Friday, January 8, 7 pm." Plain enough for someone reading in their second language.

Punctuation is the right mark, not the nearest key. Curly quotes and apostrophes, real marks for feet and inches, an en dash in a range of numbers, periods and commas inside the quotes. That covers everything somebody reads: pages, pictures, emails, texts, calendar files, the setup guide and the README. What a host or guest typed gets proper quotes and apostrophes when it's shown. Their words never change, addresses and links are left exactly as they are, and the database and `/api` keep whatever was sent.

- Checked by: `it reads as US English`, `times read plainly`, `quotes and apostrophes are the real ones`, `typed words get them too, and stay as typed underneath`, `an address can still be copied`, `curly or straight, it's the same answer`, `every page is punctuated properly`, `and so is every email`, `and the setup guide`
- By eye: Words inside a picture, like the ones in `public/cards`. No check can read those.

### 17. Nobody has to explain themselves

The sensibility above, kept as a promise. Nobody is presumed to be straight, coupled, a drinker, a parent, or any particular gender, and nothing asks.

Being seen is the guest's call. Before they answer, they're told whether other guests will see their name, and they can stay off the list. A host who changes their mind later can't reveal anyone who wasn't told. The same goes for passing an invite along: whoever shares a link, and whoever uses one, is told the host can see it. Other guests can't. It's never counted, ranked or rewarded.

- Checked by: `nobody is presumed to be anything`, `nobody is trying to sound younger`, `sober and THC options are both up front`, `guests are told who sees their name`, `a name can stay off the list`, `turning the list on later reveals nobody`, `an engine that can't say it told them lists nobody`, `both people are told the host can see it`, `other guests never see who invited whom`, `made-up links say nothing`, `deleting your reply takes your name off who you invited`, `someone off the guest list is just a guest on the plan`
- By eye: Anything new that shows a guest to other people says so before they reply, and can be turned down.

### 18. Open means you can ask

A host can let past guests ask to come. The ones who said they'd like to see those can find it on their own invites page, and ask. It's the host who answers, and nobody has to write their own no. They can read what it says before they send it. Invited guests are told it's open. It starts as invite only, and it's never public. People see plain words, like "My past guests can ask", never "open event".

- Checked by: `nobody is signed up for open events by default`, `open events show, closed ones never do`, `and only to people who asked to see them`, `one host's guests don't see another's unless it's open to everyone here`, `guests are told when an event is open`, `asking can be taken back`, `the choice about other hosts waits until there are some`, `but not on the list until they say so`, `someone taken off the list is not offered it again`, `nobody is left waiting on a canceled event`
- By eye: A no reads as kind, and nothing hints at who else asked or who's going.

### 19. Quick or thorough, their pick

Every long page works both ways. Quick shows what matters and says what's folded away. Everything opens it all. Hosts start on Quick, since the template has done the writing. Guests start on Everything, so nobody misses the stairs, and a button at the top goes straight to answering. Quick is the short version, and not just the long one cut off. It leads with stairs and animals, in full, then an age limit, nudity, photos or anything else a person should know before saying yes, then food and drinks. What it leaves out, it names. It never hides a date, a price or a safety line.

- Checked by: `the form asks for a date, then offers to stop`, `a host can stop within two screens`, `closed parts say what's in them`, `answering is one tap from the top`, `quick and everything both work`, `a safety line shows even when its part is closed`, `a mistake opens the part it's in`, `Quick puts stairs and animals first`, `and names what it leaves out`, `Quick never hides an age limit, nudity or a rule about photos`, `nothing in Quick is cut off`, `nothing sticks out of a part that closes`, `after replying, the form waits to be asked`
- By eye: The line under each closed part is enough to decide whether to open it.

### 20. Plans can change, gently

A trip has a plan: rides, places to sleep, things to do, and who's handling what. Everyone coming can add to it. Something is an idea until it's settled, and anything can be undone. When the dates move, the plan moves with them. Changes wait on each guest's own page, and nobody is emailed about them unless the host decides to send one. If someone's ride comes off the plan, their page says so and the host can see it too. If something a guest said yes to has moved, it asks whether it still works, and "no" needs no reason. Nobody is assigned anything, and nobody is counted or ranked by what they take on.

Trips are for trips. An ordinary invite never shows any of this, to the host or a guest.

- Checked by: `guests add to the plan, and the host settles the ideas`, `guests can't settle, change or remove what isn't theirs`, `one seat, two people at once, one gets in`, `a change waits on your page until you say got it`, `something you said yes to asks again if it moves`, `two people typing at once lose nothing`, `off the plan is not gone`, `when the dates move, the plan moves with them`, `plan changes never email anyone by themselves`, `a driver who can't come takes their car, and passengers find out`, `a host can keep the plan to themselves`, `a passenger finds out, even if they never looked`, `a driver is told who is riding with them`, `an ordinary invite has nothing from trips`
- By eye: With thirty things on it, the plan still reads in order, it's clear what's settled and what isn't, and everything settled shows with its price before you open anything.

### 21. It helps people spend money well, and never earns from it

A trip's host gets a cost page, apart from the invite, that works out what a person should expect to spend. It's an estimate. It never holds money, splits a bill or tracks who owes whom, and it links to tools that do. Guests see a figure only if the host shows one, with the names of any costs the host added, and never the rest of the workings. Searches open on other sites with a place, dates and a head count filled in, and nothing about who's asking. There are no affiliate links, ever. Advice about fares, booking direct and insurance is plain, general, and says to check the real rules. Perks and "I've been before" are volunteered, never asked of anyone in particular.

- Checked by: `searches carry the place, the dates and the head count`, `a search never says who is going`, `a guest gets searches, and the advice that goes with them`, `two places to stay count once, from cheapest to dearest`, `shared costs spread out as more people come`, `guests see no costs until the host says so`, `and then only the outline`, `people can share a perk, and say they have been before`, `perks and tips go when the person does`, `guests see the names of costs the host added`, `but not while the place is hidden`, `a price in words is left alone`
- By eye: Tap every search link and see that the site still fills itself in. Read the fare and insurance advice against the sources named in `src/extras.js` twice a year.

### 22. Nobody is talked into driving

On a road trip, anyone coming can say they'd drive, and for how long at a stretch. The plan adds it up against the longest day, car by car once there's more than one, and says whether it's covered. It never picks a driver, and it never shows that someone would rather not. Maybes aren't counted on.

- Checked by: `anyone coming can say how long they'd drive`, `the plan says whether the drive is covered`, `not wanting to drive leaves no trace`, `a driver who drops out isn't counted`, `two cars are drawn, each with its own seats`, `each car needs its own drivers`
- By eye: Tapping a number of hours says what it does to the trip before anything is saved.

### 23. Nobody has to guess what to bring

On a video game night, the invite says how many TVs and consoles there are and what's being played. Guests who've replied can offer a console, a game, a controller or anything else, and the host can ask for something without asking anyone in particular. Asking guests to bring things is the host's choice, and a game test starts without it. It's all optional, and the page says so. If someone can't come, what they offered comes off the list, and the host can see that it did.

- Checked by: `the invite says what's on deck`, `guests say what they're bringing`, `a guest can cover what the host asked for`, `what someone was bringing leaves when they do`, `names stay off the bring list for anyone off the guest list`, `before replying, nobody's offers show`, `a game test doesn't ask for any, and the form shows the words`, `an invite from before the question says nothing, unless its list was started`
- By eye: With nothing on the list, it reads as an offer and never as homework.

### 24. Pitching in is offered, never assigned

A camping trip can have roles, each saying what it covers and about how long it takes in a day. People take one for the whole trip or for some of the days, and anyone can add their own. Someone who'd sooner not pick can say they'll pitch in wherever. A host who doesn't like planning can keep it loose: one short list and no roles. Switching between the two loses nothing. The page says which days are open. It never says who's doing more, or who hasn't signed up.

- Checked by: `a camping trip starts with roles, each with its daily time`, `a role can be taken for just some days`, `the plan says which days are still open`, `anyone can add their own role`, `a helper needs no job`, `keeping it loose leaves the roles out`, `switching back loses nothing`, `someone who can't come frees their days`
- By eye: With six roles and nobody signed up, it still reads as an offer.

### 25. It doesn't speak for anyone

The site never makes a decision or a promise on a host's or a guest's behalf.

- **For hosts:** a template can suggest, but nothing goes out that the host couldn't have known was there. Every line a guest will read that the host didn't type is on the last look, or the host turned it on. When the site writes to someone in a host's name, the host can read it first. It never says what a host will do, or what they're fine with.
- **For guests:** nothing is answered for them. What a choice means is said where they make it, like who pays whom for a ticket, or that a yes to a date puts them down as coming. If the date moves, it asks again.
- **For itself:** the site can say what it does, and only that. Invites don't advertise it. The lamp at the foot of the page is enough.

- Checked by: `every line written for a host is on the last look`, `and so is what the site adds about safety and money`, `who pays whom is part of the choice`, `a host sees what goes out in their name`, `nothing is promised for a host`, `guests are only asked to bring things if the host says so`, `a yes to a date says what it means first`, `moving the date asks whoever had said yes`, `one tap says it still works`
- By eye: Read an invite as its host and ask, "Did I say that?" If the answer is no, it was on the last look, or it goes.

### 26. Hosts can keep their own kind of night

A host can make a template from a built-in one, from something they've hosted, or from nothing, and change every part of it. It holds what's true every time: the vibe, the food, the rules, the room, the answers on offer. It never holds a date, an address, directions, a price, a link, or anything a guest said or added. At home, stairs and animals come from "Your place". Nobody else using the site is shown it, and it goes when a friend's keys do. An invite made from one still gets its last look, and anything the template set that the host would have to live up to is on it, like repeating every week or letting guests pass it along. Changing a template never changes an invite. Searching happens on the page, so nothing typed goes anywhere.

- Checked by: `a host can keep a template of their own`, `and it fills in the next invite, last look and all`, `the last look says everything a template of theirs can set`, `and agreeing to it changes nothing`, `and any of it can be turned down there`, `a last look that was open before the update leaves those alone`, `a template that sets everything still fits on two screens`, `a mistake on the way keeps its answers on offer`, `a template keeps nothing about one night`, `a template keeps nothing about one night, going out`, `or anything a guest added`, `a template keeps whether guests are asked to bring things`, `changing or deleting one leaves invites alone`, `nobody else sees a host's templates`, `a friend's templates go with their keys`, `forty templates is the most, and nothing typed is lost`, `any kind of night can become a template, and loses nothing`, `every kind of night says what it can be found by`, `typing finds a kind of night, and says why`, `the builder finds answers from every template`
- By eye: Someone with six templates can still pick a kind of night quickly, and someone with none is never made to feel they should have one.

## What it isn't

Good ideas for some other product:

- A way to sell tickets, take payments or split bills. A trip can estimate what people will spend, and stops there. Settling up is for tools like Spliit and Splitwise
- A meal planner. It links to ones that are good at it
- A booking site. The plan links to wherever you book
- A public listing of events, or a way to find strangers. Open events are only for people who've already been a guest here
- A social network: no feeds, public profiles, follower counts or chat. "Your place" and "Your usual" are notes to yourself, and nobody else can look at them
- A mailing list or marketing tool
- An app to install, or a service one company runs for everybody
- Anything that scores, ranks or nags guests

## Preflight

1. Run `npm run preflight`. It runs every test, checks the promises above, and rehearses the upgrade from the version that's live.
2. Go through the `By eye` list it prints. Look at real pages.
3. Read the six questions at the top again, now that the thing exists.
4. If something here is no longer true, stop. Either the build is wrong or this page is, and changing this page is the owner's decision.
5. Say what was checked, what wasn't, and any promise it bends. Then ask the owner before pushing, every time, because a push goes live.

A new feature adds its own checks here. A promise nobody checks is a wish.
