// Checks a build against docs/PRODUCT.md. Usage: npm run preflight [git ref of the live version, default origin/main]
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, symlinkSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { write, askMail } from '../src/mail.js';
import { plain, typeset } from '../src/punctuation.js';
const root = resolve(import.meta.dirname, '..'), read = (p) => readFileSync(resolve(root, p), 'utf8'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
process.on('SIGTERM', () => process.exit(1)); process.on('SIGINT', () => process.exit(1));
const passed = new Set(), failed = [], skipped = [];
const check = (name, problem) => { if (problem) { failed.push(`${name}: ${problem}`); console.log('  NO', name, '-', problem); } else { passed.add(name); console.log('  ok', name); } };

// 1. Every test.
console.log('Running the tests. A minute or two.');
const tests = await new Promise((done) => { let out = ''; const p = spawn(process.execPath, ['test/run.mjs'], { cwd: root }); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => done({ code, out })); });
for (const m of tests.out.matchAll(/^ {2}ok (.+)$/gm)) passed.add(m[1]);
if (tests.code) { failed.push('npm test failed, run it on its own to see why'); console.log(tests.out.split('--- A')[0].slice(-600), '\n', tests.out.slice(-900)); } else console.log(' ', tests.out.match(/All \d+ checks passed/)?.[0]);

