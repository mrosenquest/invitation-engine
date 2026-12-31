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
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const rows = document.getElementById('rows');
  if (b.dataset.copy) {
    const el = document.querySelector(b.dataset.copy), was = b.textContent;
    try { await navigator.clipboard.writeText(el.textContent); b.textContent = live.textContent = 'Copied'; setTimeout(() => { b.textContent = was; live.textContent = ''; }, 1600); }
    catch { getSelection().selectAllChildren(el); }
  } else if (b.dataset.add) {
    const last = rows.lastElementChild, row = document.getElementById('row').content.firstElementChild.cloneNode(true), d = last?.querySelector('[name=date]').value;
    if (d) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + +b.dataset.add); row.querySelector('[name=date]').value = x.toISOString().slice(0, 10); row.querySelector('[name=time]').value = last.querySelector('[name=time]').value; }
    floor(row.querySelector('[name=date]'));
    rows.append(row); row.querySelector('[name=date]').focus();
  } else if ('remove' in b.dataset && rows.children.length > 1) { b.closest('li').remove(); live.textContent = 'Date removed'; rows.lastElementChild.querySelector('[name=date]').focus(); }
});
