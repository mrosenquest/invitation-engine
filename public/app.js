// Says out loud what sighted people see change.
const live = Object.assign(document.createElement('p'), { className: 'sr' }); live.setAttribute('role', 'status'); document.body.append(live);
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.dataset.confirm && !confirm(f.dataset.confirm)) return e.preventDefault();
  if (f.method === 'post') setTimeout(() => f.querySelectorAll('button').forEach((b) => { b.disabled = true; }));
});
// The browser's own calendar greys out days that have gone by.
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const floor = (el) => { if (!el.value || el.value >= today()) el.min = today(); };
document.querySelectorAll('[data-min]').forEach(floor);
addEventListener('pageshow', () => document.querySelectorAll('button:disabled').forEach((b) => { b.disabled = false; }));
document.addEventListener('input', (e) => e.target.setCustomValidity?.(''));
// Getting back can't come before leaving, and the calendar opens on the right month.
const back = (row) => { const from = row?.querySelector('[name=date]'), to = row?.querySelector('[name=last]'); if (to && from.value) to.min = from.value; };
document.querySelectorAll('.daterow').forEach(back); document.addEventListener('change', (e) => back(e.target.closest('.daterow')));
// A link to something on the plan opens whatever it's tucked inside.
const reveal = () => { const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (!el) return; for (let d = el.parentElement.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; el.scrollIntoView(); };
addEventListener('hashchange', reveal);
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const rows = document.getElementById('rows');
  if (b.dataset.copy) {
    const el = document.querySelector(b.dataset.copy), was = b.textContent;
    try { await navigator.clipboard.writeText(el.textContent); b.textContent = live.textContent = 'Copied'; setTimeout(() => { b.textContent = was; live.textContent = ''; }, 1600); }
    catch { getSelection().selectAllChildren(el); }
  } else if (b.dataset.share) {
    navigator.share({ text: document.querySelector(b.dataset.share).textContent }).catch(() => {});
  } else if ('hello' in b.dataset) {
    hello.showModal();
  } else if (b.dataset.depth) {
    folds().forEach((d) => { d.open = b.dataset.depth === 'all'; });
  } else if (b.dataset.add) {
    const last = rows.lastElementChild, row = document.getElementById('row').content.firstElementChild.cloneNode(true), d = last?.querySelector('[name=date]').value;
    if (d) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + +b.dataset.add); row.querySelector('[name=date]').value = x.toISOString().slice(0, 10); row.querySelector('[name=time]').value = last.querySelector('[name=time]').value;
      const back = last.querySelector('[name=last]')?.value; if (back) { const y = new Date(back + 'T00:00:00Z'); y.setUTCDate(y.getUTCDate() + +b.dataset.add); row.querySelector('[name=last]').value = y.toISOString().slice(0, 10); } }
    row.querySelectorAll('[type=date]').forEach(floor);
    rows.append(row); row.querySelector('[name=date]').focus();
  } else if ('remove' in b.dataset && rows.children.length > 1) { b.closest('li').remove(); live.textContent = 'Date removed'; rows.lastElementChild.querySelector('[name=date]').focus(); }
});

// The share menu, where there is one. Closing it without sending is fine.
if (navigator.share) document.querySelectorAll('[data-share]').forEach((b) => { b.hidden = false; });

