// The house signature: a floor plan of the party, assembled from whatever the host filled in.
// No cat in the details, no cat on the plan. Numbers match the list underneath.
import { h, DETAILS, Raw } from './util.js';
import { SCENES } from './templates.js';
const SPOT = { space: [116, 66], food: [290, 112], animals: [258, 196], access: [268, 34], bring: [70, 150], door: [118, 196] };
const none = (t) => /^\s*(no|none|nope|n\/a|nothing)\b/i.test(t || '');
export function numbers(d = {}) { const out = {}; let i = 0; for (const [k] of DETAILS) if (d[k] && SPOT[k]) out[k] = ++i; return out; }
const ring = (n, cx, cy, rx, ry, a0 = -90) => [...Array(n)].map((_, i) => { const a = (a0 + i * 360 / n) * Math.PI / 180; return [+(cx + rx * Math.cos(a)).toFixed(1), +(cy + ry * Math.sin(a)).toFixed(1), a]; });
const long = [[165, 103], [190, 103], [215, 103], [165, 177], [190, 177], [215, 177], [136, 140], [244, 140]];
const sides = (x) => [[x, 113], [x, 167], [x - 25, 140], [x + 25, 140]];
const sofa = [[160, 118], [180, 118], [200, 118], [220, 118], [150, 142], [177, 142], [203, 142], [230, 142]];
const table = '<rect class="fillwall" x="150" y="118" width="80" height="44" rx="10"/>';
const openBook = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="fillwall" d="M0 -5C-4 -8 -10 -8 -13 -6V6C-10 4 -4 4 0 7C4 4 10 4 13 6V-6C10 -8 4 -8 0 -5ZM0 -5V7"/></g>`;
const screen = '<path d="M152 184H228" stroke-width="5"/><path d="M180 190H200"/>';
const easels = ring(8, 190, 140, 60, 45, -67.5), nooks = [[140, 106], [182, 98], [232, 104], [246, 146], [222, 178], [178, 172], [138, 164], [184, 136]];
// Each scene: eight seats, and what they're gathered around.
const SCENE = {
  cards: [long, `${table}<rect x="162" y="130" width="13" height="18" rx="2" transform="rotate(-9 168 139)"/><rect x="183" y="130" width="13" height="18" rx="2"/><rect x="204" y="130" width="13" height="18" rx="2" transform="rotate(12 210 139)"/>`],
  board: [long, `${table}<rect x="173" y="123" width="34" height="34" rx="2"/><path d="M173 134.300H207M173 145.700H207M184.300 123V157M195.700 123V157"/><circle class="solid" cx="178.700" cy="128.700" r="3"/><circle class="solid" cx="201.300" cy="140" r="3"/><circle class="solid" cx="190" cy="151.300" r="3"/><rect x="157" y="136" width="8" height="8" rx="1.500" transform="rotate(15 161 140)"/><circle class="solid" cx="219" cy="140" r="2"/>`],
  pairs: [[...sides(152), ...sides(228)], [152, 228].map((x) => `<rect class="fillwall" x="${x - 14}" y="126" width="28" height="28" rx="6"/><path d="M${x - 7} 133H${x + 7}V147H${x - 7}ZM${x - 7} 133L${x + 7} 147"/>`).join('')],
  console: [sofa, `${screen}<rect x="164" y="157" width="18" height="9" rx="4.500"/><rect x="198" y="157" width="18" height="9" rx="4.500"/><path d="M173 166C173 176 184 172 184 182M207 166C207 176 196 172 196 182"/>`],
  film: [sofa, `${screen}<path class="dash" d="M152 180L138 158M228 180L242 158"/>`],
  easels: [easels, `<circle class="fillwall" cx="190" cy="140" r="15"/><circle cx="190" cy="140" r="5"/>${easels.map(([, , a]) => { const x = 190 + 40 * Math.cos(a), y = 140 + 30 * Math.sin(a), px = -Math.sin(a) * 8, py = Math.cos(a) * 8; return `<path d="M${(x - px).toFixed(1)} ${(y - py).toFixed(1)}L${(x + px).toFixed(1)} ${(y + py).toFixed(1)}" stroke-width="3"/>`; }).join('')}`],
  circle: [ring(8, 190, 140, 56, 42), `<circle class="fillwall" cx="190" cy="140" r="21"/>${openBook(190, 139)}`],
  cafe: [[...sides(152), ...sides(228)], [152, 228].map((x) => `<circle class="fillwall" cx="${x}" cy="140" r="15"/>`).join('') + '<path d="M146 134H158Q160 134 160 136V141Q160 143 158 143H152L148 147V143H146Q144 143 144 141V136Q144 134 146 134ZM222 134H234Q236 134 236 136V141Q236 143 234 143H232V147L228 143H222Q220 143 220 141V136Q220 134 222 134Z"/>'],
  craft: [long, `${table}<circle cx="172" cy="140" r="11"/><path d="M163 134C170 132 178 136 182 144M162 141C168 138 176 142 178 149M168 130C175 131 181 136 183 140M180 148C190 156 194 144 200 148"/><circle cx="208" cy="148" r="3.500"/><circle cx="217" cy="148" r="3.500"/><path d="M210 145L219 128M215 145L206 128"/>`],
  reading: [nooks, nooks.map(([x, y], i) => openBook(x + (i % 2 ? 13 : -13), y + 11, 0.5)).join('')],
  dinner: [long, `${table}<circle cx="190" cy="140" r="10"/><circle cx="190" cy="140" r="6"/>${[165, 215].map((x) => [127, 153].map((y) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('')).join('')}<path d="M198 133L206 126"/>`],
};
const tidy = (s) => new Raw(s.replace(/(\.\d*?[1-9])0+(?=\D)|\.0+(?=\D)/g, '$1'));
const glow = (id) => h`<radialGradient id="${id}"><stop offset="0" class="g0"/><stop offset=".55" class="g1"/><stop offset="1" class="g2"/></radialGradient>`;
const seats = (list, count) => h`<g class="seats">${list.map(([x, y], i) => h`<circle cx="${x}" cy="${y}" r="8"${i < count && h` class="taken"`}/>`)}</g>`;

export function plan(p, { on = false, bare = false } = {}) {
  const d = p.details || {}, num = bare ? {} : numbers(d), has = (k) => bare || (d[k] && !((k === 'food' || k === 'animals') && none(d[k])));
  const key = SCENE[d.scene] ? d.scene : 'cards', [spots, art] = SCENE[key], pets = has('animals') && (bare ? 'cat' : d.animals.toLowerCase());
  const dog = pets && /\b(dog|dogs|pup|puppy)\b/.test(pets), cat = pets && (!dog || /\b(cat|cats|kitten|kittens)\b/.test(pets));
  const count = Math.min(8, p.chosen ? p.going : p.replies) || 0;
  const what = ['a lamp and a good chair', 'a sofa under the window', `in the middle, ${SCENES.find(([k]) => k === key)[1].toLowerCase()}`, has('food') && 'snacks along the wall', dog && 'a dog lying by the door', cat && 'an animal asleep on the floor', has('access') && 'a bathroom', 'a door, slightly open'].filter(Boolean).join(', ');
  return h`<svg class="plan${on && ' on'}" viewBox="0 0 360 252" role="img" aria-label="${`Floor plan of the party: ${what}.${bare ? '' : ` ${count} of 8 seats filled.`}`}">
  <defs>${glow('glow')}<clipPath id="room"><path d="M14 14H346V214H14Z"/></clipPath></defs>
  <g clip-path="url(#room)"><circle class="glow" cx="50" cy="50" r="190" fill="url(#glow)"/></g>
  <g class="rug"><rect x="118" y="84" width="144" height="112" rx="14"/></g>
  <g class="ln">
    <path class="wall" d="M60 214H14V14H140M240 14H346V214H100"/><path d="M140 11H240M140 17H240M190 11V17"/>
    <path d="M100 214V174"/><path class="dash" d="M100 174A40 40 0 0 0 60 214"/><path class="dash" d="M80 222V232Q80 243 92 243H346"/>
    <rect x="140" y="26" width="100" height="34" rx="9"/><path d="M152 26V46Q152 50 156 50H224Q228 50 228 46V26M190 26V50"/>
    <g transform="rotate(-38 88 88)"><rect x="70" y="72" width="36" height="34" rx="9"/><path d="M77 72V92Q77 96 81 96H95Q99 96 99 92V72"/></g>
    <circle cx="44" cy="44" r="15"/><circle class="bulb" cx="44" cy="44" r="6"/>${tidy(art)}
    ${has('access') && h`<path d="M284 14V34M284 62V84H346"/><path class="dash" d="M284 34A28 28 0 0 1 312 62L284 62"/><rect x="322" y="20" width="18" height="9" rx="2"/><ellipse cx="331" cy="39" rx="8" ry="10"/><rect x="318" y="62" width="22" height="16" rx="4"/>`}
    ${has('food') && h`<rect x="306" y="98" width="32" height="64" rx="5"/><circle cx="322" cy="113" r="9"/><circle cx="322" cy="113" r="4"/><circle cx="322" cy="135" r="7"/><path d="M314 150H330M316 155H328"/>`}
    ${has('bring') && h`<rect x="24" y="138" width="34" height="26" rx="3"/><path d="M24 147H58M41 138V164"/>`}
  </g>
  ${seats(spots, count)}
  ${cat && h`<g class="beast"><path d="M312 196C326 196 332 188 326 178"/><ellipse cx="303" cy="194" rx="18" ry="12.5"/><circle cx="283" cy="191" r="10.5"/><path d="M273.5 188L272 174L282 181ZM292.5 188L294 174L284 181Z"/><path class="shut" d="M277 191q2.2 2.4 4.4 0M285 191q2.2 2.4 4.4 0"/></g>`}
  ${dog && h`<g class="beast"><path d="M52 199Q60 197 59 189"/><ellipse cx="42" cy="199" rx="15" ry="9.5"/><circle cx="29" cy="193" r="9.5"/><ellipse class="ear" cx="20.5" cy="195" rx="4" ry="7.5" transform="rotate(12 20.5 195)"/><ellipse class="ear" cx="37.5" cy="195" rx="4" ry="7.5" transform="rotate(-12 37.5 195)"/><path class="shut" d="M24.5 192q1.8 2 3.6 0M30 192q1.8 2 3.6 0"/><circle class="nose" cx="29" cy="198" r="1.7"/></g>`}
  <g class="nums">${Object.entries(num).map(([k, i]) => { const [x, y] = k === 'animals' && dog && !cat ? [66, 184] : SPOT[k]; return h`<circle cx="${x}" cy="${y}" r="10"/><text x="${x}" y="${y + 4.5}">${i}</text>`; })}</g></svg>`;
}
// Just the middle of the room, for choosing a kind of night.
export const vignette = (scene, id) => { const [spots, art] = SCENE[scene] || SCENE.cards; return h`<svg class="plan on" viewBox="106 76 168 128" aria-hidden="true"><defs>${glow('g-' + id)}</defs><circle class="glow" cx="112" cy="80" r="120" fill="url(#${'g-' + id})"/><g class="ln">${tidy(art)}</g>${seats(spots, 5)}</svg>`; };
// A lamp, on its own, for pages without a party to draw.
export const lamp = () => h`<svg class="lamp" viewBox="0 0 120 120" aria-hidden="true"><defs>${glow('glow')}</defs><circle cx="60" cy="50" r="58" fill="url(#glow)"/><g class="ln"><path class="fillwall" d="M42 28H78L90 60H30Z"/><path d="M60 60V104M42 106H78M74 60V74"/><circle class="bulb" cx="74" cy="77" r="3"/></g></svg>`;
