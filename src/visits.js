// A count of how often the public pages get opened: the front page, About and the demo. Off until the host turns it on.
// It keeps a day, a page, where the link was and a number. Nothing about who, and never an invite, a reply or anyone's own page.
import { all, ensure, run, settings } from './db.js';
const PAGES = [['front', 'Front page', /^\/$/], ['about', 'About', /^\/about$/], ['demo', 'Demo: the welcome', /^\/demo$/], ['new', 'Demo: making an invite', /^\/demo\/new$/],
  ['host', 'Demo: as a host', /^\/demo\/host(\/|$)/], ['guest', 'Demo: as a guest', /^\/demo\/guest(\/|$)/]];
const SOURCES = { inside: 'Another page here', direct: 'Typed, texted or saved', link: "A link that didn't say where from", other: 'Everywhere else' };
// Programs that say what they are, and the big companies that rent out servers. People don't browse from a server room.
const ROBOT = /bot\b|crawl|spider|headless|preview|compatible;|facebookexternalhit|claude|gpt|curl|python/i;
const SERVERS = /amazon|google (llc|cloud)|digitalocean|hetzner|\bovh\b|m247|datacenter|hosting|linode|microsoft|oracle|contabo|alibaba|tencent|^cloudflare, inc/i;
export const SKIP = 'uncounted';

// Which page this counts as, or nothing. Invites, replies, /mine and /host aren't in PAGES, so they can't be counted.
export const pageOf = (path) => PAGES.find(([, , re]) => re.test(path))?.[0] || '';
export function sourceOf(req, host) {
  const site = req.headers.get('sec-fetch-site');
  if (site === 'same-origin') return 'inside';
  try {
    const u = new URL(req.headers.get('referer')), from = u.hostname.toLowerCase().replace(/^www\./, '');
    // Only the site's name. The rest of the address could say more than it should.
    if (u.host !== host && /^(https?|android-app):$/.test(u.protocol) && /^[a-z0-9.-]{4,60}$/.test(from) && from.includes('.')) return from;
  } catch { /* it didn't say */ }
  return site === 'none' || !site ? 'direct' : 'link';
}
export const isPerson = (req) => req.headers.get('sec-fetch-dest') === 'document' && !/prefetch|prerender/.test(req.headers.get('sec-purpose') || '')
  && !!req.headers.get('user-agent') && !ROBOT.test(req.headers.get('user-agent')) && !SERVERS.test(req.cf?.asOrganization || '');
// The host's own phone doesn't count, signed in or asked to be left out.
const isHost = (req) => new RegExp(`(^|;\\s*)(host|${SKIP})=[^;]`).test(req.headers.get('cookie') || '');
export const dayIn = (tz, ms = Date.now()) => new Date(ms).toLocaleDateString('en-CA', { timeZone: tz });

// Runs after the page has gone out, so a slow or broken count never holds anyone up.
export async function count(req, status, db) {
  const url = new URL(req.url), page = pageOf(url.pathname);
  if (!page || req.method !== 'GET' || status !== 200 || !isPerson(req) || isHost(req)) return;
  await ensure(db); const s = await settings(db, req.cf); if (s.count !== '1') return;
  // Thirty places a day gets a name. After that they go in together, so nobody can fill the database with made-up ones.
  await run(db, `INSERT INTO visits (day, page, source, n) SELECT ?1, ?2, CASE WHEN ?3 IN ('inside', 'direct', 'link') OR EXISTS (SELECT 1 FROM visits WHERE day = ?1 AND source = ?3)
    OR (SELECT COUNT(DISTINCT source) FROM visits WHERE day = ?1) < 30 THEN ?3 ELSE 'other' END, 1 WHERE true ON CONFLICT (day, page, source) DO UPDATE SET n = n + 1`, dayIn(s.tz), page, sourceOf(req, url.host));
}

// Adds it up for the host's page: the last 30 days, then every day there is.
export function addUp(rows, tz) {
  const from = dayIn(tz, Date.now() - 29 * 864e5), now = rows.filter((r) => r.day >= from), sum = (x) => x.reduce((t, r) => t + r.n, 0);
  const group = (x, k, name) => Object.entries(x.reduce((o, r) => { o[r[k]] = (o[r[k]] || 0) + r.n; return o; }, {})).map(([key, n]) => ({ key, name: name(key), n })).sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
  const came = now.filter((r) => r.source !== 'inside');
  return { opened: sum(now), came: sum(came), ever: sum(rows), pages: group(now, 'page', (k) => PAGES.find(([p]) => p === k)?.[1] || k), sources: group(came, 'source', (k) => SOURCES[k] || k), days: group(rows, 'day', (k) => k).sort((a, b) => a.key < b.key ? 1 : -1) };
}
export const tallyUp = async (db, tz) => addUp(await all(db, 'SELECT * FROM visits'), tz);