// Quick or everything: opens or closes every fold at once, and shows which one you're looking at.
const folds = () => [...document.querySelectorAll('.fold:not(.own, .part)')];
const mark = () => document.querySelectorAll('[data-depth]').forEach((b) => b.setAttribute('aria-pressed', folds().every((d) => d.open === (b.dataset.depth === 'all'))));
document.querySelectorAll('.depth').forEach((d) => { d.hidden = false; }); mark();
document.addEventListener('toggle', mark, true);
// A link to a form that's folded away opens it first.
document.querySelectorAll('[data-open]').forEach((a) => a.addEventListener('click', () => { const d = document.querySelector(a.hash)?.closest('details'); if (d) d.open = true; }));
// A mistake inside a closed fold opens it, so the browser can point at it.
document.addEventListener('invalid', (e) => { for (let d = e.target.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; }, true);

// The hello on the demo's front page. It only opens from "Who made this?", never by itself.
const hello = document.getElementById('hello');
if (hello) {
  document.querySelector('[data-hello]').hidden = false;
  hello.addEventListener('click', (e) => { if (e.target === hello) hello.close(); });
}
reveal();

// A guest's usual answers, kept in this browser and nowhere else. Nothing here talks to the site: it fills in boxes, and the
// guest still presses send. In a private window, or with storage turned off, it quietly does nothing.
const USUAL = 'usual', usual = { get() { try { return JSON.parse(localStorage.getItem(USUAL)); } catch { return null; } }, set(v) { try { if (v) localStorage.setItem(USUAL, JSON.stringify(v)); else localStorage.removeItem(USUAL); return true; } catch { return false; } } };
const chips = (f, sel = '') => [...f.querySelectorAll(`[name=c_note]${sel}`)];
// A note that isn't on offer here goes in their own words, so nothing about them is lost.
const fillIn = (f, v) => {
  f.elements.name.value = v.name || ''; f.elements.email.value = v.email || ''; const left = [], picked = f.querySelector('.picked');
  for (const x of v.notes || []) { const c = chips(f).find((b) => b.value === x); if (!c) { left.push(x); continue; } c.checked = true; if (picked) { picked.append(c.closest('label')); picked.hidden = false; } }
  f.elements.d_note.value = [...left, v.words].filter(Boolean).join('\n'); if (f.elements.unlisted) f.elements.unlisted.checked = !!v.unlisted;
};
const readOff = (f, sel, words) => ({ name: f.elements.name.value.trim(), email: f.elements.email?.value.trim(), notes: chips(f, sel).filter((b) => b.checked).map((b) => b.value), words, unlisted: !!f.elements.unlisted?.checked });
const filled = document.querySelector('[data-filled]'), later = document.querySelector('[data-usual]');
if (filled) {
  const f = filled.closest('form'), have = usual.get();
  // Answering for someone else, or fixing a mistake, is no time to fill anything in.
  if (have && !f.elements.other && !f.elements.name.value) { fillIn(f, have); filled.hidden = false; }
}
// Right after a reply, one button keeps what was just typed. What's theirs every time is kept, and what's about tonight isn't.
if (later && !usual.get()) {
  later.hidden = false; later.parentElement.hidden = false;
  later.querySelector('[data-keep]').addEventListener('click', () => {
    const f = document.getElementById('reply'), out = document.querySelector('[data-kept]'), kept = usual.set({ ...readOff(f, '[data-standing]', ''), email: later.dataset.email });
    if (!kept) out.textContent = "This browser won't keep things, so there's nothing to fill in next time."; out.hidden = false; later.hidden = true; out.focus();
  });
}
const mineToo = document.getElementById('usual');
if (mineToo) {
  const out = mineToo.querySelector('[data-said]'), tell = (t) => { out.textContent = t; out.hidden = false; out.scrollIntoView({ block: 'center' }); }, have = usual.get();
  document.getElementById('usual-off').hidden = true; mineToo.hidden = false; if (have) fillIn(mineToo, have);
  mineToo.addEventListener('submit', (e) => { e.preventDefault(); tell(usual.set(readOff(mineToo, '', mineToo.elements.d_note.value.trim())) ? 'Kept here, and nowhere else.' : "This browser won't keep things, so there's nothing to fill in next time."); });
  mineToo.querySelector('[data-wipe]').addEventListener('click', () => { usual.set(null); mineToo.reset(); tell('Forgotten.'); });
}
// Forgetting a phone forgets this too, unless they backed out of the question it asks first.
document.addEventListener('submit', (e) => { if (!e.defaultPrevented && 'forget' in e.target.dataset) usual.set(null); });

// The last look: each line says what it says now, not what it said when the page opened.
const stop = (x) => /[.?!]$/.test(x) ? x : `${x}.`;
// Who can come, said the way whoCan in src/views.js says it.
const whoSaid = (d) => { const v = (k) => d.querySelector(`[name=${k}]`), few = +v('min_people').value, most = +v('spots').value, room = [few > 1 && `needs at least ${few} people`, most ? `room for ${most}` : 'no limit'].filter(Boolean).join(', with ');
  return [v('hours')?.selectedOptions[0].textContent, v('repeat')?.selectedOptions[0].textContent, room[0].toUpperCase() + room.slice(1), v('plus_ones').checked ? v('plus_ones').nextElementSibling.textContent : 'No plus ones', v('show_names').checked ? "Guests see who's coming" : "Guests don't see who's coming", v('shareable')?.checked && 'Guests can pass it along']; };
document.querySelectorAll('.look').forEach((f) => f.addEventListener('input', (e) => {
  const d = e.target.closest('.fold'); if (!d) return; const on = d.querySelector('[name=who]') ? whoSaid(d) : [...d.querySelectorAll('select,input,textarea')].map((x) => x.type === 'checkbox' ? x.checked && (x.name === 'gear' || x.name.startsWith('rule_') ? x.nextElementSibling.textContent : x.value) : x.name === 'tvs' || x.name === 'consoles' ? +x.value > 0 && `${x.value} ${x.name === 'tvs' ? 'TV' : 'console'}${+x.value > 1 ? 's' : ''}` : x.matches('select') ? x.selectedOptions[0].textContent : x.value.trim().replace(/\s*\n\s*/g, '. '));
  d.querySelector('summary small').textContent = on.filter(Boolean).map(stop).join(' ') || "Nothing here, so it won't show.";
}));

// Finding things as you type. It happens here, in the page, so nothing typed goes anywhere. Needs scripts, so the box stays
// hidden without them, and everything it searches is still there to scroll through.
const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
// "Drawing", "draws" and "draw" are the same thing to somebody looking.
const stem = (w) => w.length > 5 && w.endsWith('ing') ? w.slice(0, -3) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w;
const SMALL = new Set('a an and at for in me my of on or some something the to with night nights party event evening'.split(' '));
const asked = (t) => { const all = plain(t), real = all.filter((w) => !SMALL.has(w)); return (real.length ? real : all).map(stem); };
const has = (t, w) => plain(t).some((x) => x.startsWith(w)), calm = { t: 0, say(words) { clearTimeout(calm.t); calm.t = setTimeout(() => { live.textContent = words; }, 600); } };
const find = document.getElementById('find');
if (find) {
  const shelf = document.getElementById('shelf'), found = document.getElementById('found'), [title, list, none] = found.children;
  const cards = [...shelf.querySelectorAll('[data-say]')].map((li, n) => { const [name, like, ...answers] = li.dataset.say.split('|'); return { li, n, home: li.parentElement, name, like, answers }; });
  find.closest('[data-find]').hidden = false;
  const look = () => {
    const words = asked(find.value); for (const c of cards) { c.li.querySelector('.why')?.remove(); c.home.append(c.li); }
    shelf.hidden = words.length > 0; found.hidden = !words.length; if (!words.length) return calm.say('');
    // A match in the name counts most, then in what it's like, then in one of its answers. Every word has to be somewhere.
    const hits = cards.map((c) => { let score = 0, why = ''; for (const w of words) { if (has(c.name, w)) score += 9; else if (has(c.like, w)) score += 3; else { const a = c.answers.find((x) => has(x, w)); if (!a) return null; score += 1; why ||= a; } } return { ...c, score, why }; }).filter(Boolean).sort((a, b) => b.score - a.score || a.n - b.n);
    for (const { li, why } of hits) { list.append(li); if (why) li.querySelector('a').append(Object.assign(document.createElement('span'), { className: 'why', textContent: why })); }
    title.textContent = hits.length === 1 ? '1 match' : hits.length ? `${hits.length} matches` : 'No matches'; none.hidden = hits.length > 0; calm.say(title.textContent);
  };
  find.addEventListener('input', look); find.addEventListener('keydown', (e) => { if (e.key === 'Enter') find.blur(); });
  addEventListener('pageshow', look);
}
// The same for answers, in the template builder. Ones from other templates only turn up when somebody looks for them, or once they're picked.
const sift = document.querySelector('[data-sift]');
if (sift) {
  const box = sift.querySelector('input'), asks = [...sift.parentElement.querySelectorAll('.ask')].map((el) => ({ el, far: el.querySelector('[data-far]'), chips: [...el.querySelectorAll('.chips label:not(.words)')], folds: [...el.querySelectorAll('.chips details')], also: el.querySelector('.also') }));
  sift.hidden = false; box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); box.blur(); } });
  box.addEventListener('input', () => {
    const words = asked(box.value); let hits = 0; sift.parentElement.classList.toggle('sifting', words.length > 0);
    for (const a of asks) {
      let here = 0; for (const c of a.chips) { const yes = !words.length || words.every((w) => has(c.textContent, w)), on = c.firstElementChild.checked; if (yes) here++; c.hidden = words.length ? !yes : !!c.closest('[data-far]') && !on; }
      if (a.far) a.far.hidden = [...a.far.children].every((c) => c.hidden);
      a.el.hidden = words.length > 0 && !here; a.also.hidden = words.length > 0; hits += here;
      // A closed part can't show what was found in it. Clearing the box puts them back how they were.
      for (const d of a.folds) { if (words.length) { d.dataset.was ??= d.open ? 'open' : ''; d.open = true; } else if ('was' in d.dataset) { d.open = !!d.dataset.was; delete d.dataset.was; } }
    }
    document.querySelector('[data-none]').hidden = !words.length || hits > 0; calm.say(words.length ? hits === 1 ? '1 answer' : hits ? `${hits} answers` : 'No answer like that yet' : '');
  });
}

// The part about TVs and consoles only matters with a screen and controllers in the room.
const scene = document.querySelector('[name=scene]'), deck = document.getElementById('deck');
if (scene && deck) scene.addEventListener('change', () => { deck.hidden = scene.value !== 'console'; if (!deck.hidden) live.textContent = "There's a new section, What's on deck"; });

// Who can drive: tap a number of hours and see what it does to the trip before saving.
document.querySelectorAll('[data-drive]').forEach((f) => f.addEventListener('change', () => {
  const pick = f.querySelector('[name=hours]:checked'), out = f.querySelector('[data-sum]'); if (!pick) return;
  const miles = +f.dataset.miles, got = (+f.dataset.drive + +pick.value) * f.dataset.mph, near = Math.round(got / 5) * 5, who = f.dataset.who; out.hidden = false;
  out.textContent = !got ? 'Nobody at the wheel yet.' : !miles ? `That makes about ${near} miles, ${who}.` : got >= miles ? `That covers all ${miles} miles, ${who}.` : `That makes about ${near} of ${miles} miles, ${who}.`;
}));
