// Runs two engines side by side and exercises every flow over HTTP. No browser needed.
import { spawn } from 'node:child_process';
import { rmSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
rmSync('.test-state', { recursive: true, force: true });
const PW = 'correct horse battery', procs = [];
const kill = () => procs.forEach((p) => { try { process.kill(-p.pid); } catch {} }); process.on('exit', kill);
async function engine(port, pw = PW) {
  const p = spawn('npx', ['wrangler', 'dev', '--port', port, '--inspector-port', port + 1000, '--persist-to', `.test-state/${port}`, '--test-scheduled', '--var', 'DEV:1', '--var', `HOST_PASSWORD:${pw}`], { detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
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
  e.db = () => { const d = `.test-state/${port}/v3/d1/miniflare-D1DatabaseObject`; return new DatabaseSync(`${d}/${readdirSync(d).find((f) => f.endsWith('.sqlite') && !f.startsWith('metadata'))}`); };
  e.q = (s, ...a) => { const d = e.db(); try { return d.prepare(s).all(...a); } finally { d.close(); } };
  e.cron = () => fetch(e.base + '/__scheduled?cron=*'); return e;
}
let count = 0; const ok = (name, v) => { assert.ok(v, name); count++; console.log('  ok', name); };
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const wait = (ms = 700) => new Promise((r) => setTimeout(r, ms));
const A = await engine(8801), B = await engine(8802);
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
  // repeating
  r = await A.req('/host/new', { title: 'Standing Tuesday', hours: '2', oid: '', date: day(3), time: '19:00', repeat: 'week', d_food: 'Soup' }); const s3 = r.to.match(/e\/(\w{10})/)[1];
  r = await A.req(`/e/${s3}`, { name: 'Lee', email: 'lee@example.com', status: 'no', follow: '1' }, { jar: {} }); ok('a no is met kindly', (await A.req(r.to, null, { jar: {} })).text.includes('No hard feelings'));
  const e3 = A.q('SELECT id FROM events WHERE slug = ?', s3)[0].id;
  r = await B.req(`/host/invites/add?url=${encodeURIComponent(`${A.base}/e/${s3}`)}`, { name: 'Adam', status: 'yes' });
  d = A.db(); d.exec(`UPDATE options SET date = '${day(-2)}' WHERE event_id = ${e3}`); d.close(); await A.cron(); await wait(); await A.cron(); await wait();
  const nx = A.q('SELECT e.*, o.date FROM events e JOIN options o ON o.id = e.chosen WHERE e.series = ? AND e.slug <> ?', s3, s3); ok('next one made once, a week on', nx.length === 1 && nx[0].date === day(5) && JSON.parse(nx[0].details).food === 'Soup');
  ok('old link opens the next one', (await A.req(`/e/${s3}`, null, { jar: {} })).to === `/e/${nx[0].slug}`);
  ok('guests start fresh each time', A.q('SELECT * FROM guests WHERE event_id = ?', nx[0].id).length === 0);
  const bd = B.db(); bd.exec('UPDATE invites SET checked = 0'); bd.close(); await B.cron(); await wait(); ok("Adam's engine learns of the next one", B.q('SELECT data FROM invites').some((x) => JSON.parse(x.data).next.endsWith(nx[0].slug)));
  const st3 = A.q('SELECT token FROM followers')[0].token; ok('stop link asks first', (await A.req(`/stop/${st3}`, null, { jar: {} })).text.includes('Yes, stop') && A.q('SELECT * FROM followers').length === 1);
  await A.req(`/stop/${st3}`, {}, { jar: {} }); ok('stop link works', A.q('SELECT * FROM followers').length === 0);
  ok('about page', (await A.req('/about', null, { jar: {} })).text.includes('Get your own'));
  r = await A.req('/setup.txt', null, { jar: {} }); ok('setup guide is readable as plain text', r.status === 200 && /^text\/plain/.test(r.h.get('content-type')) && r.text.includes('HOST_PASSWORD'));
  await A.req(`/host/e/${slug}/delete`, {}); ok('event delete cascades', A.q('SELECT * FROM votes').length === 0);
  const { nextDate, clock, until } = await import('../src/util.js');
  ok('monthly keeps the weekday', nextDate('2027-01-12', 'month') === '2027-02-09' && nextDate('2027-01-29', 'month') === '2027-02-26' && nextDate('2027-02-26', 'month') === '2027-03-26' && nextDate('2026-12-31', 'month') === '2027-01-28');
  ok('times read plainly', clock('12:00') === 'noon' && until({ time: '19:00' }, 3) === '10 pm');
  await B.req('/host/invites/1'); ok("Adam's engine sees it's gone", B.q('SELECT gone FROM invites')[0].gone === 1);
  for (let i = 0; i < 10; i++) await A.req('/host/login', { password: 'guess' }, { jar: {} });
  ok('password guessing gets blocked', (await A.req('/host/login', { password: 'guess' }, { jar: {} })).status === 429);
  const errs = [A, B].flatMap((e) => e.log.split('\n').filter((l) => /\[ERROR\]|Uncaught|D1_ERROR/.test(l))); ok('no server errors logged', !errs.length || (console.log(errs), false));
  console.log(`\nAll ${count} checks passed.`);
} catch (e) { console.error(e.message, '\n', e.stack.split('\n')[1], '\n--- A\n', A.log.slice(-2500)); process.exitCode = 1; } finally { process.env.KEEP ? null : (kill(), process.exit()); }