// 2. Things you can tell by reading.
check('nothing extra to install', Object.keys(JSON.parse(read('package.json')).dependencies || {}).join(', '));
const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const rooms = [...read('public/style.css').matchAll(/\.t-(\w+)\{--wall:(#\w{6});--on:(#\w{6})/g)];
check('every room is readable', rooms.length < 6 ? `only found ${rooms.length} rooms` : rooms.filter(([, , a, b]) => ratio(a, b) < 7).map(([, k]) => k).join(', '));

// 3. The live version, then this one, on the same data.
const ref = process.argv[2] || 'origin/main', old = resolve(root, '.test-state/live'), state = resolve(root, '.test-state/rehearsal'), PORT = 8811, base = `http://localhost:${PORT}`, PW = 'correct horse battery';
let proc, log = ''; const jar = {};
const stop = async () => { if (proc) { try { process.kill(-proc.pid); } catch {} proc = null; await wait(1500); } };
process.on('exit', () => { if (proc) try { process.kill(-proc.pid); } catch {} });
const start = async (cwd) => {
  proc = spawn('npx', ['wrangler', 'dev', '--port', PORT, '--inspector-port', PORT + 1000, '--persist-to', state, '--var', 'DEV:1', '--var', `HOST_PASSWORD:${PW}`, '--var', 'MADE_BY:Robin'], { cwd, detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  proc.stdout.on('data', (d) => { log += d; }); proc.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 90; i++) { try { if ((await fetch(base + '/about')).ok) return; } catch {} await wait(500); } throw new Error('the site did not start');
};
// Every form on a page, sent back exactly as it arrived. Nothing else typed.
const asIs = (t) => { const form = [];
  for (const [tag] of t.matchAll(/<input[^>]*>/g)) { const at = (k) => { const v = tag.match(new RegExp(` ${k}="([^"]*)"`)); return v && unescape(v[1]); }, name = at('name'); if (!name || name === 'date' || (/type="(checkbox|radio)"/.test(tag) && !/ checked/.test(tag))) continue; form.push([name, at('value') ?? '']); }
  for (const [, name, inner] of t.matchAll(/<select[^>]* name="(\w+)"[^>]*>([\s\S]*?)<\/select>/g)) form.push([name, unescape((inner.match(/value="([^"]*)" selected/) || inner.match(/value="([^"]*)"/))?.[1] ?? '')]);
  for (const [, name, inner] of t.matchAll(/<textarea[^>]* name="(\w+)"[^>]*>([\s\S]*?)<\/textarea>/g)) form.push([name, unescape(inner)]);
  return form; };
const req = async (path, form, cookies = jar) => {
  const r = await fetch(base + path, { method: form ? 'POST' : 'GET', body: form && new URLSearchParams(form), redirect: 'manual', headers: { cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; '), ...(form && { origin: base }) } });
  for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); cookies[k] = v.join('='); }
  const raw = await r.text(), out = { status: r.status, to: r.headers.get('location') || '', text: plain(raw), raw, h: r.headers }; // `text` has keyboard quotes, so checks can be typed. `raw` is what people get.
  // A new invite waits for a last look. Take it, changing nothing, the way a host in a hurry would.
  if (path === '/host/new' && form && out.to.endsWith('/check') && !late) { const look = looks[out.to] = await req(out.to); await req(out.to, asIs(look.text)); }
  return out;
};
const looks = {}; let late = false;
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), slugOf = (r) => r.to.match(/e\/(\w{10})/)?.[1];
const unescape = (t) => t.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const pages = {}, DEMO = ['/demo', '/demo/new', '/demo/host', '/demo/host/settings', '/demo/host/place', '/demo/host/visits', '/demo/host/invites/1', ...['soupnight2', 'patioday22', 'theshow222', 'campsite22', 'gamenite22', 'gogodraw22', 'roadtrip22'].map((x) => '/demo/host/e/' + x), '/demo/guest', '/demo/guest/i/dinnerhere', '/demo/guest/e/100', '/demo/guest/e/200', '/demo/guest/e/800', '/demo/host/e/roadtrip22/costs', '/demo/guest/open/5', '/demo/guest/open/5?d=j-y'];
try {
  let slug = null, sha = ''; try { sha = execFileSync('git', ['rev-parse', '--short', '--verify', `${ref}^{commit}`], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
  const past = {};
  if (sha) {
    console.log(`Rehearsing the upgrade from ${ref} (${sha}).`);
    execFileSync('git', ['worktree', 'prune'], { cwd: root }); execFileSync('git', ['worktree', 'add', '--detach', '--force', old, sha], { cwd: root, stdio: 'ignore' });
    symlinkSync(resolve(root, 'node_modules'), resolve(old, 'node_modules')); await start(old);
    await req('/host/login', { password: PW });
    slug = slugOf(await req('/host/new', { title: 'From before', hours: '2', oid: '', date: day(20), time: '19:00', location: '12 Example St', d_food: 'Soup' }));
    past.reply = (await req(`/e/${slug}`, { name: 'Oldguest', email: 'old@example.com', status: 'yes', note: 'Kept' }, {})).to.split('?')[0]; await stop();
  }
  await start(root);
  if (sha) {
    await req('/host/login', { password: PW });
    const host = await req(`/host/e/${slug}`), mine = await req(past.reply, null, {}), change = await req(past.reply, { name: 'Oldguest', status: 'maybe', note: 'Kept' }, {}), fresh = await req(`/e/${slug}`, { name: 'Newguest', email: 'new@example.com', status: 'yes' }, {});
    check('the live version upgrades with its data intact', [[!slug, 'the live version made no event'], [!host.text.includes('Oldguest') || !host.text.includes('Kept'), 'a reply went missing'], [!mine.text.includes('Soup') || !mine.text.includes('12 Example St'), 'event details went missing'], [change.status !== 303, 'an old guest link stopped working'], [fresh.status !== 303, 'new replies fail on an old event']].filter(([bad]) => bad).map(([, why]) => why).join(', '));
  } else { skipped.push('the live version upgrades with its data intact'); console.log(`  skipped the upgrade rehearsal: no ${ref} here`); await req('/host/login', { password: PW }); }

  // 4. Real pages.
  const chooser = pages['/host/new'] = await req('/host/new'), kinds = [...new Set([...chooser.text.matchAll(/new\?t=(\w+)/g)].map((m) => m[1]))], broke = []; let made;
  for (const t of kinds) {
    const page = pages[`/host/new?t=${t}`] = await req(`/host/new?t=${t}`), form = asIs(page.text);
    form.push(['date', day(12)]); if (t === 'blank' || t === 'out') form.push(['title', 'Something']);
    const last = form.filter(([k, v]) => k !== 'title' || v), r = await req('/host/new', last), s = slugOf(r);
    if (s) { pages[`last look: ${t}`] = looks[r.to]; pages[`invite: ${t}`] = { ...await req(`/e/${s}`, null, {}), path: `/e/${s}` }; if (t !== 'blank' && t !== 'out') made = s; if (pages[`invite: ${t}`].status !== 200) broke.push(t); } else broke.push(t);
  }
  check('every template makes an invite from just a date', kinds.length < 10 ? `only found ${kinds.length} kinds` : broke.join(', '));
  const invite = await req(`/e/${made}`, null, {}), ask = invite.text.match(/<form[^>]* class="reply">[\s\S]*?<\/form>/)?.[0] || '', needs = [...new Set([...ask.matchAll(/<(?:input|select|textarea)[^>]* required[^>]*>/g)].map(([t]) => t.match(/ name="(\w+)"/)?.[1]).filter((n) => n && n !== 'status'))];
  const bare = await req(`/e/${made}`, { name: 'Just this', email: 'just@example.com', status: 'yes' }, {});
  check('an invite only insists on a name and an email', (!ask && 'there is no reply form') || needs.filter((n) => n !== 'name' && n !== 'email').join(', ') || (bare.status !== 303 && 'a name, an email and a yes was not enough'));
  const trying = { t: 'book', title: 'Try it', hours: '2', oid: '', date: day(9), time: '19:00', scene: 'book', d_food: 'Toast' }; pages['demo last look'] = await req('/demo/new', trying, {}); pages['demo invite'] = await req('/demo/new', { ...trying, looked: '1' }, {});
  late = true; const waiting = (await req('/host/new', { t: 'dinner', out: '1', title: 'Somewhere nice', hours: '2', min_people: '2', tickets: 'buy', rule_cost: '1', oid: '', date: day(10), time: '19:00', scene: 'dinner', d_flow: "There's a reservation." })).to; late = false; pages['host, not looked over'] = await req(waiting.replace('/check', '')); pages['last look, buying tickets'] = await req(waiting); pages['demo reply'] = await req('/demo/reply', { name: 'X' }, {});
  for (const p of [...DEMO, '/demo/new?t=book', '/', '/about', '/mine', '/usual', '/host', '/host/settings', '/host/place', '/host/visits']) pages[p] = await req(p);
  pages.reply = await req(bare.to, null, {}); await req(bare.to.split('?')[0], { name: 'Just this', status: 'no' }, {}); pages.no = await req(bare.to.split('?')[0] + '?m=no', null, {});
  // Open events need email switched on, and someone who has asked to see them.
  await req('/host/settings', { host: 'Host', tz: 'America/Chicago', email: 'host@example.com', from: 'invites@example.com', contact: 'hello@example.com', keep_days: '30' });
  await req(`/e/${made}`, { name: 'Regular', email: 'regular@example.com', status: 'yes', openok: '1' }, {});
  const openSlugs = []; for (const title of ['Open house', 'Asked already']) openSlugs.push(slugOf(await req('/host/new', { title, hours: '3', oid: '', date: day(14), time: '18:00', open: 'known', shareable: '1', area: 'North side', d_food: 'Soup', d_access: 'One step.', theme: 'lake' })));
  await req('/mine', { email: 'regular@example.com' }, {});
  const dir = resolve(state, 'v3/d1/miniflare-D1DatabaseObject'), data = new DatabaseSync(resolve(dir, readdirSync(dir).find((f) => f.endsWith('.sqlite') && !f.startsWith('metadata')))), pass = data.prepare("SELECT token FROM passes WHERE email = 'regular@example.com'").get().token, ids = openSlugs.map((x) => data.prepare('SELECT id FROM events WHERE slug = ?').get(x).id); data.close();
  const reg = {}; pages['/mine with open events'] = await req(`/mine/${pass}`, null, reg); await req(`/mine/open/${ids[1]}`, { note: 'I make good soup' }, reg);
  pages['/mine, asked'] = await req('/mine', null, reg); for (const i of ids) pages[`/mine/open/${i}`] = await req(`/mine/open/${i}`, null, reg);
  pages['host, someone asking'] = await req(`/host/e/${openSlugs[1]}`); pages['host, open editor'] = await req(`/host/e/${openSlugs[1]}/edit`); pages['invite, open'] = await req(`/e/${openSlugs[0]}`, null, {}); pages['/mine'] = await req('/mine', null, {});
  const passer = (await req(`/e/${openSlugs[0]}`, { name: 'Passer', email: 'passer@example.com', status: 'yes' }, {})).to.split('?')[0]; pages['reply, can pass it along'] = await req(passer, null, {});
  const passed = `/e/${openSlugs[0]}?from=${pages['reply, can pass it along'].text.match(/\?from=([\w-]+)/)?.[1]}`; pages['invite, passed along'] = await req(passed, null, {}); await req(`/e/${openSlugs[0]}`, { name: 'Passed to', email: 'to@example.com', status: 'yes', via: passed.split('=')[1] }, {}); pages['host, who invited whom'] = await req(`/host/e/${openSlugs[0]}`);
  const off = slugOf(await req('/host/new', { title: 'Called off', hours: '2', oid: '', date: day(16), time: '19:00' })), offReply = (await req(`/e/${off}`, { name: 'Regular', email: 'regular@example.com', status: 'yes' }, {})).to.split('?')[0]; await req(`/host/e/${off}/cancel`, {});
  for (const [k, u, j] of [['host', `/host/e/${off}?m=cancelled`], ['host list', '/host'], ['invite', `/e/${off}`, {}], ['reply', offReply, {}], ['guest list', '/mine', reg]]) pages[`canceled: ${k}`] = await req(u, null, j);
  const shifted = slugOf(await req('/host/new', { title: 'Moved a day', hours: '2', oid: '', date: day(16), time: '19:00' })), shiftedReply = (await req(`/e/${shifted}`, { name: 'Mover', email: 'mover@example.com', status: 'yes' }, {})).to.split('?')[0], shiftedOn = (await req(`/host/e/${shifted}/edit`)).text.match(/name="oid" value="(\d+)"/)[1]; await req(`/host/e/${shifted}/edit`, { title: 'Moved a day', hours: '2', oid: shiftedOn, date: day(17), time: '19:00' });
  pages['reply, the date moved'] = await req(shiftedReply, null, {}); pages['host, the date moved'] = await req(`/host/e/${shifted}`); const gameTest = slugOf(await req('/host/new', { t: 'video', title: 'Bring things', hours: '3', scene: 'console', gear: '1', tvs: '1', consoles: '2', d_games: 'Tetris', oid: '', date: day(18), time: '19:00' })); pages['invite, bringing things'] = await req(`/e/${gameTest}`, null, {});
  // A trip with something of everything on it, seen by the host, a guest and someone who hasn't answered.
  const away = slugOf(await req('/host/new', [['t', 'getaway'], ['out', '1'], ['trip', 'stay'], ['title', 'A few days by the sea'], ['hours', '10'], ['pitch', '1'], ['show_names', '1'], ['scene', 'town'], ['dest', 'Astoria, Oregon'], ['theme', 'plum'], ['oid', ''], ['date', day(20)], ['last', day(23)], ['time', ''], ['start', '0'], ['start', '1']]));
  const going = (await req(`/e/${away}`, { name: 'Traveler', email: 'traveler@example.com', status: 'yes', names: '1' }, {})).to.split('?')[0]; await req(going + '/plan', { do: 'add', kind: 'ride', title: 'A car from the north side', room: '3', day: '1', time: '09:00' }, {});
  await req(`/host/e/${away}/plan`, { do: 'add', kind: 'do', title: 'The lighthouse', day: '2', time: '14:00', cost: '$5', link: 'https://example.com/', note: 'It has stairs.', set: '1' }); await req(`/host/e/${away}/plan`, { do: 'add', kind: 'stay', title: 'The blue house', room: '6', day: '1' });
  const itemIn = (t, title) => t.match(new RegExp(`<li id="i(\\d+)"[^>]*>(?:(?!<li id).)*?<h4>${title}`, 's'))?.[1], lid = itemIn((await req(going, null, {})).text, 'The lighthouse'); await req(going + '/plan', { do: 'in', item: lid }, {}); await wait(20); await req(`/host/e/${away}/plan`, { do: 'edit', item: lid, rev: '0', title: 'The lighthouse', day: '3', time: '10:00', cost: '$5', link: 'https://example.com/', note: 'It has stairs.' });
  pages['trip, invite'] = await req(`/e/${away}`, null, {}); pages['trip, guest'] = await req(going, null, {}); pages['trip, host'] = await req(`/host/e/${away}`); pages['trip, host, saved'] = await req(`/host/e/${away}?p=edited&i=${lid}`); for (const label of ['Food and groceries', 'Travel insurance']) await req(`/host/e/${away}/costs`, { do: 'forgot', label }); await req(`/host/e/${away}/costs`, { do: 'line', label: 'Rental van', low: '80', high: '120', per: 'day', count: '1', role: 'all', pays: 'back' }); await req(`/host/e/${away}/costs`, { do: 'show', on: '1' }); await req(going + '/plan', { do: 'add', kind: 'perk', title: 'Airline status', room: '2' }, {}); pages['trip, costs'] = await req(`/host/e/${away}/costs`); pages['trip, estimate'] = await req(`/e/${away}`, null, {});
  pages['trip, editor'] = await req(`/host/e/${away}/edit`);
  const risky = slugOf(await req('/host/new', { title: 'Plain words', hours: '2', oid: '', date: day(17), time: '19:00', d_drinks: 'Edibles, labeled' }));
  const all = Object.entries(pages), down = all.filter(([, r]) => r.status !== 200).map(([k, r]) => `${k} gave ${r.status}`);
  check('every page opens', down.join(', '));
  // Somebody listening to a page finds their way by its headings, so none of them can skip a level.
  check('headings go in order', all.flatMap(([k, r]) => { let was = 0; for (const [, n, t] of r.text.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/g)) { if (+n > was + 1) return [`${k}: "${t.replace(/<[^>]*>/g, '').slice(0, 30)}" jumps from ${was} to ${n}`]; was = +n; } return []; }).slice(0, 6).join('; '));
  const outside = all.flatMap(([k, r]) => [...r.text.matchAll(/<(?:script|img|iframe|video|audio|source|embed|object)[^>]* (?:src|data)="([^"]*)"|<link[^>]* href="([^"]*)"/g)].map((m) => m[1] ?? m[2]).filter((u) => /^(https?:)?\/\//.test(u)).map((u) => `${k} loads ${u}`));
  check('pages load nothing from anyone else', [...outside, .../@import|url\(["']?(https?:)?\/\//.test(read('public/style.css')) ? ['the stylesheet reaches outside'] : [], .../https?:\/\/[a-z0-9]|\bfetch\(|sendBeacon|XMLHttpRequest|WebSocket|\bimport\(|new Image/i.test(read('public/app.js')) ? ['app.js reaches outside'] : []].join(', '));
  const loose = all.filter(([, r]) => { const p = r.h.get('content-security-policy') || ''; return !p.includes("default-src 'none'") || /unsafe-|https?:|\*|data:/.test(p); }).map(([k]) => k);
  check('browsers are told to block outsiders', loose.join(', '));
  const size = invite.text.length + ['style.css', 'app.js', 'corben.woff2', 'bricolage.woff2'].reduce((n, f) => n + statSync(resolve(root, 'public', f)).size, 0);
  check('an invite is light enough for a bad signal', size > 160e3 && `${Math.round(size / 1e3)} KB, the most is 160`);

  // 5. Accessibility, in a real browser: every room, light and dark, with everything opened up.
  const CHECKS = ['passes WCAG AA', 'passes WCAG AAA where a machine can tell', 'everything you tap is thumb-sized', 'nothing scrolls sideways on a narrow screen', 'a guest can reply with only a keyboard', 'a host can stop within two screens', 'quick and everything both work', 'a safety line shows even when its part is closed', "a mistake opens the part it's in", 'nothing sticks out of a part that closes', 'the hello waits to be asked and gets out of the way', 'the main button can be tapped on every kind of invite', 'usual answers fill in, and stay in the browser', 'the last look is short', 'the front page shows its button without scrolling', 'replying takes about one screen', 'nothing in Quick is cut off', 'the last look keeps its sentences straight while you change them'];
  let browser; try { const { chromium } = await import('playwright-core'), own = chromium.executablePath(); browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : existsSync(own) ? {} : { channel: 'chrome' }); } catch {}
  if (!browser) { skipped.push(...CHECKS); console.log('  skipped accessibility: no Chrome found. Install it, or put its path in CHROME.'); }
  else {
    const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'), poll = slugOf(await req('/host/new', [['title', 'Which night?'], ['hours', '2'], ['oid', ''], ['date', day(12)], ['time', '19:00'], ['oid', ''], ['date', day(13)], ['time', '']]));
    const urls = [...DEMO.map((u) => [u]), ['/demo/new?t=book'], ['/'], ['/about'], ['/mine'], ['/usual'], ['/host/login'], ['/host/place', 1], [waiting, 1], [waiting.replace('/check', ''), 1], ['/e/nothinghere'], ...Object.entries(pages).filter(([k]) => k.startsWith('invite: ')).map(([, r]) => [r.path]), [`/e/${poll}`], [bare.to.split('?')[0]], [bare.to], [shiftedReply], [`/host/e/${shifted}`, 1], [`/e/${gameTest}`], ['/host', 1], ['/host/settings', 1], ['/host/visits', 1], ['/host/new', 1], ['/host/new?t=concert', 1], ['/host/new?t=book', 1], [`/host/e/${made}`, 1], [`/host/e/${poll}`, 1], [`/host/e/${made}/edit`, 1], [passer], [passed], [`/host/e/${openSlugs[0]}`, 1], [`/e/${openSlugs[0]}`], [`/host/e/${openSlugs[1]}`, 1], [`/host/e/${openSlugs[1]}/edit`, 1], [`/e/${away}`], [going], [`/host/e/${away}`, 1], [`/host/e/${away}/edit`, 1], [`/host/e/${away}/costs`, 1], ['/host/new?t=getaway', 1], ['/mine', 2], ...ids.map((i) => [`/mine/open/${i}`, 2])];
    const found = { AA: new Set(), AAA: new Set(), small: new Set(), wide: new Set() }, view = { width: 390, height: 844 };
    const guest = await browser.newContext({ viewport: view, reducedMotion: 'reduce' }), owner = await browser.newContext({ viewport: view, reducedMotion: 'reduce' }); await owner.addCookies(Object.entries(jar).filter(([k]) => k === 'host').map(([name, value]) => ({ name, value, url: base })));
    const G = await guest.newPage(), H = await owner.newPage(), regular = await browser.newContext({ viewport: view, reducedMotion: 'reduce' }); await regular.addCookies([{ name: 'mine', value: reg.mine, url: base + '/mine' }]); const R = await regular.newPage();
    for (const [u, asHost] of urls) for (const colorScheme of ['light', 'dark']) {
      const p = asHost === 2 ? R : asHost ? H : G; await p.emulateMedia({ colorScheme, reducedMotion: 'reduce' }); await p.setViewportSize(view); await p.goto(base + u); await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); await p.evaluate(axe);
      const bad = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'wcag2aaa'], resultTypes: ['violations'] })).violations.map((v) => [v.tags.includes('wcag2aaa') ? 'AAA' : 'AA', v.id, `${v.nodes[0].html.slice(0, 70)} ${v.nodes[0].any[0]?.message?.match(/contrast of [\d.]+/)?.[0] || ''}`]));
      for (const [level, id, html] of bad) found[level].add(`${u} ${colorScheme}: ${id} ${html}`);
      if (colorScheme === 'dark') continue;
      // Links inside a sentence are allowed to be the size of the sentence.
      for (const t of await p.evaluate(() => [...document.querySelectorAll('a,button,input:not([type=hidden]),select,summary,textarea')].filter((e) => !e.closest('.trap')).filter((e) => { const r = (e.matches('[type=radio],[type=checkbox]') ? e.closest('label') : e).getBoundingClientRect(), inline = e.tagName === 'A' && getComputedStyle(e).display === 'inline' && e.parentElement.textContent.trim() !== e.textContent.trim(); return r.height > 0 && !inline && (r.height < 43.5 || r.width < 43.5); }).map((e) => e.outerHTML.slice(0, 80)))) found.small.add(`${u}: ${t}`);
      await p.setViewportSize({ width: 320, height: 640 }); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) found.wide.add(`${u} by ${over}px`);
    }
    const few = (s) => [...s].slice(0, 4).join('; ') + (s.size > 4 ? `; and ${s.size - 4} more` : '');
    check(CHECKS[0], few(found.AA)); check(CHECKS[1], few(found.AAA)); check(CHECKS[2], few(found.small)); check(CHECKS[3], few(found.wide));
    const K = await (await browser.newContext({ viewport: view })).newPage(); await K.goto(`${base}/e/${made}`);
    for (let i = 0; i < 120 && !K.url().includes('/r/'); i++) {
      await K.keyboard.press('Tab'); const at = await K.evaluate(() => { const e = document.activeElement; return e.name === 'status' ? 'status' : e.name || (e.matches('.go') ? 'go' : ''); });
      if (at === 'status') await K.keyboard.press('Space'); else if (at === 'name') await K.keyboard.type('Keys Only'); else if (at === 'email') await K.keyboard.type('keys@example.com'); else if (at === 'go') { await K.keyboard.press('Enter'); await K.waitForURL('**/r/**', { timeout: 5000 }).catch(() => {}); break; }
    }
    check(CHECKS[4], !K.url().includes('/r/') && 'could not get from the top of the invite to a sent reply');
    await H.setViewportSize(view); const deep = []; for (const t of kinds.filter((k) => k !== 'cabin')) { await H.goto(`${base}/host/new?t=${t}`); const low = await H.evaluate(() => document.querySelector('.go').getBoundingClientRect().bottom + scrollY); if (low > view.height * 2) deep.push(`on ${t}, Create is ${Math.round(low)}px down`); } check(CHECKS[5], deep.join(', ')); await H.goto(`${base}/host/new?t=concert`);
    const opened = (p) => p.evaluate(() => { const x = [...document.querySelectorAll('.fold:not(.own)')]; return `${x.filter((d) => d.open).length}/${x.length} ${[...document.querySelectorAll('[aria-pressed=true]')].map((b) => b.textContent)}`; }), a0 = await opened(H); await H.getByRole('button', { name: 'Everything', exact: true }).click(); await wait(100); const a1 = await opened(H);
    await G.setViewportSize(view); await G.goto(`${base}/e/${risky}`); const b0 = await opened(G), care0 = await G.locator('.closed').isVisible(); await G.getByRole('button', { name: 'Quick', exact: true }).click(); await wait(100); const b1 = await opened(G), care1 = await G.locator('.closed').isVisible();
    check(CHECKS[6], (a0 !== '0/8 Quick' || a1 !== '8/8 Everything' || b0 !== '1/1 Everything' || b1 !== '0/1 Quick') && [a0, a1, b0, b1].join(', ')); check(CHECKS[7], (care0 || !care1) && 'the edibles line is missing, or doubled');
    await H.goto(`${base}/host/new?t=concert`); await H.fill('[name=date]', day(9)); await H.evaluate(() => { document.querySelector('[name=buyby]').value = '2020-01-01'; }); await H.locator('.go').first().click(); await wait(300); check(CHECKS[8], !(await H.evaluate(() => document.querySelector('[name=buyby]').closest('details').open)) && 'the ticket part stayed closed');
    await H.goto(`${base}/host/new?t=concert`); await H.getByRole('button', { name: 'Everything', exact: true }).click(); check(CHECKS[9], await H.evaluate(() => [...document.querySelectorAll('.fold')].flatMap((d) => { const box = d.getBoundingClientRect(); return [...d.querySelectorAll('.swatches span,.chips span,.pick span,input:not([type=hidden]),select,textarea,button,a')].filter((e) => { const x = e.getBoundingClientRect(); return x.width > 2 && !e.closest('.sr') && (x.left - 5 < box.left - 0.5 || x.right + 5 > box.right + 0.5); }).map((e) => e.outerHTML.slice(0, 60)); }).slice(0, 3).join(', ')));
    { const M = await (await browser.newContext({ viewport: view })).newPage(), up = () => M.locator('#hello').isVisible(), wrong = []; await M.goto(`${base}/demo`); if (await up()) wrong.push('it opened by itself'); await M.getByRole('button', { name: 'Who made this?' }).click(); if (!await up()) wrong.push('it did not open');
      for (const colorScheme of ['light', 'dark']) { await M.emulateMedia({ colorScheme }); await M.evaluate(axe); wrong.push(...await M.evaluate(async () => (await window.axe.run('#hello', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'wcag2aaa'] })).violations.map((v) => v.id))); }
      if (await M.evaluate(() => [...document.querySelectorAll('#hello a,#hello button')].some((e) => e.getBoundingClientRect().height < 43.5))) wrong.push('small buttons');
      await M.keyboard.press('Escape'); if (await up()) wrong.push('Escape did not close it'); await M.reload(); if (await up()) wrong.push('it came back');
      const again = M.getByRole('button', { name: 'Who made this?' }); await again.click(); if (!await up()) wrong.push('it could not be reopened'); await M.mouse.click(5, 5); if (await up()) wrong.push('a tap outside did not close it');
      await again.click(); await M.getByRole('button', { name: 'Look around' }).click(); if (await up()) wrong.push('its button did not close it');
      await M.setViewportSize({ width: 320, height: 400 }); await again.click(); if (await M.evaluate(() => { const d = document.getElementById('hello'), r = d.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || d.scrollWidth > d.clientWidth; })) wrong.push('it does not fit a small screen'); check(CHECKS[10], wrong.join(', ')); }
    { // A picture that spills over the button looks fine and still swallows the tap, and a keyboard never notices.
      const T = await (await browser.newContext({ viewport: view, hasTouch: true, isMobile: true })).newPage(), dead = [];
      for (const [k, r] of Object.entries(pages).filter(([k]) => k.startsWith('invite: '))) { await T.goto(base + r.path); const b = T.locator('a[href="#reply"]').first(); if (!await b.count()) continue; const x = await b.boundingBox(); await T.touchscreen.tap(x.x + x.width / 2, x.y + x.height / 2); await wait(80); if (!await T.evaluate(() => scrollY)) dead.push(k.slice(8)); }
      check(CHECKS[11], dead.slice(0, 5).join(', ')); }
    { // A guest's usual answers: kept only when asked, filled in next time, changed on their own page, and gone when told.
      const c = await browser.newContext({ viewport: view }), U = await c.newPage(), wrong = [], sent = [], box = (k) => U.locator(`#reply [name=${k}]`), keep = () => U.evaluate(() => localStorage.length); U.on('request', (x) => { if (x.method() === 'POST') sent.push(x.postData() || ''); });
      const invites = Object.entries(pages).filter(([k]) => /^invite: (book|movie|games)$/.test(k)).map(([, x]) => base + x.path), reply = async (u, as) => { await U.goto(u); if (as) { await box('name').fill(as); await box('email').fill(`${as.toLowerCase()}@example.com`); } await U.locator('#reply span.yes').first().click(); };
      await reply(invites[0], 'Plainly'); await U.locator('#reply .go').click(); await U.waitForURL('**/r/**'); if (await keep()) wrong.push('it kept something without being asked'); await c.clearCookies();
      await reply(invites[1], 'Frequenta'); await U.getByText('Or tap a ready answer').click(); await U.getByText('I don’t eat meat', { exact: true }).click(); await U.getByText('I might be late', { exact: true }).click(); await box('unlisted').check(); if (await U.getByText('Fill this in for me next time').count()) wrong.push('it asked before they had answered'); await U.locator('#reply .go').click(); await U.waitForURL('**/r/**'); const quiet = sent.length; await U.getByRole('button', { name: 'Fill this in for me next time' }).click(); if (!await U.getByText('Kept in this browser.').isVisible() || !await keep()) wrong.push('it was not kept after the reply'); if (sent.length !== quiet || /usual|keep/i.test(sent.at(-1))) wrong.push('the site was told about it');
      await c.clearCookies(); await U.goto(invites[2]); const got = [await box('name').inputValue(), await box('email').inputValue(), await U.locator('#reply [name=c_note]:checked').evaluateAll((x) => x.map((y) => y.value).join()), await box('unlisted').isChecked(), await U.locator('[data-filled]').isVisible(), await U.locator('#reply .picked input').count()].join('|'); if (got !== "Frequenta|frequenta@example.com|I don't eat meat.|true|true|1") wrong.push(`it filled in ${got}`);
      await U.goto(invites[2] + '?new=1'); if (await box('name').inputValue()) wrong.push('it filled in a reply for somebody else'); await U.goto(`${base}/demo/guest/i/soupnight2`); if (await box('name').inputValue()) wrong.push('it turned up in the demo');
      const before = sent.length; await U.goto(`${base}/usual`); await U.locator('[name=d_note]').fill('Allergic to peanuts.'); await U.locator('#usual .go').click(); if (!await U.getByText('Kept here, and nowhere else.').isVisible()) wrong.push('it did not say it was kept'); await U.goto(invites[2]); if (!/peanuts/.test(await box('d_note').inputValue())) wrong.push('their own words were lost');
      await U.goto(`${base}/usual`); await U.getByRole('button', { name: 'Forget all of it' }).click(); if (await keep()) wrong.push('it was not forgotten'); if (sent.length !== before) wrong.push('the page sent something'); await U.goto(invites[2]); if (await box('name').inputValue()) wrong.push('it came back'); check(CHECKS[12], wrong.join(', ')); }
    { // From the question to the button, and what Quick says while everything's closed, on every kind of invite.
      const long = [], cut = []; for (const [k, r] of Object.entries(pages).filter(([k]) => k.startsWith('invite: '))) { await G.goto(base + r.path); const size = await G.evaluate(() => { const f = document.getElementById('reply'); return f ? f.querySelector('.go').getBoundingClientRect().bottom - f.getBoundingClientRect().top : 0; }); if (size > view.height * 1.25) long.push(`${k.slice(8)} is ${Math.round(size)}px`);
        cut.push(...(await G.evaluate(() => [...document.querySelectorAll('.fold.full')].flatMap((d) => { d.open = false; const s = d.querySelector('small'); return s.scrollHeight > s.clientHeight + 1 || !s.textContent.trim() ? [d.querySelector('h2').textContent] : []; }))).map((x) => `${k.slice(8)}: ${x}`)); }
      check(CHECKS[15], long.slice(0, 5).join(', ')); check(CHECKS[16], cut.slice(0, 5).join(', ')); }
    { const F = await (await browser.newContext({ viewport: { width: 375, height: 553 } })).newPage(); await F.goto(base + '/'); const at = await F.getByText('Open a pretend invite').evaluate((e) => Math.round(e.getBoundingClientRect().bottom)); check(CHECKS[14], at > 553 && `it ends ${at}px down`); } // An iPhone SE with Safari's bars showing.
    { const long = []; for (const t of kinds.filter((k) => looks[`/host/e/${pages[`invite: ${k}`]?.path.slice(3)}/check`])) { const at = pages[`invite: ${t}`].path.slice(3), d = new DatabaseSync(resolve(dir, readdirSync(dir).find((f) => f.endsWith('.sqlite') && !f.startsWith('metadata')))); d.exec('PRAGMA busy_timeout = 5000'); d.prepare('UPDATE events SET checked = 0 WHERE slug = ?').run(at); await H.goto(`${base}/host/e/${at}/check`); const low = await H.evaluate(() => document.querySelector('.go').getBoundingClientRect().bottom + scrollY); d.prepare('UPDATE events SET checked = 1 WHERE slug = ?').run(at); d.close(); if (process.env.SHOW) console.log(`     ${t}: ${(low / view.height).toFixed(2)} screens`); if (low > view.height * 2) long.push(`${t} is ${Math.round(low)}px`); } check(CHECKS[13], long.join(', ')); }
    { // Change something on the last look and change it back, and it should read the way it did when the page opened.
      const wrong = []; for (const t of ['patio', 'supper']) { await H.goto(`${base}/host/new?t=${t}`); await H.evaluate((d) => { document.querySelector('[name=title]').value ||= 'Anything'; document.querySelector('[name=date]').value = d; document.querySelector('[name=time]').value = '19:00'; }, day(9)); await H.locator('.go').first().click(); await H.waitForURL('**/check');
        const who = H.locator('.look .fold', { has: H.locator('[name=who]') }), said = () => who.locator('summary small').textContent(), first = await said(); await who.evaluate((d) => { d.open = true; }); const box = who.locator('[name=plus_ones]'), on = await box.isChecked(); await box.setChecked(!on); await who.locator('[name=spots]').selectOption('6'); const then = await said(); if (!/room for 6\./i.test(then) || then.includes('No plus ones') !== on || /\b1\./.test(then)) wrong.push(`${t} says "${then}"`);
        await box.setChecked(on); await who.locator('[name=spots]').selectOption('0'); if (await said() !== first) wrong.push(`${t} went from "${first}" to "${await said()}"`); }
      check(CHECKS[17], wrong.join(', ')); }
    await browser.close();
  }

  // 6. Tone, on everything a person would read, emails included.
  const ev = (d) => ({ id: 1, title: 'T', slug: 's', seq: 0, tz: 'America/New_York', hours: 2, description: '', vibe: '', location: '', repeat: '', final: { id: 1, date: day(9), time: '19:00' }, options: [], details: d });
  const mails = ['confirm', 'welcome', 'link', 'locked', 'changed', 'cancelled', 'reminder', 'tickets', 'message'].flatMap((k) => ['yes', 'maybe', 'no'].flatMap((status) => [{}, { out: '1', tickets: 'own', price: '$5', buyby: day(5) }].map((d) => { const m = write(k, ev(d), { host: 'Host', from: 'a@example.com', email: 'b@example.com', keep_days: '30' }, base, { id: 1, name: 'G', email: 'g@example.com', status, token: 't' }); return [`email: ${k}`, `${m.subject}\n${m.text}`]; })));
  for (const k of ['no', 'full', 'cancelled']) { const m = askMail(k, ev({}), { host: 'Host', from: 'a@example.com' }, base, { name: 'G', email: 'g@example.com' }); mails.push([`email: ask ${k}`, `${m.subject}\n${m.text}`]); }
  const words = [...all.map(([k, r]) => [k, unescape(r.text.replace(/<!doctype[^>]*>/i, '').replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/ (?:placeholder|aria-label|title)="([^"]*)"/g, '>$1<x').replace(/<[^>]*>/g, ' '))]), ...mails];
  const rude = [[/!/, 'an exclamation mark'], [/\p{Extended_Pictographic}/u, 'an emoji'], [/are you sure|don't miss|hurry|last chance|act now|only \d+ left/i, 'pressure']];
  check('nobody is shouted at or hurried', [...new Set(words.flatMap(([k, t]) => rude.filter(([re]) => re.test(t)).map(([re, what]) => `${k} has ${what} ("${t.slice(Math.max(0, t.search(re) - 25), t.search(re) + 12).replace(/\s+/g, ' ').trim()}")`)))].slice(0, 5).join(', '));
  const find = (list) => [...new Set(words.flatMap(([k, t]) => { const m = t.match(list); return m ? [`${k} says "${m[0]}"`] : []; }))].slice(0, 6).join(', ');
  // The right mark, not the nearest key. Code, addresses and links are left out: they have to be typed exactly.
  const WRONG = [[/["']/, 'a straight quote'], [/\.\.\./, 'three dots instead of an ellipsis'], [/ --? | --|--(?=\w)/, 'a hyphen standing in for a dash'], [/\d-\d/, 'a hyphen in a range'], [/”[.,]/, 'a period or comma outside the quotes'], [/\?,|[,:;]\.|\.,|(?<!\.)\.\.(?!\.)/, 'two marks in a row'], [/\w [,.;:?](?=\s|$)/, 'a space before a mark']];
  const offKey = (k, parts) => parts.flatMap((x) => { const t = x.split(/(\s+)/).map((y) => /@|:\/\/|localhost/.test(y) ? 'x' : y).join(''); return WRONG.filter(([re]) => re.test(t)).map(([re, what]) => `${k} has ${what} ("${t.slice(Math.max(0, t.search(re) - 25), t.search(re) + 15).replace(/\s+/g, ' ').trim()}")`); });
  const spoken = (raw) => { const t = raw.replace(/<(script|style|code|pre)\b[\s\S]*?<\/\1>/g, 'x'); return [...t.split(/<[^>"]*(?:"[^"]*"[^>"]*)*>/), ...[...t.matchAll(/ (?:alt|title|aria-label|placeholder|data-confirm|data-who)="([^"]*)"/g)].map((m) => m[1]), ...[...t.matchAll(/<meta property="og:(?:title|description|image:alt)" content="([^"]*)"/g)].map((m) => m[1])].map(unescape).filter((x) => x.trim()); };
  const marksOn = (list) => [...new Set(list)].slice(0, 5).join(', ');
  check('every page is punctuated properly', marksOn([...all.flatMap(([k, r]) => offKey(k, spoken(r.raw))), ...[...read('public/app.js').replace(/^\s*\/\/.*$/gm, '').matchAll(/.{0,20}[a-z]'(?:s|t|re|ll|ve|d|m)\b.{0,10}/g)].map(([x]) => `app.js has a straight apostrophe (${x})`)]));
  check('and so is every email', marksOn(mails.flatMap(([k, t]) => offKey(k, typeset(t).replace(/^- /gm, '').split('\n')))));
  check('and the setup guide', marksOn(['public/setup.txt', 'README.md'].flatMap((f) => offKey(f, read(f).replace(/```[\s\S]*?```|`[^`\n]*`|\]\([^)]*\)/g, 'x').replace(/^\s*- |^[| -]+$/gm, '').split(/\n\s*\n/)))));
  check('it reads as US English', [/lang="en-US"/.test(invite.text) ? '' : 'pages are not marked en-US', find(/\b(cancelled|cancelling|travell\w+|(un)?tick(s|ed|ing)?( off)?|colou?r(?<=our)\w*|favourite?s?|neighbour\w*|grey|cosy|\w+(?:organ|real|recogn|apolog)is(e|ed|ing)|organis\w+|realis\w+|whilst|amongst|queue|cheques?|fortnight|loo|takeaway|car park|postcode|programme|theatre|centre|mum|afterwards|half (six|seven|eight)|\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December))\b/i)].filter(Boolean).join(', '));
  check('nobody is presumed to be anything', find(/\b(he|she|his|hers?|him|husbands?|wife|wives|boyfriends?|girlfriends?|ladies|gentlemen|guys|legal name|gender|mr|mrs|normal people)\b/i));
  check('nobody is trying to sound younger', find(/\b(adulting|doggo|pupper|slay|vibe check|no cap|lit|yas+|squad|bestie|epic|awesomesauce|all the feels|because reasons|hubby|wifey|girl dinner|turnt|on fleek)\b/i));
  if (/TypeError|SQLITE_ERROR|Uncaught/.test(log)) failed.push('the server logged an error during the rehearsal');
} catch (e) { failed.push(`the rehearsal stopped: ${e.message}`); console.log(e); }
await stop(); if (existsSync(old)) execFileSync('git', ['worktree', 'remove', '--force', old], { cwd: root }); rmSync(resolve(root, '.test-state'), { recursive: true, force: true });

// 7. The definition itself: every promise is backed by something, and everything it names really ran.
const promises = read('docs/PRODUCT.md').split(/^### /m).slice(1).map((p) => ({ title: p.split('\n')[0], checks: [...(p.match(/^- Checked by: (.+)$/m)?.[1] || '').matchAll(/`([^`]+)`/g)].map((m) => m[1]), eye: p.match(/^- By eye: (.+)$/m)?.[1] }));
console.log('\nPromises, from docs/PRODUCT.md');
for (const p of promises) { const gone = p.checks.filter((c) => !passed.has(c) && !skipped.includes(c)), wait = p.checks.some((c) => skipped.includes(c)); if (gone.length || !p.checks.length) failed.push(`promise ${p.title}: ${gone.length ? `not proven by ${gone.join(', ')}` : 'nothing checks it'}`); console.log(`  ${gone.length || !p.checks.length ? 'NO' : wait ? '??' : 'ok'} ${p.title}`); }
console.log('\nStill needs eyes'); for (const p of promises) if (p.eye) console.log(`  [ ] ${p.title.split('.')[0]}. ${p.eye}`);
if (skipped.length) console.log(`\nNot checked: ${skipped.join(', ')}`);
if (failed.length) { console.log(`\nNot ready.\n${failed.map((f) => `  - ${f}`).join('\n')}`); process.exit(1); }
console.log(`\nThe automatic part is clear${skipped.length ? ', apart from what was skipped' : ''}. Now go and look at it.`); process.exit(0);
