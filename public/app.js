// Says out loud what sighted people see change.
const live = Object.assign(document.createElement('p'), { className: 'sr' }); live.setAttribute('role', 'status'); document.body.append(live);
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.dataset.confirm && !confirm(f.dataset.confirm)) return e.preventDefault();
  if (f.dataset.engine) {
    e.preventDefault();
    const v = f.engine.value.trim(), local = /^(https?:\/\/)?localhost(:|$)/.test(v);
    try {
      const u = new URL(/^https?:\/\//.test(v) ? v : (local ? 'http://' : 'https://') + v);
      location.href = `${u.origin}/host/invites/add?url=${encodeURIComponent(f.dataset.engine)}`;
    } catch { f.engine.setCustomValidity('Enter an address like invite.example.com'); f.engine.reportValidity(); }
    return;
  }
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
// A mistake inside a closed fold opens it, so the browser can point at it.
document.addEventListener('invalid', (e) => { for (let d = e.target.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; }, true);

// The hello on the demo's front page. It opens by itself once, and this browser remembers. After that it waits to be asked.
const hello = document.getElementById('hello');
if (hello) {
  document.querySelector('[data-hello]').hidden = false;
  hello.addEventListener('click', (e) => { if (e.target === hello) hello.close(); });
  let met = false; try { met = localStorage.getItem('met'); localStorage.setItem('met', '1'); } catch { /* storage is off, so it says hello again next time */ }
  if (!met) hello.showModal();
}
reveal();

// The part about TVs and consoles only matters with a screen and controllers in the room.
const scene = document.querySelector('[name=scene]'), deck = document.getElementById('deck');
if (scene && deck) scene.addEventListener('change', () => { deck.hidden = scene.value !== 'console'; if (!deck.hidden) live.textContent = "There's a new section, What's on deck"; });

// Who can drive: tap a number of hours and see what it does to the trip before saving.
document.querySelectorAll('[data-drive]').forEach((f) => f.addEventListener('change', () => {
  const pick = f.querySelector('[name=hours]:checked'), out = f.querySelector('[data-sum]'); if (!pick) return;
  const miles = +f.dataset.miles, got = (+f.dataset.drive + +pick.value) * f.dataset.mph, near = Math.round(got / 5) * 5; out.hidden = false;
  out.textContent = !got ? 'Nobody at the wheel yet.' : !miles ? `That makes about ${near} miles, with one turn each.` : got >= miles ? `That covers all ${miles} miles, with one turn each.` : `That makes about ${near} of ${miles} miles, with one turn each.`;
}));
