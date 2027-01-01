# Invitation Engine

**Open source no-drama event invites.**

Parties for introverts: an event invite site you run yourself, for people who'd like to know where the snacks are before they agree to anything. Guests need nothing but an email address: no app, no account, no phone number, no ads.

- **One date or several.** Give an invite one date and people reply. Give it a few and they mark which ones work, then you pick.
- **Loose is fine.** Leave the time blank until you know it. Set the fewest people that make it worthwhile and see which dates clear the bar.
- **Twelve kinds of night.** Patio parties, couples games, video games, figure drawing, book club, language club, silent reading and more. Each comes mostly written, with its own floor plan.
- **Going out, too.** Eleven outings, from concerts and ballgames to a walk somewhere green. Each has where to meet, what happens afterward, and a map instead of a floor plan.
- **Going away, together.** Day trips, road trips, a few days somewhere, a cabin. Everyone coming can offer a ride, suggest a place to stay, add something to do or take a job. You settle the ideas.
- **Plans that can change.** Move the dates and the plan moves with them. Guests see what's different since they last looked, and if something they said yes to has moved, it asks whether it still works. Nobody gets an email about it unless you send one.
- **Searches that fill themselves in.** Once there's a place and dates, one tap opens flights, rental cars, hotels, homes or tours elsewhere with the details in. Each comes with plain advice, like booking with the airline itself and what basic economy leaves out. No affiliate links.
- **A cost estimate, on its own page.** It reads prices off the plan, adds the things people forget, and shows what a person should expect to spend if four come, or six. Guests only see it if you show them. Splitting the bill is left to tools that do that.
- **Perks and local knowledge.** Somebody has hotel status, somebody's been before. There's a place to say so.
- **Tickets, without the group chat.** Say who's buying, what it costs, where and by when. Guests check off that they've got theirs, or you check off who's paid you back. Set how many spots there are. The site never sells tickets or touches money.
- **Tap, don't type.** Most questions have ready answers with some personality, and room for your own. Add more in `src/templates.js`.
- **Templates of your own.** Start from any kind of night, something you've hosted, or nothing, and set every part of it: what's picked, what's only offered, the rules, the room. It's at the top of your list next time. Dates, addresses, prices and guests never go in one.
- **Find it by typing.** "Soup", "quiet" or "subtitles" finds the right kind of night, and says why it matched.
- **Text it from your own phone.** One button opens Messages with the invite written. It comes from you, not a strange number, and the link shows up with a picture.
- **Quick or thorough.** Hosts can pick a date and stop, or open everything and fuss. Guests can read it all, or skip to answering.
- **One last look.** Before an invite can be shared, you see the facts guests will plan around, a line each, already filled in, along with who can come and who sees who. Right? One tap. Wrong? Change it there.
- **Your place, once.** Keep your address, directions, stairs and animals, and they fill themselves in next time. Host somewhere else and they clear.
- **Your usual, on your own phone.** Guests can have their browser remember their name, their email and things like "I don't eat meat". The site never holds a copy, so it still isn't an account.
- **Say what it's like.** Add a one-line vibe, plus the space, food, drinks, animals, bathrooms and access, and what to bring. Leave any blank and it won't show.
- **Transit first.** Spell out the train, the bus, the bike, the parking, the door and the way home. Add a street address and guests get one-tap transit directions. All of it can stay hidden until they reply.
- **A floor plan of every party.** Drawn from what you fill in. Seats fill as people reply.
- **House rules.** One-tap permission slips, like "Leave whenever you like. No goodbye lap."
- **Repeats.** Weekly, every other week, or monthly on the same weekday. One link always opens the next one, and guests can ask to hear about each.
- **Guests stay in control.** Everyone gets a private link to change their answer or delete it.
- **One link to everything.** Guests can email themselves a private link to every invite they've answered. Their phone remembers them after that, and deleting anything takes a fresh link. No accounts, no passwords.
- **Friends can host too.** Optional. Add someone in Settings and they can run their own events from their own page, in their own name, seeing only their own.
- **Guests can pass it along.** Optional, per event. Each guest gets their own link, and you see who invited whom. Everyone involved is told.
- **Past guests can ask to come.** Optional, per event, and needs email. Guests who've said they'd like to can see it's happening and ask. They see roughly where, never the address or who's going. You say yes or pass, and the kind note is already written.
- **A demo to pass around.** Send someone to `/demo` on your site and they can try being the host or a guest, among pretend people, with tips that explain how things work. Each side sees what the other did. Nothing is saved.
- **Engines talk to each other.** If a friend runs one too, reply to their invites from yours.

## Get your own

It's shockingly easy. The site is free. Add email and your own address for $5 a month plus about $10 a year for a domain.

