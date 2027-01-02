# For AI agents

Helping someone deploy their own copy? Follow `public/setup.txt`.

Changing the code? It's plain JavaScript on Cloudflare Workers with no runtime dependencies.

- `src/index.js` routes, `src/views.js` pages, `src/plan.js` floor plans, `src/templates.js` kinds of night and tap-to-pick options, `src/mail.js` email, `src/db.js` database.
- Read `docs/PRODUCT.md` first. It says what this is, what it promises and what it won't become. If a request would break a promise, say so before building.
- Read `docs/HOUSE-STYLE.md` before touching anything a guest sees.
- Quotes and apostrophes are typed straight in the code and set properly on the way out, by `src/punctuation.js`. Anything that leaves the site another way, like a new kind of file, has to go through `typeset()`. Text that `public/app.js` writes itself is typed with the real marks. To compare saved words, put both through `plain()` first.
- The database upgrades itself. Add new columns to `ADDED` in `src/db.js`, never by editing an existing column.
- Other people's engines read the JSON in `/api`. Add fields, don't rename or remove them, and treat everything they send as untrusted.
- Ticket fields live in `details` and pass through `SHAPE` in `src/util.js`, including the link, which must stay http or https. `pay` is only ever shown to people who've replied. Ticket and money wording stays plain, and the site never handles payment.
- A friend's event has an `owner`. Friends reach events only through `own()` in `events()`, and any new query over events has to respect the owner.
- `src/trips.js` is the plan for a trip: what's on it, who can change it, and how it looks. Everything people do to it goes through `change()`, which checks whose it is. Days are counted from the start of the trip, never stored as dates. A new place that deletes guests has to call `forgetPlanOf` first.
- `src/costs.js` is the cost estimate. `estimate()` is plain arithmetic with no database, so test it directly. Amounts are in cents. It must not grow into tracking debts. `src/search.js` builds links to other sites, and only ones somebody has tried by hand. `src/extras.js` holds the insurance advice and the links to other tools. Facts there need a source and a yearly look.
- A guest's name reaches other guests only through `publicView` and `planFor`, and only if `listed` is set, which means they were told and didn't opt out.
- `publicView` takes the guest's own reply, or false, never `true`. Names only go to people who `might` come (`src/util.js`).
- A new event starts with `checked` at 0 and can't be shared until the host has had a last look. What that page asks about is `toCheck` in `src/util.js`, and the page is `checkPage` in `src/views.js`. Every line a template or the site puts on an invite has to be on that page, or be something the host turned on (promise 25). The tests read the page for each one.
- A host's own place is in `settings` for the owner and on their `hosts` row for a friend. Read it through `placeOf()`, which only finds their own. `elsewhere()` clears it from an invite that's somewhere else.
- A guest's usual answers live in their browser's storage, in `public/app.js`, and nowhere else. Never send them, never read them on the server, and keep them out of the demo. The offer to keep them is on the page after a reply, and only for the person who just replied. Never show it to the host, whose browser would keep a guest's answers.
- Pages say `noindex` unless they go out through `front()` in `src/index.js`. Never send an invite, a reply or a personal page through it. `public/robots.txt` lets everyone read, so that an AI somebody asks for help can. Don't disallow invites there: link previews would stop working, and it would hide the `noindex`.
- `src/shelf.js` is the templates hosts make for themselves. `clean()` lists what one may hold, and anything not on that list is dropped. Before adding to it, ask whether it's true every time or only that night. If it's something the host would have to live up to, add it to `toCheck`, `checkPage` and `lookedOver` too, so the last look says it. Every query there names the owner. Pages are `chooser`, `builder` and `shelfPage` in `src/views.js`, and the form parts an invite and a template share sit just above `editor`.
- `findable` in `src/templates.js` writes the words each card can be found by, and `public/app.js` does the looking. A new kind of night needs a line in `WORDS`.
- Guest emails and notes must never appear in `/api` or on a guest page.
- `src/visits.js` counts opens of public pages only, listed in `PAGES`. Never add a guest page to that list, and never store anything that tells one visitor from another.
- The demo in `src/demo.js` reuses the real pages with made-up data, and slots tips in after exact bits of their HTML. Change a heading and the tests will say which tip lost its place.
- Run `npm test` as you go. It runs two engines side by side.
- Before you call anything done, run `npm run preflight`, then go through the list it prints by looking at real pages. A new feature adds its checks to `docs/PRODUCT.md`.
- New ideas go on the `beta` branch, which has its own site and database. `main` is what real guests see. Never deploy `beta` without `--env beta`.
- A push to `main` goes live. Ask the owner first, every time, for either branch.
