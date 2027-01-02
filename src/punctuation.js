// Keyboards type one straight mark for an opening quote, a closing quote, an apostrophe, a foot and an inch. Readers get the real
// ones. The words in this project, in the database and in /api keep whatever was typed. They're set properly on the way out: pages
// in signed() in src/index.js, emails in deliver() in src/mail.js, calendar files in ics() in src/util.js, texts in src/views.js.
const fresh = () => ({ last: ' ', two: false, one: false });
const OPENS = /[\s([{\-\/\u2013\u2014\u2018\u201c]/, DIGIT = /\d/, LETTER = /\p{L}/u;
// Something left off the front takes an apostrophe, not an opening quote: 'til, 'em, rock 'n' roll, the '90s.
const LEFT_OFF = /^(?:\d\ds?|til|tis|twas|em|n|cause|cuz|round|bout)(?![\p{L}\p{N}])/iu;
// `at` carries what came before, for a sentence that runs through a link or some bold.
export function typeset(text, at = fresh()) {
  const s = String(text ?? ''), keep = []; let was = -2, made = '';
  // An address has to survive being copied, so only the marks around it change.
  for (const m of s.matchAll(/\S+/g)) if (/@|:\/\//.test(m[0])) { const a = m.index + m[0].match(/^["'(]*/)[0].length; keep.push([a, Math.max(a, m.index + m[0].replace(m[0].includes('://') ? /["'),.;:!?]*$/ : /(?:'s)?["'),.;:!?]*$/, '').length)]); }
  const out = s.replace(/["']/g, (q, i) => {
    if (keep.some(([a, b]) => i >= a && i < b)) return q;
    const before = i === 0 ? at.last : i - 1 === was ? made : s[i - 1], next = s[i + 1] || '', opens = OPENS.test(before), bare = !next || /\s/.test(next); was = i;
    if (q === '"') {
      if (DIGIT.test(before) && !at.two) return made = '\u2033';
      at.two = opens && !(at.two && bare); return made = at.two ? '\u201c' : '\u201d';
    }
    if (opens && !bare && !LEFT_OFF.test(s.slice(i + 1, i + 9))) { at.one = true; return made = '\u2018'; }
    if (DIGIT.test(before) && !at.one && !LETTER.test(next)) return made = '\u2032';
    if (!LETTER.test(next)) at.one = false;
    return made = '\u2019';
  });
  if (out) at.last = out.at(-1); return out;
}
// Puts them back the way a keyboard types them, one for one, so two ways of typing the same words still match.
export const plain = (text) => String(text ?? '').replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"');

// A whole page: the words, and the parts of a tag that somebody sees or hears. Code is left alone, and so is every value a form
// sends back, except in a box of typed words, where people can see it.
const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'cite', 'em', 'i', 'mark', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'code']), CODE = new Set(['code', 'pre', 'script', 'style']);
const marks = (t) => t.replace(/&#39;/g, "'").replace(/&#34;|&quot;/g, '"'), SPOKEN = /( (?:alt|title|aria-label|placeholder|data-confirm|data-who|data-say))="([^"]*)"/g;
const said = (_, name, v) => `${name}="${typeset(marks(v)).replace(/"/g, '&#34;').replace(/'/g, '&#39;')}"`;
export function typesetPage(html) {
  let at = fresh(), code = '';
  return html.replace(/<(\/?)([a-z][a-z0-9]*)([^>"]*(?:"[^"]*"[^>"]*)*)>|[^<]+/gi, (m, end, tag, attrs) => {
    if (!tag) { if (code) { at.last = m.at(-1); return m; } return typeset(marks(m), at); }
    if (CODE.has(tag)) code = end ? '' : tag;
    if (!INLINE.has(tag)) at = fresh();
    if (end || !attrs.includes('=')) return m;
    const typed = tag === 'input' && !/ type="(?!text")/.test(attrs), card = tag === 'meta' && / property="og:/.test(attrs);
    return `<${tag}${attrs.replace(SPOKEN, said).replace(typed ? /( value)="([^"]*)"/ : card ? /( content)="([^"]*)"/ : /(?!)/, said)}>`;
  });
}
