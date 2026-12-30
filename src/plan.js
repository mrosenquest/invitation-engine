// The house signature: a floor plan of the party, assembled from whatever the host filled in.
// No cat in the details, no cat on the plan. Numbers match the list underneath.
import { h, DETAILS } from './util.js';
const SPOT = { space: [116, 66], food: [290, 112], animals: [258, 196], access: [268, 34], bring: [70, 150], door: [118, 196] };
const none = (t) => /^\s*(no|none|nope|n\/a|nothing)\b/i.test(t || '');
export function numbers(d = {}) { const out = {}; let i = 0; for (const [k] of DETAILS) if (d[k] && SPOT[k]) out[k] = ++i; return out; }
const SEATS = [[165, 103], [190, 103], [215, 103], [165, 177], [190, 177], [215, 177], [136, 140], [244, 140]];

export function plan(p, { on = false, bare = false } = {}) {
  const d = p.details || {}, num = bare ? {} : numbers(d), has = (k) => bare ? true : d[k] && !none(d[k]);
  const count = Math.min(8, p.chosen ? p.going : p.replies);
  const what = ['a lamp and a good chair', 'a sofa under the window', 'a table with eight seats', has('food') && 'snacks along the wall', has('animals') && 'an animal asleep on the floor', has('access') && 'a bathroom', 'a door, slightly open'].filter(Boolean).join(', ');
  return h`<svg class="plan${on && ' on'}" viewBox="0 0 360 252" role="img" aria-label="${`Floor plan of the party: ${what}.${bare ? '' : ` ${count} of 8 seats filled.`}`}">
  <defs><radialGradient id="glow"><stop offset="0" class="g0"/><stop offset=".55" class="g1"/><stop offset="1" class="g2"/></radialGradient><clipPath id="room"><path d="M14 14H346V214H14Z"/></clipPath></defs>
  <g clip-path="url(#room)"><circle class="glow" cx="50" cy="50" r="190" fill="url(#glow)"/></g>
  <g class="rug"><rect x="118" y="84" width="144" height="112" rx="14"/></g>
  <g class="ln">
    <path class="wall" d="M60 214H14V14H140M240 14H346V214H100"/><path d="M140 11H240M140 17H240M190 11V17"/>
    <path d="M100 214V174"/><path class="dash" d="M100 174A40 40 0 0 0 60 214"/><path class="dash" d="M80 222V232Q80 243 92 243H346"/>
    <rect x="140" y="26" width="100" height="34" rx="9"/><path d="M152 26V46Q152 50 156 50H224Q228 50 228 46V26M190 26V50"/>
    <g transform="rotate(-38 88 88)"><rect x="70" y="72" width="36" height="34" rx="9"/><path d="M77 72V92Q77 96 81 96H95Q99 96 99 92V72"/></g>
    <circle cx="44" cy="44" r="15"/><circle class="bulb" cx="44" cy="44" r="6"/>
    <rect class="fillwall" x="150" y="118" width="80" height="44" rx="10"/>
    <rect class="fillwall" x="162" y="130" width="13" height="18" rx="2" transform="rotate(-9 168 139)"/><rect class="fillwall" x="183" y="130" width="13" height="18" rx="2"/><rect class="fillwall" x="204" y="130" width="13" height="18" rx="2" transform="rotate(12 210 139)"/>
    ${has('access') && h`<path d="M284 14V34M284 62V84H346"/><path class="dash" d="M284 34A28 28 0 0 1 312 62L284 62"/><rect x="322" y="20" width="18" height="9" rx="2"/><ellipse cx="331" cy="39" rx="8" ry="10"/><rect x="318" y="62" width="22" height="16" rx="4"/>`}
    ${has('food') && h`<rect x="306" y="98" width="32" height="64" rx="5"/><circle cx="322" cy="113" r="9"/><circle cx="322" cy="113" r="4"/><circle cx="322" cy="135" r="7"/><path d="M314 150H330M316 155H328"/>`}
    ${has('bring') && h`<rect x="24" y="138" width="34" height="26" rx="3"/><path d="M24 147H58M41 138V164"/>`}
  </g>
  <g class="seats">${SEATS.map(([x, y], i) => h`<circle cx="${x}" cy="${y}" r="8"${i < count && h` class="taken"`}/>`)}</g>
  ${has('animals') && h`<g class="beast"><path d="M312 196C326 196 332 188 326 178"/><ellipse cx="303" cy="194" rx="18" ry="12.5"/><circle cx="283" cy="191" r="10.5"/><path d="M273.5 188L272 174L282 181ZM292.5 188L294 174L284 181Z"/><path class="shut" d="M277 191q2.2 2.4 4.4 0M285 191q2.2 2.4 4.4 0"/></g>`}
  <g class="nums">${Object.entries(num).map(([k, i]) => h`<circle cx="${SPOT[k][0]}" cy="${SPOT[k][1]}" r="10"/><text x="${SPOT[k][0]}" y="${SPOT[k][1] + 4.5}">${i}</text>`)}</g></svg>`;
}
// A lamp, on its own, for pages without a party to draw.
export const lamp = () => h`<svg class="lamp" viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="glow"><stop offset="0" class="g0"/><stop offset=".55" class="g1"/><stop offset="1" class="g2"/></radialGradient></defs><circle cx="60" cy="50" r="58" fill="url(#glow)"/><g class="ln"><path class="fillwall" d="M42 28H78L90 60H30Z"/><path d="M60 60V104M42 106H78M74 60V74"/><circle class="bulb" cx="74" cy="77" r="3"/></g></svg>`;