**Let your AI do the explaining.** Paste this into Claude, ChatGPT or whichever one you use:

> Help me set up my own Invitation Engine. I'm not technical. First read https://raw.githubusercontent.com/mrosenquest/invitation-engine/main/public/setup.txt, then take me through it one step at a time, and wait for me to say each step worked before the next.

Or do it yourself:

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/mrosenquest/invitation-engine)

1. Press the button and sign in to Cloudflare and GitHub. It copies this project to your GitHub and creates the database.
2. When it asks for `HOST_PASSWORD`, make one up (at least 10 characters). That's how you sign in.
3. Open the address it gives you, add `/host` to the end, and sign in. Settings opens first: add your name and time zone.

That's a working site. Without email, guests keep their private link by bookmarking it, and you share dates yourself.

### Turn on email

This needs a domain on Cloudflare and the Workers Paid plan, which is what lets Cloudflare send to any address.

1. In the Cloudflare dashboard, open **Email Sending** and add your domain. Wait for it to show as ready.
2. In your engine's Settings, fill in **Send invites from** (say `invites@yourdomain.com`) and your own email.
3. Press **Send me a test email**.

### Use your own address

In Cloudflare, open the Worker, then **Settings > Domains & Routes > Add > Custom domain**, and enter something like `invite.yourdomain.com`. Sign in at the new address and save Settings once, so links in emails use it.

**Moving a domain to Cloudflare?** If it already receives email, check that its MX and TXT records came across before you switch nameservers, or that mail will stop.

## What it does with people's information

- Emails go out for a confirmation, changes, one reminder the day before, one about tickets if they still need theirs, and messages you write about that event. Guests hear about the next one in a series only if they ask. Anyone who asks to come to something gets one answer.
- Guest emails and notes are deleted 30 days after the event. You can change the number. Who invited whom goes with them. Names go a year after the event, and you're left with how many came. Guests can delete their reply any time, and it all goes at once. If a guest asks to see other things they could come to, their name, email and whose guest they were are kept until they turn it off.
- No trackers, tracking pixels or third-party scripts. If you turn it on, the site counts how often its public pages (the front page, About and the demo) get opened. It keeps the day, the page, which site the link was on, and a number: never who, and never on an invite.
- Cloudflare keeps its own request logs, internet addresses included, for up to a week. Only you can open them.
- Cookies only remember a guest's own replies, on their own phone, until their email is deleted here. If a guest asks for their usual answers to be filled in, their own browser keeps those and the site doesn't.
- Other guests can see names if you allow it, never emails, and only if they might come themselves. People are told before they answer, and anyone can keep their name off the list.
- Cloudflare hosts the site and sends the mail, so it handles that data on your behalf.
- Anyone with a guest's private link can change that guest's reply.

## How engines talk

You paste a friend's invite link into your own engine and reply from there. Their invite never mentions any of this, so guests without an engine never have to wonder. Your engine then checks theirs every hour and emails you if the date, place or status changes. Your friend sees your name, answer and note, but no email address.

Nothing is ever pushed. An engine can only answer when asked, so knowing your address doesn't let anyone put invites in front of you.

| Request | What it does |
| --- | --- |
| `GET /.well-known/invitation-engine` | Says this is an engine, and which protocol version |
| `GET /api/e/{event}` | The public invite |
| `POST /api/e/{event}` | Reply. Returns a private `token` |
| `GET`, `PUT`, `DELETE /api/r/{token}` | Read, change or withdraw that reply |

A reply is JSON: `{"name", "note", "plusOnes", "status", "votes", "listed"}`. Send `listed: true` only if you told them other guests can see their name. Without it, the name stays off the list. Use `status` (`yes`, `maybe`, `no`) once a date is set, and `votes` (`{"optionId": "yes"}`) while there are several.

## Working on it

`npm install`, copy `.dev.vars.example` to `.dev.vars` and set a password, then `npm run dev`. `npm test` runs two engines side by side and checks every flow, including replies between them (Node 22.13 or later). There are no runtime dependencies.

**Trying things out first.** `npx wrangler deploy --env beta` makes a second copy called `invitation-engine-beta`, with its own database and password. Every page and email from it says it's a test. Work on a `beta` branch, and merge to `main` when it's ready.

What it is, what it promises and what it won't become is in [docs/PRODUCT.md](docs/PRODUCT.md). `npm run preflight` checks a build against it, including an upgrade from the version you have live. How it should look and sound is in [docs/HOUSE-STYLE.md](docs/HOUSE-STYLE.md).

MIT licensed. The typefaces are Corben and Bricolage Grotesque, under the SIL Open Font License.
