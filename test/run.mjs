// Runs two engines side by side and exercises every flow over HTTP. No browser needed.
import { spawn } from 'node:child_process';
import { rmSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
rmSync('.test-state', { recursive: true, force: true });
const PW = 'correct horse battery', procs = [];
const kill = () => procs.forEach((p) => { try { process.kill(-p.pid); } catch {} }); process.on('exit', kill);
async function engine(port, pw = PW, ...more) {
  const p = spawn('npx', ['wrangler', 'dev', '--port', port, '--inspector-port', port + 1000, '--persist-to', `.test-state/${port}`, '--test-scheduled', '--var', 'DEV:1', '--var', `HOST_PASSWORD:${pw}`, ...more], { detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  procs.push(p); const e = { port, base: `http://localhost:${port}`, log: '', jar: {} };
  p.stdout.on('data', (d) => { e.log += d; }); p.stderr.on('data', (d) => { e.log += d; });
  for (let i = 0; i < 90; i++) { try { if ((await fetch(e.base + '/')).status < 600) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  e.req = async (path, form, { jar = e.jar, headers = {} } = {}) => {
    const h = { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers }; let body;
    if (form) { body = new URLSearchParams(form); h.origin ??= e.base; }
    const r = await fetch(e.base + path, { method: form ? 'POST' : 'GET', body, headers: h, redirect: 'manual' });
    for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); jar[k] = v.join('='); }
    return { status: r.status, to: r.headers.get('location'), text: await r.text(), h: r.headers };
  };
  e.db = () => { const d = `.test-state/${port}/v3/d1/miniflare-D1DatabaseObject`; const x = new DatabaseSync(`${d}/${readdirSync(d).find((f) => f.endsWith('.sqlite') && !f.startsWith('metadata'))}`); x.exec('PRAGMA busy_timeout = 5000'); return x; }; // The server may be mid-write. Wait for it.
  e.q = (s, ...a) => { const d = e.db(); try { return d.prepare(s).all(...a); } finally { d.close(); } };
  e.cron = () => fetch(e.base + '/__scheduled?cron=*'); return e;
}
let count = 0; const ok = (name, v) => { assert.ok(v, name); count++; console.log('  ok', name); };
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const wait = (ms = 700) => new Promise((r) => setTimeout(r, ms));
const A = await engine(8801), B = await engine(8802, PW, '--var', 'MADE_BY:Robin <Maker>');
try {
  let r = await A.req('/host'); ok('host pages need a password', r.status === 303 && r.to === '/host/login');
  r = await A.req('/host/login', { password: 'nope' }); ok('wrong password refused', r.status === 401);
  for (const [e, host] of [[A, 'Michael'], [B, 'Adam']]) {
    r = await e.req('/host/login', { password: PW }); ok(`${host} signs in`, r.to === '/host/settings');
    r = await e.req('/host/settings', { host, tz: 'America/Chicago', email: `${host.toLowerCase()}@example.com`, from: 'invites@example.com', keep_days: '30', alerts: '1' }); ok('settings save', r.status === 303);
  }
  ok('posts from other sites refused', (await A.req('/host/new', { title: 'x' }, { headers: { origin: 'https://evil.example' } })).status === 403);
  const form = new URLSearchParams({ title: 'Playtest <b>night</b>', description: 'Two new games', location: '123 Secret St', hide_location: '1', show_names: '1', plus_ones: '1', min_people: '3', vibe: 'Low-key <i>and</i> loud', d_animals: 'Two cats', d_door: 'Side gate code 4417', d_train: 'Red Line then walk', d_map: '1 Main St & Co', hours: '3', theme: 'lake' });
  form.append('rule_leave', '1'); form.append('rule_bogus', '1');
  for (const [d, t] of [[5, '19:00'], [6, ''], [12, '19:00']]) { form.append('oid', ''); form.append('date', day(d)); form.append('time', t); }
  r = await A.req('/host/new', form); const slug = r.to.match(/e\/(\w{10})/)[1]; ok('poll created', !!slug);
  const opts = A.q('SELECT id FROM options ORDER BY date').map((x) => x.id), anon = {};
  r = await A.req(`/e/${slug}`, null, { jar: anon }); ok('floor plan draws only what is there', r.text.includes('an animal asleep') && !r.text.includes('snacks along'));
  ok('house rules show', r.text.includes('No goodbye lap'));
  ok('html is escaped', !r.text.includes('<b>night') && r.text.includes('Playtest'));
  ok('address hidden before replying', !r.text.includes('123 Secret') && !r.text.includes('Side gate'));
  ok('vibe and details show, blanks do not', r.text.includes('Low-key &#60;i&#62;') && r.text.includes('Two cats') && !r.text.includes('<dt>Food'));
  r = await A.req(`/e/${slug}`, { name: 'Sam', email: 'Sam@Example.com', [`v_${opts[0]}`]: 'yes', [`v_${opts[2]}`]: 'maybe', plus: '1' }, { jar: anon }); ok('guest votes', /^\/r\/\w{28}/.test(r.to));
  const link = r.to.split('?')[0]; r = await A.req(link, null, { jar: anon }); ok('no directions leak before replying', !/Red Line|1 Main St/.test(await (await fetch(`${A.base}/api/e/${slug}`)).text()));
  ok('transit link is built right', r.text.includes('destination=1%20Main%20St%20%26%20Co') && r.text.includes('travelmode=transit'));
  ok('address and directions shown after replying', r.text.includes('123 Secret') && r.text.includes('Side gate'));
  ok('returning guest lands on own reply', (await A.req(`/e/${slug}`, null, { jar: anon })).to === `/e/${slug}/me`);
  r = await A.req(`/e/${slug}/me`, null, { jar: anon }); ok('without the power to delete it', r.status === 200 && r.text.includes('123 Secret') && !r.text.includes('/r/') && !r.text.includes('Delete my reply'));
  ok('only on that phone', (await A.req(`/e/${slug}/me`, null, { jar: {} })).to === `/e/${slug}`);
  r = await A.req(`/e/${slug}`, { name: 'Imposter', email: 'sam@example.com' }, { jar: {} }); ok('same email cannot overwrite', r.status === 400 && A.q('SELECT name FROM guests')[0].name === 'Sam');
  ok('no private link leaked to them', !r.text.includes(link));
  ok('bad email refused', (await A.req(`/e/${slug}`, { name: 'X', email: 'x@y' }, { jar: {} })).status === 400);
  await wait(); ok('confirmation went out and left no copy', A.q('SELECT * FROM outbox').length === 0);

  const inviteUrl = `${A.base}/e/${slug}`, add = `/host/invites/add?url=${encodeURIComponent(inviteUrl)}`;
  r = await B.req(add); ok("Adam's engine shows Michael's invite", r.text.includes('Michael is inviting you') && r.text.includes('Two cats') && !r.text.includes('Side gate'));
  r = await B.req(add, { name: 'Adam', [`v_${opts[0]}`]: 'yes', [`v_${opts[1]}`]: 'yes' }); ok("Adam replies from his engine", /invites\/1/.test(r.to));
  const g = A.q("SELECT * FROM guests WHERE name = 'Adam'")[0]; ok('no email address was shared', g.engine === 1 && g.email === null);
  ok('private fields stay out of the api', !/sam@example|"note":"[^"]/.test(await (await fetch(`${A.base}/api/r/${g.token}`)).text()));
  r = await B.req('/host/invites/1', { name: 'Adam', [`v_${opts[0]}`]: 'yes', [`v_${opts[1]}`]: 'no', note: 'Bringing snacks' }); ok('Adam changes his answer remotely', A.q("SELECT note FROM guests WHERE name = 'Adam'")[0].note === 'Bringing snacks');
  ok('junk link refused', (await B.req('/host/invites/add?url=' + encodeURIComponent('http://10.0.0.1/e/abcdefghjk'))).status === 400);

  ok('host sees tallies', (await A.req(`/host/e/${slug}`)).text.includes('3 can'));
  r = await A.req(`/host/e/${slug}/lock`, { option: opts[0], time: '18:30' }); ok('date locked', r.to.includes('locked'));
  const st = Object.fromEntries(A.q('SELECT name, status FROM guests').map((x) => [x.name, x.status])); ok('votes became replies', st.Sam === 'yes' && st.Adam === 'yes');
  r = await A.req(link + '/invite.ics'); const start = new Date(r.text.match(/DTSTART:(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/).slice(1, 6).reduce((s, x, i) => s + ['', '-', '-', 'T', ':'][i] + x, '') + ':00Z');
  ok('calendar file has the right local time', start.toLocaleString('sv-SE', { timeZone: 'America/Chicago' }).startsWith(`${day(5)} 18:30`));
  const bdb = B.db(); bdb.exec('UPDATE invites SET checked = 0'); bdb.close(); await B.cron(); await wait();
  ok("Adam's engine noticed the date", JSON.parse(B.q('SELECT data FROM invites')[0].data).chosen === opts[0]);

  let d = A.db(); d.exec(`UPDATE options SET date = '${day(0)}', time = '23:59' WHERE id = ${opts[0]}; UPDATE guests SET created = created - 1000*86400*3`); d.close();
  if ((new Date(`${day(0)}T23:59:00-06:00`) - Date.now()) > 36e5) { await A.cron(); await wait(); ok('reminder sent once', A.q("SELECT reminded FROM guests WHERE name = 'Sam'")[0].reminded === 1); }
  d = A.db(); d.exec(`UPDATE options SET date = '${day(-31)}'`); d.close(); ok('past event closes', (await A.req(`/e/${slug}`, { name: 'Late', email: 'l@example.com', status: 'yes' }, { jar: {} })).status === 400);
  d = A.db(); d.exec(`UPDATE options SET date = '${day(-33)}'`); d.close(); await A.cron(); await wait(); ok('emails deleted after 30 days', A.q('SELECT email FROM guests').every((x) => x.email === null));

  ok('new invite can reuse the last place', (await A.req(`/host/new?place=${slug}`)).text.includes('Two cats'));
  r = await A.req('/host/new', { title: 'Brunch', hours: '2', oid: '', date: day(9), time: '11:00' }); const s2 = r.to.match(/e\/(\w{10})/)[1];
  r = await A.req(`/e/${s2}`, { name: 'Jo', email: 'jo@example.com', status: 'maybe' }, { jar: {} }); const jo = r.to.split('?')[0]; ok('single-date reply', !!jo);
  ok('edit and notify', (await A.req(`/host/e/${s2}/edit`, { title: 'Brunch', hours: '2', oid: '', date: day(10), time: '11:00', notify: '1' })).to.includes('saved'));
  ok('cancel', (await A.req(`/host/e/${s2}/cancel`, { text: 'Sorry' })).to.includes('cancelled'));
  ok('guest deletes everything', (await A.req(jo + '/delete', {}, { jar: {} })).status === 200 && A.q("SELECT * FROM guests WHERE name = 'Jo'").length === 0);
  ok('details survive an edit', JSON.parse(A.q('SELECT details FROM events WHERE slug = ?', slug)[0].details).animals === 'Two cats');
  ok('past dates refused', (await A.req('/host/new', { title: 'Old', hours: '2', oid: '', date: day(-3), time: '' })).status === 400);
  r = await A.req('/', null, { jar: {} }); ok('the front page says where invites are, and how to get a lost link back', r.text.includes('Open the link you were sent') && r.text.includes('href="/mine"'));
  // templates and picks
  const T = await import('../src/templates.js');
  r = await A.req('/host/new'); ok('every template is offered', Object.values(T.TEMPLATES).every((x) => r.text.includes(x.line.replace(/'/g, '&#39;'))));
  for (const [k, x] of Object.entries(T.TEMPLATES)) { r = await A.req('/host/new?t=' + k); assert.ok(r.status === 200 && r.text.includes(x.about.replace(/'/g, '&#39;')) && (r.text.match(/name="c_[a-z]+" value="[^"]*" checked/g) || []).length >= Object.values(x.d).flat().length, 'template ' + k); }
  ok('templates open with their picks ticked', true);
  ok('vibes survive a round trip', Object.values(T.TEMPLATES).every((x) => T.split(x.vibe, T.VIBES, ', ').rest === '') && T.join(['Competitive, kindly', 'Sweatpants'], 'no capes', ', ') === 'Competitive, kindly, sweatpants, no capes' && T.split('Competitive, kindly, sweatpants, no capes', T.VIBES, ', ').rest === 'no capes');
  const pf = new URLSearchParams({ t: 'draw', title: 'Drawing', hours: '2', oid: '', date: day(7), time: '19:00', scene: 'easels', d_food: 'Cake', d_vibe: '' }); for (const x of ['Tea. So much tea.', 'Something vegan.']) pf.append('c_food', x); pf.append('c_vibe', 'Low-key'); pf.append('c_animals', 'A dog who needs a minute.');
  r = await A.req('/host/new', pf); const s5 = r.to.match(/e\/(\w{10})/)[1]; r = await A.req(`/e/${s5}`, null, { jar: {} });
  ok('picks and typing both show', r.text.includes('Something vegan.\nCake') && r.text.includes('a dog lying by the door') && !r.text.includes('asleep on the floor') && r.text.includes('easels'));
  r = await A.req(`/host/e/${s5}/edit`); ok('editing brings the picks back', /value="Something vegan\." checked/.test(r.text) && />Cake<\/textarea>/.test(r.text));
  const nf = new URLSearchParams({ name: 'Kit', email: 'kit@example.com', status: 'yes', d_note: 'See you' }); nf.append('c_note', 'I might be late.'); await A.req(`/e/${s5}`, nf, { jar: {} }); ok('guest note picks', A.q("SELECT note FROM guests WHERE name = 'Kit'")[0].note === 'I might be late.\nSee you');
  r = await A.req('/host/new?t=soup'); const top = r.text.slice(r.text.indexOf('Drinks, THC and staying sober')).split('<details')[0];
  ok('sober and THC options are both up front', ['Good drinks without booze', 'Sober night. No alcohol, no THC', 'THC drinks, clearly labeled', 'Edibles, labeled'].every((x) => top.includes(x)));
  const { cautions } = await import('../src/util.js');
  ok('safety lines follow the right answers', cautions({ drinks: "Poppers. Oh, so it's that kind of party." }).length === 1 && cautions({ drinks: 'Edibles, labeled' })[0].includes('two hours') && !cautions({ drinks: 'Beer and wine.', food: 'Jalapeño poppers.' }).length && !cautions({ drinks: 'Jalapeño poppers' }).length);
  ok('poppers are not offered', !/poppers/i.test(JSON.stringify([T.PICKS, T.TEMPLATES, T.NOTES])));
  // one link to everything
  r = await A.req('/host/new', { title: 'Second thing', hours: '2', oid: '', date: day(8), time: '19:00' }); const s6 = r.to.match(/e\/(\w{10})/)[1];
  await A.req(`/e/${s6}`, { name: 'Kit', email: 'KIT@example.com', status: 'maybe' }, { jar: {} }); await A.req(`/e/${s6}`, { name: 'Other', email: 'other@example.com', status: 'yes' }, { jar: {} });
  const ask = (email) => A.req('/mine', { email }, { jar: {} }), kn = await ask('Kit@Example.com'), un = await ask('stranger@example.com');
  ok('asking never reveals who was invited', kn.status === 200 && kn.text === un.text && A.q('SELECT * FROM passes').length === 1);
  await ask('kit@example.com'); ok('asking twice sends one link', A.q('SELECT * FROM passes').length === 1);
  const pt = A.q('SELECT token FROM passes')[0].token; ok('the link is not shown on the page', !kn.text.includes(pt));
  r = await A.req('/mine/' + pt, null, { jar: {} }); ok('one link lists every invite', r.status === 200 && r.text.includes('Drawing') && r.text.includes('Second thing') && !r.text.includes('Other') && !r.text.includes('other@example'));
  ok('guessing gets nowhere', (await A.req('/mine/' + 'a'.repeat(40), null, { jar: {} })).status === 404);
  const ph = {}; r = await A.req('/mine/' + pt, null, { jar: ph }); ok('a new link can do everything', !!ph.mine && r.text.includes('Delete all of it') && /href="\/r\//.test(r.text));
  r = await A.req('/mine', null, { jar: ph }); ok('the phone remembers', r.text.includes('Second thing') && r.text.includes('Email me a fresh link'));
  ok('but holds no keys', !r.text.includes('/r/') && !r.text.includes('/stop/') && !r.text.includes('Delete all of it') && !r.text.includes(pt));
  const kid = A.q("SELECT g.id FROM guests g JOIN events e ON e.id = g.event_id WHERE g.email = 'kit@example.com' AND e.slug = ?", s6)[0].id, oid = A.q("SELECT id FROM guests WHERE email = 'other@example.com'")[0].id;
  r = await A.req('/mine/e/' + kid, null, { jar: ph }); ok('one event opens without its private link', r.status === 200 && !r.text.includes('/r/') && !r.text.includes('Delete my reply'));
  await A.req('/mine/e/' + kid, { name: 'Kit', status: 'no' }, { jar: ph }); ok('a remembered phone can change an answer', A.q('SELECT status FROM guests WHERE id = ?', kid)[0].status === 'no');
  ok("not someone else's", (await A.req('/mine/e/' + oid, null, { jar: ph })).status === 404 && (await A.req('/mine/e/' + oid, { name: 'X', status: 'no' }, { jar: ph })).status === 404 && (await A.req('/mine/e/' + kid, null, { jar: {} })).to === '/mine');
  ok('a phone key is not a link', (await A.req(`/mine/${ph.mine}/delete`, {}, { jar: ph })).status === 404 && A.q("SELECT * FROM guests WHERE email = 'kit@example.com'").length === 2);
  const age = (ms) => { const x = A.db(); x.exec(`UPDATE passes SET created = created - ${ms} WHERE phone = 0`); x.close(); };
  age(2 * 864e5); r = await A.req('/mine/' + pt, null, { jar: ph }); await A.req(`/mine/${pt}/delete`, {}, { jar: ph }); ok('a day-old link can look but not delete', r.status === 200 && !r.text.includes('Delete all of it') && A.q("SELECT * FROM guests WHERE email = 'kit@example.com'").length === 2);
  ok('trying sends a fresh one', A.q('SELECT * FROM passes WHERE phone = 0').length === 2);
  age(31 * 864e5); ok('old links run out', (await A.req('/mine/' + pt, null, { jar: {} })).status === 404);
  await A.req('/mine/fresh', {}, { jar: ph }); const nt = A.q('SELECT token FROM passes WHERE phone = 0 ORDER BY created DESC LIMIT 1')[0].token;
  const ph2 = {}; await A.req('/mine/' + nt, null, { jar: ph2 }); await A.req('/mine/forget', {}, { jar: ph2 }); ok('forget one phone', !(await A.req('/mine', null, { jar: ph2 })).text.includes('Second thing') && (await A.req('/mine', null, { jar: ph })).text.includes('Second thing'));
  await A.req(`/mine/${nt}/phones`, {}, { jar: {} }); ok('forget every phone', !(await A.req('/mine', null, { jar: ph })).text.includes('Second thing'));
  await A.req(`/mine/${nt}/delete`, {}, { jar: {} });
  ok('delete all removes only theirs', !A.q("SELECT * FROM guests WHERE email = 'kit@example.com'").length && !A.q('SELECT * FROM passes').length && A.q("SELECT * FROM guests WHERE email = 'other@example.com'").length === 1);
  // quick, or everything
  { const f = (await A.req('/host/new?t=dinner')).text, stop = f.indexOf('Create invite</button>'), folded = f.indexOf('<details class="fold"');
    ok('the form asks for a date, then offers to stop', stop > f.indexOf('name="date"') && stop < folded && f.indexOf('name="location"') < stop);
    ok("closed parts say what's in them", f.includes('<small>Quiet enough to talk. There&#39;s a reservation') && /Invite only\. (Needs at least \d+\. )?No limit\. Guests see who&#39;s coming\./.test(f));
    ok('a meal out covers any meal, and its surprises', f.includes('Prix fixe: a set menu') && f.includes('Brunch, lunch, dinner'));
    const seats = ["There's an intermission.", 'Earplugs.', 'No refunds.', 'The cheap seats are fine seats.'].map((x) => `value="${x.replace(/'/g, '&#39;')}"`), show = (await A.req('/host/new?t=concert')).text, all = [...T.TIX, ...['space', 'flow', 'food', 'drinks', 'access', 'bring', 'meet', 'after'].flatMap((k) => T.picksFor(k, true))];
    ok('options suit the outing', seats.every((x) => !f.includes(x) && show.includes(x)) && Object.keys(T.ONLY).every((k) => all.includes(k)) && Object.values(T.ONLY).join(' ').split(' ').every((k) => T.SCENES.some((x) => x[0] === k)) && T.suits(['No refunds.'], 'dinner', 'No refunds.').length === 1);
    const at = async (title, days) => { const b = new URLSearchParams({ title, hours: '2', min_people: '2', spots: '6' }); for (const x of days) { b.append('oid', ''); b.append('date', day(x)); b.append('time', '19:00'); } return (await A.req('/host/new', b)).to.match(/e\/(\w{10})/)[1]; };
    await at('Sooner poll', [20, 40]); const mid = await at('Middle one', [30]), list = (await A.req('/host')).text; ok("a host's list runs in date order", list.indexOf('Sooner poll') > 0 && list.indexOf('Sooner poll') < list.indexOf('Middle one'));
    let g = (await A.req(`/e/${mid}`, null, { jar: {} })).text; ok('answering is one tap from the top', g.includes('href="#reply"') && g.includes('<form id="reply"') && g.includes('Needs at least 2 people'));
    const rep = (await A.req(`/e/${mid}`, { name: 'One', email: 'one@example.com', status: 'yes' }, { jar: {} })).to.split('?')[0]; g = (await A.req(rep, null, { jar: {} })).text;
    ok('after replying, the form waits to be asked', /<details class="fold own"><summary><h3>Change my answer/.test(g) && /<details class="fold own" open>/.test((await A.req(rep, { name: '', status: 'yes' }, { jar: {} })).text) && /<details class="fold own" open>/.test((await A.req(rep)).text));
    ok('the head count reads clearly', (await A.req(`/host/e/${mid}`)).text.includes('1 going. 5 spots left. You wanted at least 2.')); await A.req(`/e/${mid}`, { name: 'Two', email: 'two@example.com', status: 'yes' }, { jar: {} });
    ok('and stops asking once there are enough', !(await A.req(`/e/${mid}`, null, { jar: {} })).text.includes('Needs at least') && !(await A.req(`/host/e/${mid}`)).text.includes('You wanted'));
    d = A.db(); d.exec("DELETE FROM events WHERE title IN ('Sooner poll', 'Middle one')"); d.close(); }
  // texting it
  { const s = (await A.req('/host/new', { title: 'Tea & toast', hours: '2', oid: '', date: day(9), time: '19:00', shareable: '1', theme: 'plum' })).to.match(/e\/(\w{10})/)[1], body = (t) => decodeURIComponent((t.match(/href="sms:\?&amp;body=([^"]*)"/) || [])[1] || '');
    const says = body((await A.req(`/host/e/${s}`)).text); ok('texting an invite fills in the message', says.startsWith('Tea & toast, ') && says.endsWith(`Can you make it? ${A.base}/e/${s}`));
    const mine = (await A.req(`/e/${s}`, { name: 'Texter', email: 'texter@example.com', status: 'yes' }, { jar: {} })).to.split('?')[0]; ok('a guest texts their own link', /Want to come\? http\S+\?from=\w+-\w{12}$/.test(body((await A.req(mine, null, { jar: {} })).text)));
    const pic = (await A.req(`/e/${s}`, null, { jar: {} })).text.match(/og:image" content="([^"]*)"/)[1], got = await fetch(pic); ok('a texted link has a picture', pic === `${A.base}/cards/plum.jpg` && got.status === 200 && got.headers.get('content-type') === "image/jpeg" && (await got.arrayBuffer()).byteLength < 150e3);
    d = A.db(); d.exec("DELETE FROM events WHERE title = 'Tea & toast'"); d.close(); }
  // outings and tickets
  const night = (o) => ({ title: 'The band', hours: '3', oid: '', date: day(8), time: '20:00', out: '1', scene: 'stage', location: 'The Venue', ...o });
  r = await A.req('/host/new?t=concert'); ok('an outing asks outing questions', r.text.includes('Meeting up') && r.text.includes('Tickets and cost') && !r.text.includes('Finding the door') && !r.text.includes('>Animals<') && !r.text.includes('Same place as'));
  r = await A.req('/host/new?t=book'); ok('a night in does not', !r.text.includes('Meeting up') && r.text.includes('Does it cost anything?') && r.text.includes('Finding the door'));
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'http://user:pw@tickets.example.com/', 'nope']) assert.equal((await A.req('/host/new', night({ tickets: 'own', link: bad }))).status, 400, bad);
  ok('odd ticket links refused', true);
  ok('a deadline after the event is refused', (await A.req('/host/new', night({ tickets: 'own', buyby: day(9) }))).status === 400);
  r = await A.req('/host/new', night({ tickets: 'own', price: 'About $35', link: 'www.tickets.example.com/band?id=1&x=2', buyby: day(1), d_meet: 'Under the clock', d_after: 'Pie', pay: 'should vanish' })); const s9 = r.to.match(/e\/(\w{10})/)[1];
  r = await A.req(`/e/${s9}`, null, { jar: {} }); ok('guests see who buys, the cost and where the button goes', r.text.includes('Everyone buys their own ticket') && r.text.includes('About $35') && r.text.includes('Tickets at tickets.example.com') && r.text.includes('href="https://www.tickets.example.com/band?id=1&#38;x=2"') && r.text.includes('Get yours by') && !r.text.includes('should vanish'));
  ok('an outing draws a map', r.text.includes('Map of the outing') && r.text.includes('a spot to meet') && r.text.includes('a table for afterward') && !r.text.includes('Floor plan of the party'));
  { const P = await import('../src/plan.js'), x = { out: '1', access: 'No steps to get in.', food: 'Eat before you come.', after: 'Straight home. Bed.', meet: 'Here' }, svg = String(P.plan({ details: x })); ok('the map draws only what is there', Object.keys(P.numbers(x)).join() === 'access,meet' && svg.includes('a bathroom') && !svg.includes('food cart') && !svg.includes('afterward') && !P.numbers({ food: 'No food. Eat first.' }).food); }
  const has = {}, hasnt = {}; await A.req(`/e/${s9}`, { name: 'Ready', email: 'ready@example.com', status: 'yes', tix: '1', ticket: '1' }, { jar: has }); r = await A.req(`/e/${s9}`, { name: 'Notyet', email: 'notyet@example.com', status: 'yes', tix: '1' }, { jar: hasnt }); const l9 = r.to.split('?')[0];
  ok('host sees who has a ticket', (await A.req(`/host/e/${s9}`)).text.includes('1 of 2 who said yes has a ticket'));
  d = A.db(); d.exec(`UPDATE guests SET created = created - 1000*86400*4 WHERE event_id = (SELECT id FROM events WHERE slug = '${s9}')`); d.close(); A.log = '';
  await A.cron(); await wait(1500); await A.cron(); await wait(1500); ok('one email about tickets, only to who needs it', (A.log.match(/Tickets for The band/g) || []).length === 1 && A.q("SELECT nudged FROM guests WHERE name = 'Notyet'")[0].nudged === 1 && A.q("SELECT nudged FROM guests WHERE name = 'Ready'")[0].nudged === 0);
  await A.req(l9, { name: 'Notyet', status: 'yes', tix: '1', ticket: '1' }, { jar: hasnt }); ok('guest ticks it off', A.q("SELECT ticket FROM guests WHERE name = 'Notyet'")[0].ticket === 1);
  const api9 = l9.replace('/r/', '/api/r/'); await fetch(A.base + api9, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Notyet', status: 'yes' }) }); ok('an older engine that knows nothing of tickets leaves it alone', A.q("SELECT ticket FROM guests WHERE name = 'Notyet'")[0].ticket === 1);
  // the host buys, and there are only so many
  r = await A.req('/host/new', night({ title: 'Seats', tickets: 'mine', price: '$40', pay: 'Venmo @me', spots: '2', plus_ones: '1' })); const s10 = r.to.match(/e\/(\w{10})/)[1], id10 = A.q('SELECT id FROM events WHERE slug = ?', s10)[0].id;
  ok('how to pay waits for a reply', !(await A.req(`/e/${s10}`, null, { jar: {} })).text.includes('Venmo') && !(await (await fetch(`${A.base}/api/e/${s10}`)).text()).includes('Venmo'));
  const rush = await Promise.all([1, 2, 3, 4, 5].map((i) => A.req(`/e/${s10}`, { name: 'Rush' + i, email: `rush${i}@example.com`, status: 'yes' }, { jar: {} }))), won = rush.filter((x) => x.status === 303);
  ok('two spots, five people at once, two get in', won.length === 2 && A.q("SELECT COUNT(*) n FROM guests WHERE event_id = ? AND status = 'yes'", id10)[0].n === 2 && rush.some((x) => x.text.includes('Every spot is taken')));
  const w10 = won[0].to.split('?')[0]; r = await A.req(w10, null, { jar: {} }); ok('and then see how', r.text.includes('Venmo @me') && r.text.includes('pay Michael back'));
  ok('no sneaking in a plus one', (await A.req(w10, { name: 'Rush', status: 'yes', plus: '1' }, { jar: {} })).status === 400 && (await A.req(w10, { name: 'Rush', status: 'yes', note: 'hi' }, { jar: {} })).status === 303);
  r = await A.req(`/e/${s10}`, { name: 'Hopeful', email: 'hopeful@example.com', status: 'maybe' }, { jar: {} }); ok('maybe still works when full', r.status === 303);
  await A.req(w10, { name: 'Rush', status: 'yes', tix: '1', ticket: '1' }, { jar: {} }); ok("guests can't mark themselves paid", A.q('SELECT SUM(ticket) n FROM guests WHERE event_id = ?', id10)[0].n === 0);
  const g10 = A.q("SELECT id FROM guests WHERE event_id = ? AND status = 'yes'", id10)[0].id; await A.req(`/host/e/${s10}/ticket`, { guest: g10, on: '1' }); ok('host can', (await A.req(`/host/e/${s10}`)).text.includes('1 of 2 who said yes has paid you back'));
  r = await A.req(`/host/e/${s10}/edit`); ok('editing keeps the ticket details', r.text.includes('value="Venmo @me"') && r.text.includes('value="$40"') && r.text.includes('name="out" value="1"'));
  r = await B.req(`/host/invites/add?url=${encodeURIComponent(`${A.base}/e/${s10}`)}`); ok("Adam's engine shows it's full", r.text.includes('All 2 spots are taken') && r.text.includes('Michael already has the tickets') && r.text.includes('Map of the outing'));
  // hidden place, repeating
  r = await A.req('/host/new', night({ title: 'Secret show', tickets: 'own', link: 'https://venue.example.com/x', hide_location: '1', d_meet: 'By the Venue door', repeat: 'week', buyby: day(6) })); const s11 = r.to.match(/e\/(\w{10})/)[1];
  r = await A.req(`/e/${s11}`, null, { jar: {} }); ok("a hidden place doesn't leak through its ticket link", !r.text.includes('venue.example.com') && !r.text.includes('By the Venue'));
  d = A.db(); d.exec(`UPDATE options SET date = '${day(-1)}' WHERE event_id = (SELECT id FROM events WHERE slug = '${s11}'); UPDATE events SET details = replace(details, '${day(6)}', '${day(-3)}') WHERE slug = '${s11}'`); d.close(); await A.cron(); await wait();
  ok('the ticket deadline moves with a repeat', JSON.parse(A.q("SELECT details FROM events WHERE title = 'Secret show' ORDER BY id DESC LIMIT 1")[0].details).buyby === day(4));
  d = A.db(); d.exec("DELETE FROM events WHERE title IN ('The band', 'Seats', 'Secret show')"); d.close();
  // video game nights: what's set up, and who's bringing what
  { const tpl = (await A.req('/host/new?t=video')).text, plain = (await A.req('/host/new?t=book')).text, out = (await A.req('/host/new?t=concert')).text; ok('video game nights are one kind of night, with room for the setup', tpl.includes('<div id="deck">') && tpl.includes('name="tvs"') && plain.includes('<div id="deck" hidden>') && !out.includes('name="tvs"') && !T.TEMPLATES.kart && !T.TEMPLATES.smash);
    const mk = async (o = {}) => { const b = new URLSearchParams({ t: 'video', title: 'Controllers out', hours: '3', scene: 'console', show_names: '1', tvs: '2', consoles: '3', c_systems: 'Switch 2', d_systems: 'GameCube', d_games: 'Jackbox', oid: '', date: day(9), time: '19:00', ...o }); b.append('c_games', 'Mario Kart'); b.append('c_games', 'Smash Bros'); return (await A.req('/host/new', b)).to.match(/e\/(\w{10})/)[1]; };
    const s = await mk(), at = `/host/e/${s}`, id = A.q('SELECT id FROM events WHERE slug = ?', s)[0].id, rows = () => A.q('SELECT * FROM items WHERE event_id = ? ORDER BY id', id), on = (t) => rows().find((x) => x.title === t), see = async (u) => (await A.req(u, null, { jar: {} })).text, act = (u, b) => A.req(u + '/plan', b, u === at ? {} : { jar: {} });
    const join = async (name, more = {}) => (await A.req(`/e/${s}`, { name, email: `${name.toLowerCase()}@example.com`, names: '1', status: 'yes', ...more }, { jar: {} })).to.split('?')[0];
    let t = await see(`/e/${s}`); ok("the invite says what's on deck", t.includes('Two TVs and three consoles.') && t.includes('Switch 2, GameCube.') && t.includes('Mario Kart, Smash Bros, Jackbox.'));
    const hi = await join('Hildegard'), io = await join('Ignatius', { unlisted: '1' });
    await act(hi, { do: 'add', kind: 'console', title: 'A PlayStation', note: 'Two controllers' }); await act(io, { do: 'add', kind: 'extra', title: 'My own controller' }); await act(at, { do: 'add', kind: 'extra', title: 'A power strip' }); await act(hi, { do: 'add', kind: 'stay', title: 'A cabin' });
    t = await see(hi); ok("guests say what they're bringing", rows().length === 3 && t.includes('A PlayStation') && t.includes('My own controller') && (await A.req(at)).text.includes('Hildegard'));
    ok('names stay off the bring list for anyone off the guest list', !t.includes('Ignatius') && (await A.req(at)).text.includes('Ignatius') && !(await (await fetch(A.base + hi.replace('/r/', '/api/r/'))).text()).includes('Ignatius'));
    await act(io, { do: 'in', item: on('A PlayStation').id }); await act(hi, { do: 'in', item: on('A power strip').id }); ok('a guest can cover what the host asked for', (await A.req(at)).text.includes('Covered by Hildegard') && A.q('SELECT COUNT(*) n FROM item_people WHERE item_id = ?', on('A PlayStation').id)[0].n === 0);
    await act(io, { do: 'off', item: on('A PlayStation').id }); await act(io, { do: 'edit', item: on('A PlayStation').id, rev: '0', title: 'Hijacked' }); ok("and can't touch anyone else's", on('A PlayStation').state === 'set');
    t = await see(`/e/${s}`); const api = await (await fetch(`${A.base}/api/e/${s}`)).text(); ok("before replying, nobody's offers show", t.includes('A power strip') && ![t, api].some((x) => /PlayStation|My own controller|Hildegard/.test(x)));
    r = await B.req(`/host/invites/add?url=${encodeURIComponent(`${A.base}/e/${s}`)}`); ok("Adam's engine shows what's on deck", r.text.includes('Two TVs and three consoles.') && r.text.includes('A power strip'));
    await A.req(hi, { name: 'Hildegard', status: 'no' }, { jar: {} }); t = (await A.req(at)).text; ok('what someone was bringing leaves when they do', on('A PlayStation').state === 'off' && t.includes('No longer coming: A PlayStation (Hildegard)') && !t.includes('Covered by'));
    await A.req(io + '/delete', { x: '1' }, { jar: {} }); ok('and deleting a reply takes it off for good', !on('My own controller'));
    const old = await mk({ tvs: '', consoles: '99', c_systems: '', d_systems: '', d_games: '' }); ok('an impossible number of consoles is ignored', !(await see(`/e/${old}`)).includes('console.') && (await see(`/e/${old}`)).includes('Mario Kart'));
    const d = A.db(); d.exec("DELETE FROM events WHERE title = 'Controllers out'"); d.close(); }

  // trips, and plans that change
  { const { KINDS } = await import('../src/trips.js'), { when } = await import('../src/util.js'), rows = () => A.q('SELECT * FROM items WHERE event_id = ? ORDER BY id', id), who = (i) => A.q('SELECT g.name FROM item_people p JOIN guests g ON g.id = p.guest_id WHERE p.item_id = ?', i).map((x) => x.name).sort().join();
    let r = await A.req('/host/new?t=getaway'); ok('a trip asks when you get back', r.text.includes('name="last"') && r.text.includes('name="trip" value="stay"') && !r.text.includes('name="repeat"') && !(await A.req('/host/new?t=daytrip')).text.includes('name="last"'));
    const trip = (o) => { const b = new URLSearchParams({ t: 'getaway', out: '1', trip: 'stay', title: 'The coast', hours: '10', pitch: '1', show_names: '1', plus_ones: '1', scene: 'town', location: 'A town by the sea' }); for (const [d, l] of o.dates) { b.append('oid', ''); b.append('date', day(d)); b.append('last', l ? day(l) : ''); b.append('time', ''); } for (const [k, v] of o.more || []) b.append(k, v); return A.req('/host/new', b); };
    ok('a trip that ends before it starts is refused', (await trip({ dates: [[20, 18]] })).status === 400);
    r = await trip({ dates: [[20, 23], [27, 30]], more: [['start', '0'], ['start', '99']] }); const s = r.to.match(/e\/(\w{10})/)[1], id = A.q('SELECT id FROM events WHERE slug = ?', s)[0].id, at = `/host/e/${s}`;
    ok('the plan starts with what was ticked', rows().length === 1 && rows()[0].title === 'Book the place to stay' && rows()[0].state === 'set');
    const join = async (name, more = {}) => (await A.req(`/e/${s}`, { name, email: `${name.toLowerCase()}@example.com`, names: '1', ...Object.fromEntries(A.q('SELECT id FROM options WHERE event_id = ?', id).map((o) => ['v_' + o.id, 'yes'])), ...more }, { jar: {} })).to.split('?')[0], see = async (u) => (await A.req(u, null, { jar: {} })).text, act = (u, b) => A.req(u + '/plan', b, u === at ? {} : { jar: {} }), on = (t) => rows().find((x) => x.title === t);
    ok('a range of dates can be voted on', (await see(`/e/${s}`)).includes(` to ${when({ date: day(23) })}`));
    const ada = await join('Adaline'), bo = await join('Bosco'), cy = await join('Cyprian', { unlisted: '1' });
    await act(ada, { do: 'add', kind: 'ride', title: "Adaline's car", room: '1', day: '1', time: '09:00', note: 'Call me on the day' }); await act(bo, { do: 'add', kind: 'stay', title: 'The blue house', room: '4', cost: '$50' }); await act(at, { do: 'add', kind: 'do', title: 'The lighthouse', day: '2', time: '14:00', set: '1' });
    ok('guests add to the plan, and the host settles the ideas', on("Adaline's car").state === 'set' && on('The blue house').state === 'idea' && on('The lighthouse').state === 'set');
    await act(bo, { do: 'settle', item: on('The blue house').id }); await act(bo, { do: 'edit', item: on('The lighthouse').id, rev: '0', title: 'Hijacked' }); await act(bo, { do: 'off', item: on("Adaline's car").id }); ok("guests can't settle, change or remove what isn't theirs", on('The blue house').state === 'idea' && !!on('The lighthouse') && on("Adaline's car").state === 'set');
    const car = on("Adaline's car").id, rush = await Promise.all([bo, cy].map((u) => act(u, { do: 'in', item: car }))); ok('one seat, two people at once, one gets in', who(car).split(',').length === 1 && rush.filter((x) => x.to.includes('p=full')).length === 1);
    for (const u of [bo, cy]) await act(u, { do: 'out', item: car }); await act(cy, { do: 'in', item: car }); const seenBy = await see(bo); ok('someone off the guest list is just a guest on the plan', who(car) === 'Cyprian' && !seenBy.includes('Cyprian') && seenBy.includes('one guest') && (await A.req(at)).text.includes('Cyprian') && !(await (await fetch(A.base + bo.replace('/r/', '/api/r/'))).text()).includes('Cyprian'));
    const before = await see(`/e/${s}`), apiBefore = await (await fetch(`${A.base}/api/e/${s}`)).text(); ok('before replying, only what the host settled shows', before.includes('The lighthouse') && ![before, apiBefore].some((t) => /Adaline|blue house|Call me/.test(t)));
    d = A.db(); d.exec(`UPDATE events SET hide_location = 1 WHERE id = ${id}`); d.close(); ok('a hidden place hides the plan too', !(await see(`/e/${s}`)).includes('The lighthouse')); d = A.db(); d.exec(`UPDATE events SET hide_location = 0 WHERE id = ${id}`); d.close();
    const light = on('The lighthouse').id; await act(bo, { do: 'in', item: light }); await act(bo, { do: 'seen' }); await wait(20);
    await act(at, { do: 'edit', item: light, rev: on('The lighthouse').rev, title: 'The lighthouse', day: '3', time: '10:00' }); let t = await see(bo); ok('a change waits on your page until you say got it', t.includes('Since you last looked') && t.includes('Now Day 3, 10 am. It was Day 2, 2 pm.'));
    ok('something you said yes to asks again if it moves', t.includes('This moved after you said yes. It was Day 2, 2 pm') && t.includes('Still works')); await act(bo, { do: 'still', item: light }); await act(bo, { do: 'seen' }); t = await see(bo); ok('and stops asking once you answer', !t.includes('This moved after') && !t.includes('Since you last looked'));
    r = await act(at, { do: 'edit', item: light, rev: '0', title: 'Typed over', day: '1' }); ok('two people typing at once lose nothing', r.to.includes('p=stale') && !!on('The lighthouse'));
    await act(bo, { do: 'in', item: on('Book the place to stay').id }); await act(bo, { do: 'done', item: on('Book the place to stay').id }); ok('a job can be taken and finished', on('Book the place to stay').done === 1);
    await act(at, { do: 'settle', item: on('The blue house').id }); await act(at, { do: 'off', item: light }); ok('off the plan is not gone', !!on('The lighthouse') && (await A.req(at)).text.includes('Put it back')); await act(at, { do: 'back', item: light }); ok('and comes back as it was', on('The lighthouse').state === 'set' && who(light) === 'Bosco');
    // the dates get picked, then move
    const opt = A.q('SELECT id FROM options WHERE event_id = ? ORDER BY date', id)[0].id; await A.req(at + '/lock', { option: opt, time: '' }); t = await see(bo); ok('days become dates once the trip has some', t.includes(when({ date: day(22) })) && t.includes(`${when({ date: day(20) })} to ${when({ date: day(23) })}`));
    const ics = await see(bo + '/invite.ics'); ok('the calendar file covers the whole trip', ics.includes(`DTSTART;VALUE=DATE:${day(20).replace(/-/g, '')}`) && ics.includes(`DTEND;VALUE=DATE:${day(24).replace(/-/g, '')}`));
    A.log = ''; await A.req(at + '/edit', { t: 'getaway', out: '1', trip: 'stay', pitch: '1', title: 'The coast', hours: '10', show_names: '1', plus_ones: '1', scene: 'town', oid: opt, date: day(21), last: day(22), time: '' }); t = (await A.req(at)).text;
    ok('when the dates move, the plan moves with them', (await see(bo)).includes(`The dates: ${when({ date: day(21), last: day(22) })}`) && on('The lighthouse').day === 3 && t.includes('past the last day') && t.includes('One thing doesn&#39;t fit the dates')); ok('the plan survives an edit', rows().length === 4);
    await wait(); ok('plan changes never email anyone by themselves', !/About The coast/.test(A.log) && t.includes('Email this to everyone coming') && t.includes('A few things on the plan have changed'));
    await A.req(at + '/tell', { text: 'Things moved.' }); await wait(1500); ok('the host sends them when it suits', A.log.includes('Subject: About The coast') && !(await A.req(at)).text.includes('Email this to everyone coming'));
    // people change their minds
    await act(cy, { do: 'seen' }); await wait(20); await A.req(ada, { name: 'Adaline', status: 'no' }, { jar: {} }); ok("a driver who can't come takes their car, and passengers find out", on("Adaline's car").state === 'off' && (await see(cy)).includes('Off the plan: Adaline&#39;s car'));
    await A.req(bo + '/delete', {}, { jar: {} }); ok('deleting a reply takes your name off the plan, and keeps what was settled', who(light) === '' && on('The blue house').by === null && on('The blue house').state === 'set' && !(await A.req(at)).text.includes('Bosco'));
    await A.req(ada + '/delete', {}, { jar: {} }); ok('and a ride keeps nothing of its driver', !rows().some((x) => /Adaline|Call me/.test(JSON.stringify(x))));
    // from another engine, and when it's only the host's plan
    const inv = `${A.base}/e/${s}`; r = await B.req(`/host/invites/add?url=${encodeURIComponent(inv)}`); ok("Adam's engine shows the trip", r.text.includes(`to ${when({ date: day(22) })}`)); r = await B.req(`/host/invites/add?url=${encodeURIComponent(inv)}`, { name: 'Adam', status: 'yes' }); t = (await B.req(r.to.split('?')[0])).text; ok('and the plan, with a way to join in', t.includes('The blue house') && t.includes('Add to the plan, or take a seat') && !t.includes('value="add"')); await B.req(r.to.split('?')[0] + '/delete', {});
    const solo = (await trip({ dates: [[20, 21]] })).to, s2 = solo.match(/e\/(\w{10})/)[1]; d = A.db(); d.exec(`UPDATE events SET details = json_set(details, '$.solo', '1') WHERE slug = '${s2}'`); d.close(); const dee = (await A.req(`/e/${s2}`, { name: 'Dee', email: 'dee@example.com', status: 'yes' }, { jar: {} })).to.split('?')[0]; await A.req(dee + '/plan', { do: 'add', kind: 'do', title: 'Sneaky' }, { jar: {} }); ok('a host can keep the plan to themselves', !(await see(dee)).includes('value="add"') && !A.q("SELECT 1 FROM items WHERE title = 'Sneaky'").length);
    r = await A.req(dee + '/plan', { do: 'add', kind: 'constructor', title: 'x' }, { jar: {} }); ok('nonsense on the plan does no harm', r.status === 303 && Object.keys(KINDS).length === 9);
    d = A.db(); d.exec(`UPDATE events SET purged = 0 WHERE id = ${id}; UPDATE items SET note = 'from a guest', host = 0 WHERE id = ${on('The blue house').id}; UPDATE options SET date = '${day(-45)}', last = '${day(-41)}' WHERE event_id = ${id}`); d.close(); await A.cron(); await wait(); ok('a plan forgets who did what, with the emails', !A.q('SELECT 1 FROM item_people p JOIN items i ON i.id = p.item_id WHERE i.event_id = ?', id).length && on('The blue house').note === '');
    // searches, perks and the cost engine
    { const S = await import('../src/search.js'), C = await import('../src/costs.js'), w = { where: 'Lisbon, Portugal', from: '2027-02-10', to: '2027-02-13', people: 5, trip: 'stay' }, u = (k, o) => S.searches(k, { ...w, ...o }).map((x) => x[2]);
      ok('searches carry the place, the dates and the head count', u('ride')[0].includes('Flights%20to%20Lisbon%2C%20Portugal%20on%202027-02-10%20through%202027-02-13') && u('ride')[1] === 'https://www.kayak.com/cars/Lisbon,Portugal/2027-02-10/2027-02-13' && u('stay')[1] === 'https://www.airbnb.com/s/Lisbon--Portugal/homes?checkin=2027-02-10&checkout=2027-02-13&adults=5' && !u('ride', { trip: 'day', to: w.from })[0].includes('flights') && !u('stay', { to: w.from }).length);
      const P = (t, c = 'USD') => { const r = C.readPrice(t, c); return r && `${r.low}/${r.high}/${r.per}`; }; ok('prices on the plan can be read', P('About $60 a night') === '6000/6000/pnight' && P('$1,200') === '120000/120000/person' && P('$40 to $60') === '4000/6000/person' && P('Free') === '0/0/person' && P('€50') === null && P('ask me') === null);
      const item = (id, kind, state, cost, o) => ({ id, kind, state, cost, title: `T${id}`, day: 1, nights: 0, ...o }), E = (o) => ({ items: [], costs: [], budget: '{"cushion":0}', going: 3, min_people: 0, final: { date: '2027-02-10', last: '2027-02-13' }, options: [], ...o }), sum = (ev, n) => { const e = C.estimate(ev, undefined, n); return [Math.round(e.low), Math.round(e.high)].join('/'); };
      ok('two places to stay count once, from cheapest to dearest', sum(E({ items: [item(1, 'stay', 'idea', '$60 a night'), item(2, 'stay', 'idea', '$45 a night')] })) === '13500/18000' && sum(E({ items: [item(1, 'stay', 'set', '$60 a night'), item(2, 'stay', 'idea', '$45 a night')] })) === '18000/18000');
      const gas = { id: 1, item_id: null, label: 'Gas', low: 12000, high: 12000, per: 'group', count: 1, role: '', status: 'guess', pays: 'back' }; ok('shared costs spread out as more people come', sum(E({ costs: [gas] }), 4) === '3000/3000' && sum(E({ costs: [gas] }), 6) === '2000/2000' && sum(E({ costs: [{ ...gas, pays: 'gift' }] }), 4) === '0/0');
      ok('optional things and ideas stay out of the total', sum(E({ items: [item(1, 'do', 'idea', '$30'), item(2, 'do', 'set', '$20')] })) === '2000/2000'); }
    { const r0 = await trip({ dates: [[20, 23]], more: [['dest', 'Lisbon, Portugal']] }), sl = r0.to.match(/e\/(\w{10})/)[1], H = `/host/e/${sl}`, cost = (b) => A.req(H + '/costs', b), eid = A.q('SELECT id FROM events WHERE slug = ?', sl)[0].id, pub = async () => (await A.req(`/e/${sl}`, null, { jar: {} })).text;
      const meg = (await A.req(`/e/${sl}`, { name: 'Megara', email: 'meg@example.com', status: 'yes', names: '1' }, { jar: {} })).to.split('?')[0]; let g = await see(meg); ok('a guest gets searches, and the advice that goes with them', g.includes('google.com/travel/flights') && g.includes('airbnb.com/s/Lisbon--Portugal') && g.includes('Be careful with basic economy') && g.includes('Book with the airline itself') && g.includes('Is trip insurance worth it?') && g.includes('spliit.app') && g.includes('splitwise.com') && g.includes('samsungfood.com'));
      const out = [...g.matchAll(/href="(https:[^"]*)"/g)].map((x) => x[1]); ok('a search never says who is going', out.length > 6 && !out.some((x) => /Megara|meg%40|meg@|aid=|affiliate|utm_|tag=/i.test(x)) && !(await pub()).includes('google.com/travel'));
      await A.req(meg + '/plan', { do: 'add', kind: 'perk', title: 'Airline status', room: '2' }, { jar: {} }); await A.req(meg + '/plan', { do: 'add', kind: 'been', title: "I've been there before" }, { jar: {} }); g = (await A.req(H)).text; ok('people can share a perk, and say they have been before', g.includes('Airline status (Megara)') && g.includes('I&#39;ve been there before (Megara)') && !(await pub()).includes('Airline status')); await A.req(H + '/plan', { do: 'in', item: A.q("SELECT id FROM items WHERE event_id = ? AND kind = 'been'", eid)[0].id }); ok('and someone else can say me too', A.q("SELECT host_in FROM items WHERE event_id = ? AND kind = 'been'", eid)[0].host_in === 1);
      await A.req(H + '/plan', { do: 'add', kind: 'stay', title: 'The tall house', cost: '$100 a night', day: '1', set: '1' }); const it = A.q("SELECT id FROM items WHERE event_id = ? AND kind = 'stay'", eid)[0].id; ok('the cost page reads the plan', (await A.req(H + '/costs')).text.includes('About $300 to $330 per person') && (await A.req(H)).text.includes('About $300 to $330 per person'));
      await cost({ do: 'line', item: it, low: '150', per: 'night', count: '2', pays: 'back', status: 'booked' }); g = (await A.req(H + '/costs')).text; ok('the host can put in a better number', g.includes('About $450 to $495 per person') && g.includes('If more or fewer come') && g.includes('Booked so far: $450 each'));
      await A.req(H + '/plan', { do: 'edit', item: it, rev: A.q('SELECT rev FROM items WHERE id = ?', it)[0].rev, title: 'The tall house', cost: '$120 a night', day: '1' }); ok("and is told when the plan's price moves", (await A.req(H + '/costs')).text.includes('The plan now says $120 a night')); await cost({ do: 'plan', item: it }); ok("and can take the plan's again", (await A.req(H + '/costs')).text.includes('About $360 to $396 per person'));
      await cost({ do: 'fuel', miles: '300', eff: '30', price: '4', cars: '1' }); await cost({ do: 'forgot', label: 'Travel insurance' }); g = A.q('SELECT label, low, high FROM costs WHERE event_id = ?', eid); ok('gas and insurance work themselves out', g.find((x) => x.label === 'Gas or charging').low === 4000 && g.find((x) => x.label === 'Travel insurance').low === 1520 && g.find((x) => x.label === 'Travel insurance').high === 3800); ok('nonsense amounts are refused', (await cost({ do: 'line', label: 'Odd', low: '12.345.6' })).to.includes('badnum') && (await cost({ do: 'constructor' })).status === 303);
      ok('guests see no costs until the host says so', !(await see(meg)).includes('What it might cost') && !/"estimate":\{/.test(await (await fetch(`${A.base}/api/e/${sl}`)).text())); await cost({ do: 'settings', cushion: '10', cur: 'USD', cap: '77', heads: '0' }); await cost({ do: 'show', on: '1' }); g = await pub(); ok('and then only the outline', g.includes('What it might cost') && g.includes('per person, with 2 people') && g.includes('not a bill') && g.includes('<dt>Gas or charging') && !g.includes('Everything else</dt>') && !g.includes('A guess') && !g.includes('$77')); ok("a friend's cost page is theirs alone", (await A.req(H + '/costs', null, { jar: {} })).status === 303 && (await A.req(`/mine/host/e/${sl}/costs`, null, { jar: {} })).to === '/mine');
      await A.req(meg + '/delete', {}, { jar: {} }); ok('perks and tips go when the person does', !A.q("SELECT 1 FROM items WHERE event_id = ? AND kind IN ('perk', 'been')", eid).length); }
    // camping: roles, or keeping it loose
    { const mk = async (style, more = {}) => (await A.req('/host/new', { t: 'cabin', out: '1', trip: 'stay', title: 'Under trees', hours: '10', pitch: '1', show_names: '1', scene: 'camp', style, oid: '', date: day(40), last: day(42), time: '10:00', ...more })).to.match(/e\/(\w{10})/)[1], see = async (u) => (await A.req(u, null, { jar: {} })).text;
      ok('a camping trip asks how planned it is', (await A.req('/host/new?t=cabin')).text.includes('value="roles" checked') && !(await A.req('/host/new?t=getaway')).text.includes('name="style"'));
      const s = await mk('roles'), H = `/host/e/${s}`, eid = A.q('SELECT id FROM events WHERE slug = ?', s)[0].id, rows = () => A.q('SELECT * FROM items WHERE event_id = ? ORDER BY id', eid), on = (t) => rows().find((x) => x.title === t), act = (u, b) => A.req(u + '/plan', b, u === H ? {} : { jar: {} }), dd = (n) => { const x = new Date(day(n) + 'T00:00:00Z'); return `${x.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })} ${x.getUTCDate()}`; };
      const join = async (name, more = {}) => (await A.req(`/e/${s}`, { name, email: `${name.toLowerCase()}@example.com`, names: '1', status: 'yes', ...more }, { jar: {} })).to.split('?')[0], wi = await join('Wilhelmina'), xa = await join('Xanthippe', { unlisted: '1' });
      let t = await see(wi); ok('a camping trip starts with roles, each with its daily time', rows().filter((x) => x.kind === 'role').length === 6 && t.includes('About 45 minutes a day') && t.includes('About an hour and a half a day') && t.includes('About 2 hours on the first and last day') && t.includes('Shared out, it comes to about'));
      const fire = on('Fire keeper').id, two = new URLSearchParams({ do: 'in', item: fire, some: '1' }); two.append('days', '1'); two.append('days', '3'); two.append('days', '99'); await act(wi, two); t = await see(xa);
      ok('a role can be taken for just some days', A.q('SELECT days FROM item_people WHERE item_id = ?', fire)[0].days === '1,3' && t.includes(`Wilhelmina (${dd(40)} and ${dd(42)})`)); ok('the plan says which days are still open', t.includes(`Still open: ${dd(41)}<`));
      await act(xa, { do: 'in', item: fire, some: '1', days: '2' }); t = await see(wi); ok('and when none are', !t.includes('Still open') && t.includes('a guest (') && !t.includes('Xanthippe')); await act(wi, { do: 'in', item: fire, some: '1' }); ok('no days picked changes nothing', A.q("SELECT days FROM item_people WHERE item_id = ? ORDER BY at", fire).some((x) => x.days === '1,3'));
      await act(wi, { do: 'add', kind: 'role', title: 'Keeper of the coffee', mins: '15', room: '1', note: 'Pour-over' }); await act(wi, { do: 'edit', item: fire, rev: String(on('Fire keeper').rev), title: 'Hijacked' }); t = await see(xa); ok('anyone can add their own role', on('Keeper of the coffee').mins === 15 && t.includes('About 15 minutes a day') && !!on('Fire keeper')); await act(H, { do: 'edit', item: fire, rev: String(on('Fire keeper').rev), title: 'Fire keeper', mins: '30', room: '2' }); ok("the host can change a role's time", on('Fire keeper').mins === 30 && on('Fire keeper').room === 2);
      await act(wi, { do: 'help', on: '1' }); await act(wi, { do: 'help', on: '1' }); ok('a helper needs no job', rows().filter((x) => x.kind === 'help').length === 1 && (await see(xa)).includes('Happy to help wherever:</b> Wilhelmina')); ok('roles stay private before replying', !/Wilhelmina|Keeper of the coffee/.test(await see(`/e/${s}`) + await (await fetch(`${A.base}/api/e/${s}`)).text()));
      r = await B.req(`/host/invites/add?url=${encodeURIComponent(`${A.base}/e/${s}`)}`); ok("Adam's engine opens a camping trip", r.status === 200 && r.text.includes('There are a few roles going'));
      const opt = A.q('SELECT id FROM options WHERE event_id = ?', eid)[0].id, flip = (style) => A.req(H + '/edit', { t: '', out: '1', trip: 'stay', pitch: '1', title: 'Under trees', hours: '10', show_names: '1', scene: 'camp', style, oid: opt, date: day(40), last: day(42), time: '10:00' }); await act(H, { do: 'off', item: on('Dishes').id }); await flip('loose'); t = await see(xa);
      ok('keeping it loose leaves the roles out', t.includes('The list') && !t.includes('Breakfast crew') && !t.includes('Add your own role') && t.includes('Fire keeper')); await flip('roles'); t = await see(xa); ok('switching back loses nothing', t.includes('Breakfast crew') && t.includes('Keeper of the coffee') && rows().filter((x) => x.kind === 'role').length === 7 && on('Dishes').state === 'off');
      await A.req(wi, { name: 'Wilhelmina', status: 'no' }, { jar: {} }); ok("someone who can't come frees their days", !A.q('SELECT * FROM item_people p JOIN guests g ON g.id = p.guest_id WHERE g.name = ?', 'Wilhelmina').length && on('Happy to help').state === 'off' && (await A.req(H)).text.includes('could use someone'));
      const l = await mk('loose'), lid = A.q('SELECT id FROM events WHERE slug = ?', l)[0].id; ok('a loose trip has no roles to begin with', !A.q("SELECT * FROM items WHERE event_id = ? AND kind = 'role'", lid).length && (await A.req(`/host/e/${l}`)).text.includes('pitch in wherever'));
      const x = A.db(); x.exec("DELETE FROM events WHERE title = 'Under trees'"); x.close(); }
    // who can drive
    { const mk = async (miles) => (await A.req('/host/new', { t: 'roadtrip', out: '1', trip: 'road', title: 'The long way', hours: '10', pitch: '1', show_names: '1', scene: 'van', miles, oid: '', date: day(30), last: day(33), time: '09:00' })).to.match(/e\/(\w{10})/)[1];
      const s = await mk('340'), H = `/host/e/${s}`, eid = A.q('SELECT id FROM events WHERE slug = ?', s)[0].id, see = async (u) => (await A.req(u, null, { jar: {} })).text, go = (u, b) => A.req(u + '/plan', { do: 'drive', ...b }, u === H ? {} : { jar: {} }), all = () => A.q("SELECT * FROM items WHERE event_id = ? AND kind = 'drive' AND state <> 'off'", eid);
      const join = async (name, status) => (await A.req(`/e/${s}`, { name, email: `${name.toLowerCase()}@example.com`, names: '1', status }, { jar: {} })).to.split('?')[0], lu = await join('Lucinda', 'yes'), mo = await join('Montague', 'maybe'), ne = await join('Nehemiah', 'yes');
      await go(lu, { hours: '2', note: 'Not after dark' }); await go(lu, { hours: '3', note: 'Not after dark' }); await go(mo, { hours: '4' }); for (const bad of ['5', '-1', 'x', '']) await go(ne, { hours: bad }); await A.req(ne + '/plan', { do: 'add', kind: 'drive', title: 'Sneaky' }, { jar: {} });
      let t = await see(ne); ok("anyone coming can say how long they'd drive", all().length <= 2 && t.includes('up to 3 hours at a stretch. Not after dark') && t.includes('Montague'));
      ok('the plan says whether the drive is covered', t.includes('about 340 miles, so roughly 6 hours') && t.includes('gets you about 165 miles') && t.includes("Maybes aren&#39;t counted")); await go(H, { hours: '4' }); ok('and it changes as people offer', (await see(ne)).includes('One turn each covers it.'));
      ok('the drive stays private before replying', !/Lucinda|at a stretch/.test(await see(`/e/${s}`)) && !/Lucinda|Can drive/.test(await (await fetch(`${A.base}/api/e/${s}`)).text()));
      await go(H, { hours: '0' }); await go(ne, { hours: '0' }); t = (await A.req(H)).text; ok('not wanting to drive leaves no trace', all().length === 2 && !/rather not[^<]*Nehemiah|Nehemiah[^<]*rather not/.test(t));
      await A.req(lu, { name: 'Lucinda', status: 'no' }, { jar: {} }); ok("a driver who drops out isn't counted", all().length === 1 && (await A.req(H)).text.includes('Nobody has said they&#39;d drive yet.'));
      { const v = await mk('340'), V = `/host/e/${v}`, join2 = async (name) => (await A.req(`/e/${v}`, { name, email: `${name.toLowerCase()}2@example.com`, names: '1', status: 'yes' }, { jar: {} })).to.split('?')[0], put = (u, b) => A.req(u + '/plan', b, u === V ? {} : { jar: {} });
        const a = await join2('Ottoline'), b = await join2('Percival'); await put(a, { do: 'add', kind: 'ride', title: 'The blue wagon', room: '3' }); await put(a, { do: 'add', kind: 'ride', title: 'The 9:15 train', room: '9' }); ok('one car and a train is still one van', (await see(a)).includes('a van on the road'));
        await put(V, { do: 'add', kind: 'ride', title: 'The hatchback', room: '2' }); const wagon = A.q("SELECT i.id FROM items i JOIN events e ON e.id = i.event_id WHERE e.slug = ? AND i.title = 'The blue wagon'", v)[0].id; await put(b, { do: 'in', item: wagon }); await go(a, { hours: '4' }); await go(b, { hours: '3' });
        t = await see(b); ok('two cars are drawn, each with its own seats', t.includes('2 cars on the road. 2 of 4 seats taken in The blue wagon, 1 of 3 seats taken in The hatchback') && (await A.req(V)).text.includes('2 cars on the road'));
        ok('each car needs its own drivers', t.includes('The blue wagon: one turn each covers it.') && t.includes('The hatchback: nobody in it has said how long') && t.includes('in your car, with one turn each')); ok('a guest who has not replied sees no cars', !/wagon|cars on the road/.test(await see(`/e/${v}`))); }
      const s2 = await mk('about a lot'); ok('a distance that makes no sense is left out', !(await A.req(`/host/e/${s2}`)).text.includes('NaN') && (await A.req(`/host/e/${s2}`)).text.includes('Add the distance'));
      const x = A.db(); x.exec("DELETE FROM events WHERE title = 'The long way'"); x.close(); }
    d = A.db(); d.exec("DELETE FROM events WHERE title = 'The coast'"); d.close(); ok('deleting a trip deletes its plan', !rows().length); }
  // being seen is the guest's call
  const open_ = (o) => ({ title: 'Seen', hours: '2', oid: '', date: day(8), time: '19:00', ...o });
  r = await A.req('/host/new', open_({ show_names: '1' })); const sN = r.to.match(/e\/(\w{10})/)[1]; r = await A.req(`/e/${sN}`, null, { jar: {} });
  ok('guests are told who sees their name', r.text.includes("can see each other's names") && r.text.includes('Keep my name off the list'));
  const say = (s, name, more) => A.req(`/e/${s}`, { name, email: `${name.toLowerCase()}@example.com`, status: 'yes', ...more }, { jar: {} });
  await say(sN, 'Loudandproud', { names: '1' }); const shy = (await say(sN, 'Shyone', { names: '1', unlisted: '1' })).to.split('?')[0]; const third = (await say(sN, 'Thirdone', { names: '1' })).to.split('?')[0];
  const peek = async (u) => (await A.req(u, null, { jar: {} })).text, seen = await peek(third);
  ok('a name can stay off the list', seen.includes('Loudandproud') && !seen.includes('Shyone') && !JSON.stringify(await (await fetch(A.base + third.replace('/r/', '/api/r/'))).json()).includes('Shyone') && (await A.req(`/host/e/${sN}`)).text.includes('Not on the guest list'));
  r = await A.req(shy, null, { jar: {} }); ok('the box stays checked', /name="unlisted" value="1" checked/.test(r.text)); await A.req(shy, { name: 'Shyone', status: 'yes', names: '1' }, { jar: {} }); ok('and can be unchecked later', (await peek(third)).includes('Shyone'));
  r = await A.req('/host/new', open_({ title: 'Later' })); const sL = r.to.match(/e\/(\w{10})/)[1], oL = A.q('SELECT o.id FROM options o JOIN events e ON e.id = o.event_id WHERE e.slug = ?', sL)[0].id; r = await A.req(`/e/${sL}`, null, { jar: {} }); const promised = r.text.includes('Other guests won&#39;t see your name');
  await say(sL, 'Earlybird'); await A.req(`/host/e/${sL}/edit`, open_({ title: 'Later', oid: String(oL), show_names: '1' })); const late = (await say(sL, 'Latecomer', { names: '1' })).to.split('?')[0], after = await peek(late);
  ok('turning the list on later reveals nobody', promised && after.includes('Latecomer') && !after.includes('Earlybird'));
  await fetch(`${A.base}/api/e/${sN}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Oldengine', status: 'yes' }) }); ok("an engine that can't say it told them lists nobody", A.q("SELECT listed FROM guests WHERE name = 'Oldengine'")[0].listed === 0 && !(await peek(third)).includes('Oldengine'));
  r = await B.req(`/host/invites/add?url=${encodeURIComponent(`${A.base}/e/${sN}`)}`); ok('another engine passes the choice along', r.text.includes('Keep my name off the list'));
  d = A.db(); d.exec("DELETE FROM events WHERE title IN ('Seen', 'Later')"); d.close();
  // open to asks
  const rsvp = (s, name, more, jar = {}) => A.req(`/e/${s}`, { name, email: `${name.toLowerCase()}@example.com`, status: 'yes', ...more }, { jar });
  const phoneFor = async (name) => { const jar = {}; { const x = A.db(); x.exec(`UPDATE passes SET created = created - 1200000 WHERE phone = 0`); x.close(); } await A.req('/mine', { email: `${name.toLowerCase()}@example.com` }, { jar: {} }); await A.req('/mine/' + A.q('SELECT token FROM passes WHERE phone = 0 AND email = ? ORDER BY created DESC LIMIT 1', `${name.toLowerCase()}@example.com`)[0].token, null, { jar }); return jar; };
  const mk = async (o, at = '/host', jar) => (await A.req(at + '/new', { title: 'Plain', hours: '2', oid: '', date: day(8), time: '19:00', ...o }, jar && { jar })).to.match(/e\/(\w{10})/)[1], idOf = (s) => A.q('SELECT id FROM events WHERE slug = ?', s)[0].id;
  const o1 = await mk({ title: 'First thing' });
  r = await A.req(`/e/${o1}`, null, { jar: {} }); ok('nobody is signed up for open events by default', r.text.includes('Show me other things I can ask about') && !/name="openok" value="1" checked/.test(r.text));
  await rsvp(o1, 'Wants', { openok: '1' }); await rsvp(o1, 'Quiet'); const jw = await phoneFor('Wants'), jq = await phoneFor('Quiet');
  ok('only people who asked are kept', A.q('SELECT email FROM known').map((x) => x.email).join() === 'wants@example.com');
  const o2 = await mk({ title: 'Open night', open: 'known', area: 'Up north', location: '77 Exact Ave', description: 'Buzz 77 twice', d_food: 'Stew', d_door: 'Blue gate', d_map: '77 Exact Ave', show_names: '1' }), i2 = idOf(o2); await rsvp(o2, 'Invitee', { names: '1' });
  const shut2 = await mk({ title: 'Closed night' }), at2 = `/mine/open/${i2}`;
  r = await A.req('/mine', null, { jar: jw }); ok('open events show, closed ones never do', r.text.includes('Open night') && r.text.includes('Up north') && !r.text.includes('Closed night') && (await A.req(`/mine/open/${idOf(shut2)}`, null, { jar: jw })).status === 404);
  ok('and only to people who asked to see them', !(await A.req('/mine', null, { jar: jq })).text.includes('Open night') && (await A.req(at2, null, { jar: jq })).status === 404 && (await A.req(at2, {}, { jar: jq })).status === 404 && (await A.req(at2, null, { jar: {} })).to === '/mine');
  const pub = await A.req('/', null, { jar: {} }), secret = /Exact Ave|Buzz|Blue gate|Invitee/; r = await A.req(at2, null, { jar: jw });
  ok('an open event keeps the address, the names and the link back', r.text.includes('Stew') && r.text.includes('Up north') && !secret.test(r.text.replace(/&#\d+;/g, '')) && !r.text.includes(o2) && !(await A.req('/mine', null, { jar: jw })).text.includes(o2) && !pub.text.includes('Open night'));
  ok('guests are told when an event is open', (await A.req(`/e/${o2}`, null, { jar: {} })).text.includes('past guests can ask to come to this one') && !(await A.req(`/e/${shut2}`, null, { jar: {} })).text.includes('past guests can ask to come to this one') && (await (await fetch(`${A.base}/api/e/${o2}`)).json()).event.open === 'known');
  await wait(); A.log = ''; r = await A.req(at2, { note: 'I bring <b>pie</b>' }, { jar: jw }); await A.req(at2, { note: 'again' }, { jar: jw }); await A.req(at2 + '/undo', {}, { jar: jw }); ok('asking can be taken back', !(await A.req(`/host/e/${o2}`)).text.includes('Asking to come'));
  await A.req(at2, { note: 'I bring <b>pie</b>' }, { jar: jw }); await wait(1500); ok('asking emails the host once', (A.log.match(/Subject: Wants asked to come/g) || []).length === 1);
  const pg = await A.req(`/host/e/${o2}`), askId = A.q("SELECT id FROM asks WHERE status = 'new'")[0].id; ok('host sees who is asking', pg.text.includes('Asking to come') && pg.text.includes('&#60;b&#62;pie') && (await A.req('/host')).text.includes('1 asking') && !A.q("SELECT 1 x FROM guests WHERE event_id = ? AND name = 'Wants'", i2).length);
  await Promise.all([1, 2].map(() => A.req(`/host/e/${o2}/ask`, { ask: String(askId), say: 'yes' }))); await wait(1500);
  const inn = A.q("SELECT * FROM guests WHERE event_id = ? AND name = 'Wants'", i2); ok('a yes makes them a guest, once', inn.length === 1 && inn[0].status === 'yes' && (A.log.match(/Subject: You're in: Open night/g) || []).length === 1);
  ok('but not on the list until they say so', inn[0].listed === 0); r = await A.req(at2, null, { jar: jw }); ok('and then they see the rest', r.to === `/mine/e/${inn[0].id}` && (await A.req(r.to, null, { jar: jw })).text.includes('77 Exact Ave'));
  await A.req(`/host/e/${o2}/remove`, { guest: String(inn[0].id) }); ok('someone taken off the list is not offered it again', !(await A.req('/mine', null, { jar: jw })).text.includes('Open night') && (await A.req(at2, {}, { jar: jw })).status === 404);
  const o3 = await mk({ title: 'Passed on', open: 'all' }), i3 = idOf(o3); await A.req(`/mine/open/${i3}`, { note: 'secretnote' }, { jar: jw }); A.log = '';
  await A.req(`/host/e/${o3}/ask`, { ask: String(A.q('SELECT id FROM asks WHERE event_id = ?', i3)[0].id), say: 'full' }); await wait(1500);
  ok('a pass is kind, and already written', (A.log.match(/Subject: About Passed on/g) || []).length === 1 && !(await A.req('/mine', null, { jar: jw })).text.includes('Passed on') && A.q('SELECT note FROM asks WHERE event_id = ?', i3)[0].note === '');
  const o4 = await mk({ title: 'Called off', open: 'known' }); await A.req(`/mine/open/${idOf(o4)}`, {}, { jar: jw }); A.log = ''; await A.req(`/host/e/${o4}/cancel`, {}); await wait(1500); ok('nobody is left waiting on a canceled event', /Subject: About Called off/.test(A.log) && !(await A.req('/mine', null, { jar: jw })).text.includes('Called off'));
  const o5 = await mk({ title: 'Tiny', open: 'known', spots: '1' }); await rsvp(o5, 'Taken'); ok('a full event stops taking asks', !(await A.req('/mine', null, { jar: jw })).text.includes('Tiny'));
  const solo = (await A.req('/host/new?t=blank')).text;
  // whose guest is whose
  await A.req('/host/settings/hosts', { name: 'Wren', email: 'wren@example.com' }); const jr = {}; await A.req('/mine/' + A.q("SELECT token FROM passes WHERE email = 'wren@example.com'")[0].token, null, { jar: jr });
  ok('the choice about other hosts waits until there are some', solo.includes('My past guests can ask') && !solo.includes('Any host&#39;s past guests') && (await A.req('/host/new?t=blank')).text.includes('Any host&#39;s past guests'));
  const w1 = await mk({ title: 'Wren knows', open: 'known' }, '/mine/host', jr), w2 = await mk({ title: 'Wren anyone', open: 'all' }, '/mine/host', jr);
  r = await A.req('/mine', null, { jar: jw }); ok("one host's guests don't see another's unless it's open to everyone here", !r.text.includes('Wren knows') && r.text.includes('Wren anyone') && (await A.req(`/mine/open/${idOf(w1)}`, {}, { jar: jw })).status === 404);
  await A.req(`/mine/open/${idOf(w2)}`, {}, { jar: jw }); const wa = String(A.q('SELECT id FROM asks WHERE event_id = ?', idOf(w2))[0].id);
  await A.req('/mine/host/e/' + o3 + '/ask', { ask: wa, say: 'yes' }, { jar: jr }); await A.req('/mine/host/e/' + w1 + '/ask', { ask: wa, say: 'yes' }, { jar: jr }); ok('only the right event can answer', A.q('SELECT status FROM asks WHERE id = ?', Number(wa))[0].status === 'new');
  await A.req('/mine/host/e/' + w2 + '/ask', { ask: wa, say: 'yes' }, { jar: jr }); ok('getting in makes you their guest too', (await A.req('/mine', null, { jar: jw })).text.includes('Wren knows'));
  // a poll, repeating, and forgetting
  const pf2 = new URLSearchParams({ title: 'Some night', hours: '2', open: 'known' }); for (const n of [8, 9]) { pf2.append('oid', ''); pf2.append('date', day(n)); pf2.append('time', ''); }
  const o6 = (await A.req('/host/new', pf2)).to.match(/e\/(\w{10})/)[1], i6 = idOf(o6); await A.req(`/mine/open/${i6}`, {}, { jar: jw }); await A.req(`/host/e/${o6}/ask`, { ask: String(A.q('SELECT id FROM asks WHERE event_id = ?', i6)[0].id), say: 'yes' }); ok('getting into a poll waits for their dates', (await A.req(`/host/e/${o6}`)).text.includes('marked any dates yet'));
  const o7 = await mk({ title: 'Again and again', open: 'known', area: 'Out west', repeat: 'week' }); d = A.db(); d.exec(`UPDATE options SET date = '${day(-1)}' WHERE event_id = ${idOf(o7)}`); d.close(); await A.cron(); await wait();
  ok('the next in a series stays open', A.q("SELECT open, area FROM events WHERE title = 'Again and again' ORDER BY id DESC LIMIT 1").every((x) => x.open === 'known' && x.area === 'Out west') && (await A.req('/mine', null, { jar: jw })).text.includes('Again and again'));
  d = A.db(); d.exec(`UPDATE options SET date = '${day(-40)}' WHERE event_id IN (SELECT id FROM events WHERE title IN ('First thing', 'Open night', 'Some night', 'Wren anyone'))`); d.close(); await A.cron(); await wait();
  ok('whoever asked is remembered, everyone else is still forgotten', !A.q("SELECT 1 x FROM guests WHERE email = 'wants@example.com' OR email = 'quiet@example.com'").length && !A.q('SELECT 1 x FROM asks WHERE event_id = ?', i2).length && (await A.req('/mine', null, { jar: jw })).text.includes('Again and again') && !(await A.req('/mine', null, { jar: jq })).text.includes('Quiet'));
  d = A.db(); d.exec("UPDATE passes SET fresh = 0 WHERE email = 'wants@example.com'"); d.close(); await A.req('/mine/open', { off: '1' }, { jar: jw }); const still = A.q('SELECT 1 x FROM known').length > 0; const jw2 = await phoneFor('Wants'); await A.req('/mine/open', { off: '1' }, { jar: jw2 });
  ok('turning it off deletes them, with a fresh link', still && !A.q("SELECT 1 x FROM known WHERE email = 'wants@example.com'").length); await A.cron(); await wait(); ok('and then the phone forgets too', !A.q("SELECT 1 x FROM passes WHERE email = 'wants@example.com'").length);
  await A.req('/host/settings/hosts', { do: 'remove', email: 'wren@example.com', cancel: '1' }); d = A.db(); d.exec("DELETE FROM events WHERE title IN ('First thing','Open night','Closed night','Passed on','Called off','Tiny','Wren knows','Wren anyone','Some night','Again and again'); DELETE FROM known; DELETE FROM followers; DELETE FROM passes"); d.close();
  // friends who host
  const mineEv = await A.req('/host/new', { title: 'Private to me', hours: '2', oid: '', date: day(9), time: '19:00', location: '9 Hidden Ln', hide_location: '1', d_door: 'Key under the frog' }), s7 = mineEv.to.match(/e\/(\w{10})/)[1], id7 = A.q('SELECT id FROM events WHERE slug = ?', s7)[0].id;
  r = await A.req('/host/settings/hosts', { name: 'Priya', email: 'Priya@Example.com' }); ok('owner hands out keys', r.to.includes('welcomed') && A.q('SELECT email FROM hosts')[0].email === 'priya@example.com');
  ok('only the owner can', (await A.req('/host/settings/hosts', { name: 'X', email: 'x@example.com' }, { jar: {} })).to === '/host/login' && A.q('SELECT * FROM hosts').length === 1);
  const f1 = {}, link1 = A.q("SELECT token FROM passes WHERE email = 'priya@example.com'")[0].token;
  r = await A.req('/mine/' + link1, null, { jar: f1 }); ok('friend sees a way to host', r.text.includes('/mine/host/new'));
  const fr = (p, b) => A.req('/mine/host' + p, b, { jar: f1 });
  r = await fr('/new?t=book'); ok("friend gets templates, not the owner's house", r.status === 200 && r.text.includes('Read it') === false && !r.text.includes('Private to me') && !r.text.includes('place='));
  r = await fr('/new', { title: "Priya's thing", hours: '2', oid: '', date: day(6), time: '19:00', location: 'Her place' }); const s8 = r.to.match(/^\/mine\/host\/e\/(\w{10})/)[1]; ok('friend makes an event', A.q('SELECT owner, owner_name FROM events WHERE slug = ?', s8)[0].owner_name === 'Priya');
  const before = JSON.stringify(A.q('SELECT * FROM events WHERE id = ?', id7));
  const tries = await Promise.all([fr('/e/' + s7), fr(`/e/${s7}/edit`), fr(`/e/${s7}/edit`, { title: 'Hacked', oid: '', date: day(9), time: '' }), fr(`/e/${s7}/cancel`, { text: 'x' }), fr(`/e/${s7}/delete`, {}), fr(`/e/${s7}/message`, { text: 'x' }), fr(`/e/${s7}/lock`, { option: '1' }), fr(`/e/${s7}/remove`, { guest: '1' })]);
  ok("friend can't reach the owner's event", tries.every((x) => x.status === 404 && !x.text.includes('Hidden')) && JSON.stringify(A.q('SELECT * FROM events WHERE id = ?', id7)) === before);
  const copies = [await fr('/new?from=' + s7), await fr('/new?t=blank&place=' + s7), await fr('/new'), await fr('')]; ok('or copy its address and details', copies.every((x) => !/Hidden Ln|under the frog|Private to me/.test(x.text)));
  ok('host pages stay shut', (await A.req('/host', null, { jar: f1 })).to === '/host/login' && (await A.req('/host/settings', null, { jar: f1 })).status === 303 && (await A.req(`/host/e/${s8}`, null, { jar: f1 })).status === 303);
  // a second friend
  await A.req('/host/settings/hosts', { name: 'Theo', email: 'theo@example.com' }); const f2 = {}; await A.req('/mine/' + A.q("SELECT token FROM passes WHERE email = 'theo@example.com'")[0].token, null, { jar: f2 });
  ok("friends can't reach each other's", (await A.req(`/mine/host/e/${s8}`, null, { jar: f2 })).status === 404 && (await A.req(`/mine/host/e/${s8}/delete`, {}, { jar: f2 })).status === 404 && !(await A.req('/mine/host', null, { jar: f2 })).text.includes('Priya'));
  // guests
  r = await A.req(`/e/${s8}`, null, { jar: {} }); ok('invite is in their name, and honest about whose site it is', r.text.includes('Priya is inviting you') && r.text.includes('Michael runs this site and can see replies too') && !r.text.includes('priya@example.com'));
  A.log = ''; await A.req(`/e/${s8}`, { name: 'Guest', email: 'guest@example.com', status: 'yes' }, { jar: {} }); await wait(1200);
  {
    const { deliver, write } = await import('../src/mail.js'); const out = [], env = { EMAIL: { send: async (m) => out.push(m) } }, S = { from: 'rsvp@x.com', host: 'Michael', email: 'm@x.com', keep_days: '30' };
    const g = { id: 1, name: 'G', email: 'g@x.com', status: 'yes', token: 't' }, ev = (o) => ({ id: 1, title: 'T', slug: 's', final: null, details: {}, ...o });
    for (const o of [{ owner: 'priya@x.com', owner_name: 'Priya' }, { owner: null, owner_name: null }]) { const m = write('confirm', ev(o), S, 'https://x', g); await deliver(env, S, { ...m, email: m.to, body: m.text }); }
    ok('email is from them, replies go to them', /From: "Priya"/.test(A.log) && out[0].from.name === 'Priya' && out[0].replyTo === 'priya@x.com' && out[0].text.includes("Michael's site"));
    ok("and the owner's own are untouched", out[1].from.name === 'Michael' && out[1].replyTo === 'm@x.com' && !out[1].text.includes("Michael's site"));
  }
  ok('api names them without their address', await (await fetch(`${A.base}/api/e/${s8}`)).text().then((x) => x.includes('"host":"Priya"') && !x.includes('priya@')));
  // freshness
  const stale = (ms) => { const x = A.db(); x.exec(`UPDATE passes SET fresh = fresh - ${ms} WHERE phone = 1`); x.close(); };
  stale(25 * 36e5); r = await fr('/e/' + s8); ok('a remembered phone needs a fresh link to host', r.text.includes('fresh link') && !r.text.includes('guest@example.com')); 
  ok('a half-written invite gets a little longer', (await fr('/new', { title: 'Late one', hours: '2', oid: '', date: day(7), time: '' })).to?.includes('created'));
  stale(3 * 36e5); ok('but not much', (await fr(`/e/${s8}/cancel`, {})).status === 403 && A.q('SELECT cancelled FROM events WHERE slug = ?', s8)[0].cancelled === 0);
  r = await A.req('/mine', null, { jar: f1 }); ok('they can still see what they host', r.text.includes('Priya&#39;s thing') && !r.text.includes('guest@example.com'));
  stale(-28 * 36e5);
  for (let i = 0; i < 12; i++) await fr('/new', { title: 'Many ' + i, hours: '2', oid: '', date: day(5), time: '' }); ok('there is a cap', A.q("SELECT COUNT(*) n FROM events WHERE owner = 'priya@example.com'")[0].n === 10);
  const pl = A.q("SELECT token FROM passes WHERE email = 'priya@example.com' AND phone = 0")[0].token; ok("can't vanish while guests are counting on them", (await A.req(`/mine/${pl}/delete`, {}, { jar: f1 })).status === 409 && A.q("SELECT * FROM hosts WHERE email = 'priya@example.com'").length === 1);
  ok('owner sees and can change theirs', (await A.req('/host')).text.includes('Friends are hosting') && (await A.req(`/host/e/${s8}`)).text.includes('Priya is hosting this one'));
  await A.req('/host/settings/hosts', { do: 'remove', email: 'priya@example.com', cancel: '1' }); ok('keys come back, and events cancel if asked', (await fr('/new')).status === 404 && A.q("SELECT COUNT(*) n FROM events WHERE owner = 'priya@example.com' AND cancelled = 0")[0].n === 0);
  // repeating
  r = await A.req('/host/new', { title: 'Standing Tuesday', hours: '2', oid: '', date: day(3), time: '19:00', repeat: 'week', d_food: 'Soup' }); const s3 = r.to.match(/e\/(\w{10})/)[1];
  r = await A.req(`/e/${s3}`, { name: 'Lee', email: 'lee@example.com', status: 'no', follow: '1' }, { jar: {} }); ok('a no is met kindly', (await A.req(r.to, null, { jar: {} })).text.includes('Hope to see you another time'));
  const e3 = A.q('SELECT id FROM events WHERE slug = ?', s3)[0].id;
  r = await B.req(`/host/invites/add?url=${encodeURIComponent(`${A.base}/e/${s3}`)}`, { name: 'Adam', status: 'yes' });
  d = A.db(); d.exec(`UPDATE options SET date = '${day(-2)}' WHERE event_id = ${e3}`); d.close(); await A.cron(); await wait(); await A.cron(); await wait();
  const nx = A.q('SELECT e.*, o.date FROM events e JOIN options o ON o.id = e.chosen WHERE e.series = ? AND e.slug <> ?', s3, s3); ok('next one made once, a week on', nx.length === 1 && nx[0].date === day(5) && JSON.parse(nx[0].details).food === 'Soup');
  ok('old link opens the next one', (await A.req(`/e/${s3}`, null, { jar: {} })).to === `/e/${nx[0].slug}`);
  ok('guests start fresh each time', A.q('SELECT * FROM guests WHERE event_id = ?', nx[0].id).length === 0);
  const bd = B.db(); bd.exec('UPDATE invites SET checked = 0'); bd.close(); await B.cron(); await wait(); ok("Adam's engine learns of the next one", B.q('SELECT data FROM invites').some((x) => JSON.parse(x.data).next.endsWith(nx[0].slug)));
  const st3 = A.q('SELECT token FROM followers')[0].token; ok('stop link asks first', (await A.req(`/stop/${st3}`, null, { jar: {} })).text.includes('Yes, stop') && A.q('SELECT * FROM followers').length === 1);
  await A.req(`/stop/${st3}`, {}, { jar: {} }); ok('stop link works', A.q('SELECT * FROM followers').length === 0);
  // passing it along
  { const mkS = async (o) => (await A.req('/host/new', { title: 'Pass it on', hours: '2', oid: '', date: day(8), time: '19:00', show_names: '1', ...o })).to.match(/e\/(\w{10})/)[1], join_ = (path, name, more) => A.req(path, { name, email: `${name.toLowerCase()}@example.com`, status: 'yes', names: '1', ...more }, { jar: {} }), codeIn = (t) => t.match(/\?from=([a-z0-9]+-[0-9a-f]{12})/)?.[1];
    const off = await mkS({}), no1 = (await join_(`/e/${off}`, 'Plain')).to.split('?')[0]; ok('nothing to pass along unless the host says so', !codeIn((await A.req(no1, null, { jar: {} })).text));
    const on = await mkS({ shareable: '1' }), l1 = (await join_(`/e/${on}`, 'Inviter')).to.split('?')[0], t1 = (await A.req(l1, null, { jar: {} })).text, code = codeIn(t1);
    ok('each guest gets their own link', !!code && !l1.includes(code.split('-')[1])); const landing = await A.req(`/e/${on}?from=${code}`, null, { jar: {} });
    ok('both people are told the host can see it', t1.includes('Michael sees that you invited them') && landing.text.includes('A guest passed this along to you. Michael will see which one') && !landing.text.includes('Inviter'));
    ok('the usual link says nothing about it', !(await A.req(`/e/${on}`, null, { jar: {} })).text.includes('passed this along'));
    A.log = ''; const l2 = (await join_(`/e/${on}`, 'Friendly', { via: code })).to.split('?')[0]; await wait(1000); const hp = (await A.req(`/host/e/${on}`)).text; ok('host sees who invited whom', hp.includes('Invited by Inviter') && (hp.match(/Invited by/g) || []).length === 1);
    ok('other guests never see who invited whom', !(await A.req(l2, null, { jar: {} })).text.includes('Invited by') && !/via|Invited/.test(JSON.stringify(await (await fetch(A.base + l2.replace('/r/', '/api/r/'))).json())));
    const c2 = codeIn((await A.req(l2, null, { jar: {} })).text), forged = `${c2.split('-')[0]}-${code.split('-')[1]}`; await join_(`/e/${on}`, 'Forger', { via: forged }); const other = await mkS({ title: 'Elsewhere', shareable: '1' }); await join_(`/e/${other}`, 'Wrongdoor', { via: code });
    ok('made-up links say nothing', A.q("SELECT via FROM guests WHERE name IN ('Forger', 'Wrongdoor')").every((x) => x.via === null) && (await A.req(`/e/${on}?from=zz-<b>`, null, { jar: {} })).status === 200);
    const bad = await A.req(`/e/${on}`, { name: '', email: 'x@example.com', via: code }, { jar: {} }); ok('a mistake on the form keeps the link', bad.status === 400 && bad.text.includes(`name="via" value="${code}"`));
    await A.req(l2, { name: 'Friendly', status: 'maybe' }, { jar: {} }); ok('changing an answer keeps who invited them', A.q("SELECT via FROM guests WHERE name = 'Friendly'")[0].via !== null);
    await A.req(l1, { name: 'Inviter', status: 'no' }, { jar: {} }); ok('a no has nothing to pass along', !codeIn((await A.req(l1, null, { jar: {} })).text));
    await A.req(l1 + '/delete', {}, { jar: {} }); ok('deleting your reply takes your name off who you invited', A.q("SELECT via FROM guests WHERE name = 'Friendly'")[0].via === null && !(await A.req(`/host/e/${on}`)).text.includes('Invited by') && !(await A.req(`/e/${on}?from=${code}`, null, { jar: {} })).text.includes('passed this along'));
    d = A.db(); d.exec("DELETE FROM events WHERE title IN ('Pass it on', 'Elsewhere')"); d.close(); }
  // the demo
  { const bad = []; for (const [k, x] of [...Object.entries(T.TEMPLATES), ['blank', {}], ['out', { out: 1 }]]) for (const days of [[12], [12, 20]]) { const b = new URLSearchParams({ t: k, title: x.name || 'Thing', hours: String(x.hours || 3), scene: x.scene || (x.out ? 'stage' : 'cards'), show_names: '1', ...(x.out && { out: '1' }), ...(x.trip && { trip: x.trip, pitch: '1', miles: '340', style: x.style || '' }) }); for (const n of days) { b.append('oid', ''); b.append('date', day(n)); b.append('time', '19:00'); if (x.trip) b.append('last', day(n + 2)); }
      const m = await A.req('/demo/new', b, { jar: {} }); if (m.status !== 200 || !m.text.includes('if your name were')) bad.push(`${k} ${days.length}: ${m.status}`); } ok('every kind of invite can be made in the demo', !bad.length || (console.log(bad), false)); }
  { const count_ = () => ['events', 'options', 'guests', 'outbox', 'known', 'asks'].map((t) => A.q(`SELECT COUNT(*) n FROM ${t}`)[0].n).join(), was = count_(), anyone = { jar: {} };
    ok('the front page leads to the demo', (await A.req('/', null, anyone)).text.includes('<a class="btn" href="/demo">'));
    const front = await A.req('/demo', null, anyone); ok('the demo asks who you are', front.status === 200 && front.text.includes('href="/demo/host"') && front.text.includes('href="/demo/guest"'));
    const ch = await A.req('/demo/new', null, anyone), kinds = [...new Set([...ch.text.matchAll(/\/demo\/new\?t=(\w+)/g)].map((m) => m[1]))]; ok('anyone can open the demo', ch.status === 200 && kinds.length > 20);
    const hi = await B.req('/demo', null, { jar: {} }); ok("the hello is only on the maker's own site", !front.text.includes('<dialog') && hi.text.includes("Hi, I'm Robin &#60;Maker&#62;.") && !(await B.req('/demo/host', null, { jar: {} })).text.includes('<dialog'));
    for (const k of kinds) assert.equal((await A.req('/demo/new?t=' + k, null, anyone)).status, 200, k);
    const typed = { t: 'book', title: 'Try <i>it</i>', hours: '2', oid: '', date: day(5), time: '19:00', open: 'known', area: 'Nearby', d_food: 'Toast' }; r = await A.req('/demo/new', typed, anyone);
    ok('the demo shows the invite it would make', r.status === 200 && r.text.includes('Sam is inviting you') && r.text.includes('Toast') && !r.text.includes('<i>it') && !r.text.includes('Michael'));
    r = await A.req('/demo/new', { ...typed, back: '1' }, anyone); ok('and goes back with the answers still there', r.text.includes('value="Nearby"') && r.text.includes(`value="${day(5)}"`) && r.text.includes('>Toast</textarea>'));
    r = await A.req('/demo/reply', { name: 'X', email: 'demo@example.com', status: 'yes' }, anyone); ok('the demo saves nothing', r.status === 200 && count_() === was);
    { // Every link, from both sides, then a whole story told across them.
      const { TIPS } = await import('../src/demo.js'), hrefs = (t) => [...t.matchAll(/ href="([^"]*)"/g)].map((m) => m[1].replace(/&#38;/g, '&')), seen = new Map(), next = ['/demo/host', '/demo/guest'], leaks = [], tips = new Set();
      while (next.length && seen.size < 150) { const u = next.shift().split('#')[0]; if (seen.has(u)) continue; const x = await A.req(u, null, anyone); seen.set(u, x.status); if (x.status === 303) { next.push(x.to); continue; } if (/new\?t=/.test(u) && [...seen.keys()].filter((k) => /new\?t=/.test(k)).length > 4) continue;
        for (const m of x.text.matchAll(/<summary>([^<]*)<\/summary><p>/g)) tips.add(m[1]);
        for (const m of x.text.matchAll(/ (?:href|action)="(\/[^"]*)"/g)) if (!/^\/(demo|about|setup\.txt|icon\.svg|style\.css)\b/.test(m[1])) leaks.push(`${u} -> ${m[1]}`);
        next.push(...hrefs(x.text).filter((k) => k.startsWith('/demo') && !k.endsWith('.ics'))); }
      const dead = [...seen].filter(([, st]) => st !== 200 && st !== 303); ok('every link in the demo goes somewhere, and stays in it', seen.size > 25 && !dead.length && !leaks.length || (console.log(dead, leaks.slice(0, 5)), false));
      const lost = Object.values(TIPS).flat().map((x) => x[1]).filter((q) => !tips.has(q.replace(/'/g, '&#39;').replace(/"/g, '&#34;'))); ok('every tip has something to point at', !lost.length || (console.log(lost), false));
      const D = async (u, form) => { let x = await A.req(u, form, anyone); while (x.status === 303) x = await A.req(x.to, null, anyone); return x.text; }, switchTo = (t, who) => t.match(new RegExp(`href="(/demo/${who}[^"]*)"`))[1].replace(/&#38;/g, '&'), linkTo = (t, re) => hrefs(t).find((x) => re.test(x));
      let t = await D('/demo/guest'); t = await D(linkTo(t, /guest\/i\//)); const act = t.match(/action="([^"]*guest\/i[^"]*)"/)[1].replace(/&#38;/g, '&'); t = await D(act, { name: 'x', email: 'x@example.com', status: 'yes' }); ok('a demo reply counts', t.includes("You're down as <b>Going") );
      t = await D(switchTo(t, 'host')); let h2 = await D(linkTo(t, /thewalk222/)); ok("and shows up on the host's side", h2.includes('<b>Jules</b>'));
      t = await D(switchTo(h2, 'guest')); t = await D(linkTo(t, /guest\/open\/5/)); ok('the demo hides the address from someone asking', t.includes('North side') && !t.includes('12 Example St')); t = await D(t.match(/action="([^"]*open\/5[^"]*)"/)[1].replace(/&#38;/g, '&'), { note: '' });
      h2 = await D(linkTo(await D(switchTo(t, 'host')), /gogodraw22/)); const askAt = h2.match(/action="([^"]*\/ask[^"]*)"/)[1].replace(/&#38;/g, '&'); ok('the host is asked', h2.includes('<b>Jules</b>') && h2.includes('value="590"'));
      h2 = await D(askAt, { ask: '590', say: 'yes' }); t = await D(linkTo(await D(switchTo(h2, 'guest')), /guest\/e\/500/)); ok('and a yes opens the door', t.includes('12 Example St'));
      h2 = await D(linkTo(await D(switchTo(t, 'host')), /playtest22/)); h2 = await D(h2.match(/action="([^"]*\/lock[^"]*)"/)[1].replace(/&#38;/g, '&'), { option: '200' }); t = await D(linkTo(await D(switchTo(h2, 'guest')), /guest\/e\/200/)); ok('picking a date reaches the guest', t.includes("You're down as <b>Going"));
      for (const junk of ['<script>', 's100-<b>', 'x1-y_x2-y_x3-y_x4-y_x5-y_x6-y_x7-y', 'c1-y_c5-y', '%%%', 'a'.repeat(3000)]) for (const u of ['/demo/host', '/demo/guest']) { const x = await A.req(`${u}?d=${encodeURIComponent(junk)}&m=constructor`, null, anyone); assert.ok(x.status === 200 && !x.text.includes('<script>') && !x.text.includes('-<b>'), junk); } ok('nonsense in the address does no harm', true); }
    ok('the demo still saves nothing', count_() === was);
    ok('and other sites cannot fill it in', (await A.req('/demo/new', typed, { jar: {}, headers: { origin: 'https://evil.example' } })).status === 403); }
  // the signature
  { const S0 = { host: 'Michael', tz: 'America/Chicago', email: 'michael@example.com', from: 'invites@example.com', keep_days: '30', alerts: '1' }, look = async (u) => (await A.req(u, null, { jar: {} })).text, before = await Promise.all(['/', '/about', '/demo', '/demo/host', '/mine'].map(look));
    ok('every page is quietly signed', before.every((t) => t.includes('Invitation Engine</a>') && !t.includes('<!--signed')) ); ok("the host's email stays private unless they show it", !before.some((t) => t.includes('michael@example.com')));
    ok('an odd contact email is refused', (await A.req('/host/settings', { ...S0, contact: 'nope' })).status === 400); await A.req('/host/settings', { ...S0, contact: 'hello@example.com' });
    const after = await Promise.all(['/', '/about', '/demo', '/demo/host', '/mine', '/e/nothinghere'].map(look)); ok('and shows everywhere once they do', after.every((t) => t.includes('Run by Michael, <a href="mailto:hello@example.com">')) && !after.some((t) => t.includes('michael@example.com')));
    await A.req('/host/settings', S0); }
  { // What the mock user testing turned up, January 2027.
    const mk = async (o) => (await A.req('/host/new', { hours: '3', oid: '', date: day(9), time: '18:00', show_names: '1', ...o })).to.match(/e\/(\w{10})/)[1], see = async (u, jar = {}) => (await A.req(u, null, { jar })).text, join = async (s, name, o = {}, jar = {}) => (await A.req(`/e/${s}`, { name, email: `${name.toLowerCase()}@ut.example.com`, status: 'yes', names: '1', ...o }, { jar })).to.split('?')[0], log = async () => { await wait(1300); return A.log; }, idOf = (s) => A.q('SELECT id FROM events WHERE slug = ?', s)[0].id;
    // A typo in the address.
    const s = await mk({ title: 'Typo night', plus_ones: '1' }), jar = {}; A.log = ''; const first = await join(s, 'Kip', { email: 'kip@exmaple.com' }, jar); let t = await see(first); ok('a guest sees where their emails go', t.includes('Emails about this go to <b>kip@exmaple.com</b>') && t.includes('Going</b>, Kip.'));
    ok('a phone can fix a typo on the first day', (await see(`/e/${s}/me`, jar)).includes("That&#39;s not my email") || (await see(`/e/${s}/me`, jar)).includes("That's not my email")); ok('a bad correction is refused, and kept to fix', (await A.req(first + '/email', { email: 'nope' }, { jar: {} })).status === 400);
    let r = await A.req(`/e/${s}/me/email`, { email: 'Kip@ut.example.com' }, { jar }); const second = r.to.split('?')[0]; ok('a mistyped email can be put right', A.q("SELECT email FROM guests WHERE name = 'Kip'")[0].email === 'kip@ut.example.com' && second !== first); ok('the old private link stops working', (await A.req(first, null, { jar: {} })).status === 404 && (await see(second)).includes('kip@ut.example.com'));
    ok('and the right address hears', /To: kip@ut\.example\.com/.test(await log())); ok('the phone still knows them', (await A.req(`/e/${s}`, null, { jar })).to === `/e/${s}/me`);
    await join(s, 'Ozzie'); ok("nobody can take someone else's address", (await A.req(second + '/email', { email: 'ozzie@ut.example.com' }, { jar: {} })).status === 400);
    let at = second; for (const n of [2, 3, 4]) { r = await A.req(at + '/email', { email: `kip${n}@ut.example.com` }, { jar: {} }); if (r.to) at = r.to.split('?')[0]; } ok('three corrections is the most', r.status === 400 && A.q("SELECT email FROM guests WHERE name = 'Kip'")[0].email === 'kip3@ut.example.com');
    { const d = A.db(); d.exec("UPDATE guests SET created = created - 1000*86400*2 WHERE name = 'Ozzie'"); d.close(); const tok = A.q("SELECT token FROM guests WHERE name = 'Ozzie'")[0].token, old = { [`r_${s}`]: tok }; await A.req(`/e/${s}/me/email`, { email: 'thief@ut.example.com' }, { jar: old }); ok('after a day it takes the private link', A.q("SELECT email FROM guests WHERE name = 'Ozzie'")[0].email === 'ozzie@ut.example.com' && !(await see(`/e/${s}/me`, old)).includes('ozzie@ut.example.com')); }
    // Two people, one address.
    r = await A.req(`/e/${s}`, { name: 'Partner', email: 'ozzie@ut.example.com', status: 'yes' }, { jar: {} }); ok('sharing an address gets a way forward', r.status === 400 && r.text.includes('each reply needs its own, or one of you can bring the other as a plus one'));
    // Deleting.
    A.log = ''; t = await see(at); ok('deleting says what goes, and who hears', t.includes('Your name, email address, answer and note all go. Michael gets an email saying so.')); r = await A.req(at + '/delete', {}, { jar: {} }); ok('a deleted reply tells the host', r.text.includes('Reply again') && /Subject: Kip deleted their reply: Typo night/.test(await log()));
    const no = await join(s, 'Nah', { status: 'no' }); await wait(900); A.log = ''; await A.req(no + '/delete', {}, { jar: {} }); ok('unless they were never coming', !/deleted their reply/.test(await log()));
    // Who got an email.
    r = await A.req(`/host/e/${s}/message`, { text: 'Hello' }); ok('the host is told how many were emailed', (await A.req(r.to)).text.includes('On its way to 1 person.')); ok('removing someone says what happens', (await A.req(`/host/e/${s}`)).text.includes("They won&#39;t be told. The invite link still works") || (await A.req(`/host/e/${s}`)).text.includes("They won't be told. The invite link still works"));
    r = await A.req(`/host/new?from=${s}`); ok('a copy keeps the start time', r.text.includes('<option value="18:00" selected>')); ok('the closed part says how many it needs', (await A.req('/host/new?t=games')).text.includes('Needs at least 3. '));
    const small = await mk({ title: 'Small', spots: '2' }); await join(small, 'One'); await join(small, 'Two'); ok('the picture has as many seats as the host does', (await see(`/e/${small}`)).includes('2 of 2 seats filled'));
    // Trips: one email about a move, and nobody left without a ride.
    const trip = { t: 'cabin', out: '1', trip: 'stay', title: 'Pines', hours: '10', pitch: '1', scene: 'camp', date: day(40), last: day(43), time: '10:00' }, c = await mk(trip), H = `/host/e/${c}`, dr = await join(c, 'Drew'), ri = await join(c, 'Rae'), act = (u, b) => A.req(u + '/plan', b, { jar: {} }), oid = A.q('SELECT id FROM options WHERE event_id = ?', idOf(c))[0].id;
    await act(dr, { do: 'add', kind: 'ride', title: "Drew's car", room: '3', day: '1' }); await act(ri, { do: 'in', item: String(A.q("SELECT id FROM items WHERE title = 'Drew''s car'")[0].id) }); ok('a driver is told who is riding with them', (await see(dr)).includes('Rae has a seat in Drew'));
    r = await A.req(H + '/edit', { ...trip, show_names: '1', oid: String(oid), date: day(41), notify: '1' }); t = (await A.req(r.to)).text; ok('a move that was emailed is not offered again', t.includes('Saved. Emailed 2 people.') && !t.includes('The dates: ')); ok('guests still see that it moved', (await see(ri)).includes('The dates: '));
    await A.req(H + '/edit', { ...trip, show_names: '1', oid: String(oid), date: day(42) }); ok('a move nobody was told about still is', (await A.req(H)).text.includes('The dates: '));
    await wait(900); A.log = ''; r = await A.req(dr, { name: 'Drew', status: 'no' }, { jar: {} }); ok('the driver is told their riders will know', r.to.endsWith('m=cargone')); t = await see(ri); ok('a passenger finds out, even if they never looked', t.includes('Off the plan: Drew') && t.includes('You had a seat'));
    await log(); const d = A.log; ok('and so does the host', /Subject: Drew changed their reply/.test(d));
    // Prices in words.
    const { priced } = await import('../src/util.js'), { readPrice } = await import('../src/costs.js'); ok('a price in words is left alone', priced('$900 for all of us') === '$900 for all of us' && priced('About $40') === 'About $40 per person' && priced('$100 a night') === '$100 a night per person' && readPrice('$900 for all of us', 'USD').per === 'group' && readPrice('$900 total for 3 nights', 'USD').per === 'group' && readPrice('$50', 'USD').per === 'person');
    await A.req(H + '/costs', { do: 'line', label: 'Firewood', low: '90', per: 'group' }); await A.req(H + '/costs', { do: 'show', on: '1' }); ok('guests see the names of costs the host added', (await see(`/e/${c}`)).includes('<dt>Firewood')); await A.req(H + '/edit', { ...trip, show_names: '1', hide_location: '1', location: 'Pine Rd', oid: String(oid), date: day(42) }); ok('but not while the place is hidden', !(await see(`/e/${c}`)).includes('Firewood'));
    const x = A.db(); x.exec("DELETE FROM events WHERE title IN ('Typo night','Small','Pines')"); x.close(); }
  { // The test copy
    const { beta } = await import('../src/views.js'), { deliver } = await import('../src/mail.js'), real = (await A.req(`/e/${slug}`, null, { jar: {} })).text, t = beta(real), sent = [], mail = (env) => deliver({ ...env, EMAIL: { send: async (m) => sent.push(m.subject) } }, { from: 'a@example.com', host: 'A' }, { email: 'b@example.com', subject: 'Soup', body: '' });
    await mail({ BETA: '1' }); await mail({});
    ok("the test copy says it's a test", t.includes('<title>Test: ') && t.includes('og:title" content="Test: ') && t.includes('<p class="beta">') && sent[0] === 'Test: Soup');
    ok('the real one never does', !real.includes('Test: ') && !real.includes('class="beta"') && sent[1] === 'Soup'); }
  ok('about page', (await A.req('/about', null, { jar: {} })).text.includes('Get your own'));
  r = await A.req('/setup.txt', null, { jar: {} }); ok('setup guide is readable as plain text', r.status === 200 && /^text\/plain/.test(r.h.get('content-type')) && r.text.includes('HOST_PASSWORD'));
  await A.req(`/host/e/${slug}/delete`, {}); ok('event delete cascades', A.q('SELECT * FROM votes').length === 0);
  const { nextDate, clock, until } = await import('../src/util.js');
  ok('monthly keeps the weekday', nextDate('2027-01-12', 'month') === '2027-02-09' && nextDate('2027-01-29', 'month') === '2027-02-26' && nextDate('2027-02-26', 'month') === '2027-03-26' && nextDate('2026-12-31', 'month') === '2027-01-28');
  { // A visitor who leaves mid-load, on a server that's just woken up. Their half-finished setup must not hold up anyone else.
    const { ensure } = await import('../src/db.js'), stuck = new Promise(() => {}), stmt = (all) => ({ prepare: () => ({ all, run: all, bind() { return this; } }), batch: all });
    ensure(stmt(() => stuck)); const next = await Promise.race([ensure(stmt(async () => ({ results: [] }))).then(() => 'fine'), wait(1500).then(() => 'stuck')]);
    ok("one dropped visit can't break the site for the next person", next === 'fine'); }
  { // Counting opens. Off to begin with, public pages only, and nothing about who.
    const as = { 'sec-fetch-dest': 'document', 'sec-fetch-site': 'none', 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Safari/604.1' }, open = async (u, headers = {}, jar = {}) => { const r = await A.req(u, null, { jar, headers: { ...as, ...headers } }); await wait(60); return r; }, kept = () => A.q('SELECT * FROM visits ORDER BY page, source');
    await open('/'); await wait(); ok('nothing is counted until the host says so', !kept().length && (await A.req('/host/visits')).text.includes('so nothing&#39;s being counted'));
    ok('only the host can turn it on', (await A.req('/host/visits', { do: 'on' }, { jar: {} })).to.startsWith('/host/login')); await A.req('/host/visits', { do: 'on' });
    const ev = (await A.req('/host/new', { title: 'Uncounted', hours: '2', oid: '', date: day(9), time: '19:00' })).to.match(/e\/(\w{10})/)[1], rep = (await A.req(`/e/${ev}`, { name: 'Quiet', email: 'quiet@example.com', status: 'yes' }, { jar: {} })).to.split('?')[0];
    for (const u of [`/e/${ev}`, rep, '/mine', '/host/login', '/nothing', '/demo/guest/i/nothinghere', `/api/e/${ev}`]) await open(u);
    await wait(); ok('only public pages are counted', !kept().length);
    const guest = {}; await open('/', {}, guest); await open('/', {}, guest); await open('/about', { 'sec-fetch-site': 'same-origin', referer: A.base + '/' }, guest); await open('/demo', { 'sec-fetch-site': 'cross-site', referer: 'https://www.social.example/someone/private-post?id=9' }, guest); await open('/demo/new?t=book', { 'sec-fetch-site': 'cross-site' }, guest); await wait();
    const rows = kept(), seen = rows.map((r) => `${r.page} ${r.source} ${r.n}`).join(', '); ok('opens add up by page and source', seen === 'about inside 1, demo social.example 1, front direct 2, new link 1' || (console.log(seen), false));
    ok('the count never says who', Object.keys(rows[0]).join() === 'day,page,source,n' && !/someone|private-post|iPhone|127\.0|::1|book/.test(JSON.stringify(rows)));
    ok('guests never get a counting cookie', !Object.keys(guest).length);
    const before = JSON.stringify(kept()); await open('/', {}, A.jar); await open('/', { 'user-agent': 'Somebot/1.0 (bot)' }); await open('/', { 'sec-fetch-dest': 'empty' }); await open('/', { 'sec-purpose': 'prefetch' }); await fetch(A.base + '/', { method: 'HEAD', headers: as }); await wait(); ok('robots and the signed-in host are left out', JSON.stringify(kept()) === before);
    const phone = { ...A.jar }; await A.req('/host/visits', { do: 'skip' }, { jar: phone }); await A.req('/host/logout', {}, { jar: phone }); await open('/', {}, phone); await wait(); const quiet = JSON.stringify(kept()) === before && !phone.host && phone.uncounted === '1';
    await A.req('/host/login', { password: PW }, { jar: phone }); await A.req('/host/visits', { do: 'unskip' }, { jar: phone }); await A.req('/host/logout', {}, { jar: phone }); await open('/', {}, phone); await wait(); ok("the host's phone can be left out", quiet && A.q("SELECT n FROM visits WHERE page = 'front'")[0].n === 3);
    for (let i = 0; i < 40; i++) await open('/', { 'sec-fetch-site': 'cross-site', referer: `https://made-up-${i}.example/` }); await wait(); ok("made-up sources can't pile up", A.q('SELECT COUNT(DISTINCT source) n FROM visits')[0].n <= 32 && A.q('SELECT SUM(n) n FROM visits')[0].n === 46);
    const t = (await A.req('/host/visits')).text; ok('the host sees the count', t.includes('opened 46 times. 45 of those came from outside') && t.includes('social.example') && t.includes('Front page'));
    const about = (await A.req('/about', null, { jar: {} })).text; ok("the About page says what's counted", about.includes('how often the public pages get opened') && about.includes('never counts an invite or a reply') && about.includes('internet addresses included') && !about.includes('No tracking'));
    await A.req('/host/visits', { do: 'off' }); await open('/'); await wait(); ok('stopping stops it, and keeps what was there', A.q('SELECT SUM(n) n FROM visits')[0].n === 46);
    await A.req('/host/visits', { do: 'clear' }); ok('the count can be cleared', !kept().length); d = A.db(); d.exec("DELETE FROM events WHERE title = 'Uncounted'"); d.close(); }
  ok('times read plainly', clock('12:00') === 'noon' && until({ time: '19:00' }, 3) === '10 pm');
  await B.req('/host/invites/1'); ok("Adam's engine sees it's gone", B.q('SELECT gone FROM invites')[0].gone === 1);
  for (let i = 0; i < 10; i++) await A.req('/host/login', { password: 'guess' }, { jar: {} });
  ok('password guessing gets blocked', (await A.req('/host/login', { password: 'guess' }, { jar: {} })).status === 429);
  const errs = [A, B].flatMap((e) => e.log.split('\n').filter((l) => /\[ERROR\]|Uncaught|D1_ERROR/.test(l))); ok('no server errors logged', !errs.length || (console.log(errs), false));
  console.log(`\nAll ${count} checks passed.`);
} catch (e) { console.error(e.message, '\n', e.stack.split('\n')[1], '\n--- A\n', A.log.slice(-2500)); process.exitCode = 1; } finally { process.env.KEEP ? null : (kill(), process.exit()); }
