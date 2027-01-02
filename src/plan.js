// The house signature: a floor plan of the party, assembled from whatever the host filled in.
// No cat in the details, no cat on the plan. Numbers match the list underneath.
import { h, DETAILS, Raw } from './util.js';
import { SCENES } from './templates.js';
import { carsIn } from './drive.js';
const SPOT = { space: [116, 66], food: [290, 112], animals: [258, 196], access: [268, 34], bring: [70, 150], door: [118, 196] };
// Out in the world: the place in the middle, where to meet, and what comes after.
const OUT_SPOT = { space: [106, 74], access: [292, 20], food: [302, 86], bring: [24, 100], after: [297, 156], meet: [30, 158] };
// Access is drawn for what it says: a bathroom if one's mentioned, steps at the door if there are any. Anything else stays in the list.
const steps = (v) => String(v || '').split('\n').some((l) => /\b(stairs?|steps?|flights?|walk-?up)\b/i.test(l) && !/\b(no|without( any)?|zero|step-?free) (steps?|stairs?)\b/i.test(l)), bath = (v) => /\b(bathrooms?|restrooms?|toilets?|washrooms?)\b/i.test(v || '');
const STEPS = new Raw([216, 222, 228].map((y, i) => `<path d="M${56 - i * 4} ${y}H${104 + i * 4}"/>`).join('')), OUT_STEPS = new Raw([212, 217].map((y, i) => `<path d="M${174 - i * 4} ${y}H${206 + i * 4}"/>`).join(''));
// Some answers mean there's nothing there to draw.
const ABSENT = { food: /^(no|none|nope|n\/a|nothing|eat before|eat first|we eat)\b/i, animals: /^(no|none|nope|n\/a|nothing)\b/i, after: /^(no|none|nope|n\/a|nothing|straight home)\b/i, bring: /^(nothing|just yourself)\b/i };
const there = (d, k) => !!d[k] && (k !== 'access' || steps(d[k]) || bath(d[k])) && !(ABSENT[k] && (k !== 'bring' || d.out) && d[k].split('\n').every((l) => !l.trim() || ABSENT[k].test(l.trim())));
export function numbers(d = {}) { const out = {}; const at = d.out ? OUT_SPOT : SPOT; let i = 0; for (const [k] of DETAILS) if (there(d, k) && at[k]) out[k] = ++i; return out; }
// Where the number for access goes: by the bathroom, or by the door if it's only steps.
const spotOf = (k, d) => k === 'access' && !bath(d.access) ? (d.out ? [226, 216] : [34, 230]) : (d.out ? OUT_SPOT : SPOT)[k];
const ring = (n, cx, cy, rx, ry, a0 = -90) => [...Array(n)].map((_, i) => { const a = (a0 + i * 360 / n) * Math.PI / 180; return [+(cx + rx * Math.cos(a)).toFixed(1), +(cy + ry * Math.sin(a)).toFixed(1), a]; });
const long = [[165, 103], [190, 103], [215, 103], [165, 177], [190, 177], [215, 177], [136, 140], [244, 140]];
const sides = (x) => [[x, 113], [x, 167], [x - 25, 140], [x + 25, 140]];
const sofa = [[160, 118], [180, 118], [200, 118], [220, 118], [150, 142], [177, 142], [203, 142], [230, 142]];
const table = '<rect class="fillwall" x="150" y="118" width="80" height="44" rx="10"/>';
const openBook = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="fillwall" d="M0 -5C-4 -8 -10 -8 -13 -6V6C-10 4 -4 4 0 7C4 4 10 4 13 6V-6C10 -8 4 -8 0 -5ZM0 -5V7"/></g>`;
const screen = '<path d="M152 184H228" stroke-width="5"/><path d="M180 190H200"/>';
const easels = ring(8, 190, 140, 60, 45, -67.5), nooks = [[140, 106], [182, 98], [232, 104], [246, 146], [222, 178], [178, 172], [138, 164], [184, 136]];
const rows = [[154, 126], [178, 130], [202, 130], [226, 126], [148, 158], [176, 163], [204, 163], [232, 158]], stand = [[152, 132], [178, 126], [204, 128], [230, 134], [138, 162], [168, 158], [214, 160], [242, 166]];
const tree = (x, y, r = 12) => `<circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x} ${y - r / 2}V${y + r / 2}M${x - r / 2} ${y}H${x + r / 2}"/>`;
const stall = (x, y, up) => `<rect x="${x}" y="${y}" width="38" height="18" rx="2"/><path d="M${x} ${y + (up ? 18 : 0)}${[0, 1, 2, 3].map(() => `q4.750 ${up ? 7 : -7} 9.500 0`).join('')}"/>`;
// Open-air ones get a dotted edge instead of walls.
const OPEN = new Set(['diamond', 'trail', 'stalls', 'van', 'camp']);
const van = [[142, 124], [142, 156], [168, 124], [168, 156], [194, 124], [194, 156], [220, 124], [220, 156]], campers = ring(8, 190, 142, 50, 36, -67.5);
const tent = (x, y) => `<path d="M${x - 17} ${y + 12}L${x} ${y - 14}L${x + 17} ${y + 12}ZM${x} ${y - 14}V${y + 12}"/>`;
const sketchers = ring(8, 190, 152, 62, 37, -67.5);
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
  patio: [ring(8, 190, 140, 56, 42, -67.5), `<path class="fillwall" d="${ring(8, 190, 140, 34, 27, -67.5).map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')}Z"/>${ring(8, 190, 140, 34, 27, -67.5).map(([x, y]) => `<path d="M190 140L${x} ${y}"/>`).join('')}<circle class="solid" cx="190" cy="140" r="3"/>`],
  stage: [stand, `<path d="M148 106V88H232V106Z"/><rect x="128" y="88" width="13" height="20" rx="2"/><circle cx="134.500" cy="101" r="3.500"/><rect x="239" y="88" width="13" height="20" rx="2"/><circle cx="245.500" cy="101" r="3.500"/><circle class="solid" cx="190" cy="96" r="3"/><path d="M190 96V106M166 94V100M214 94V100"/>`],
  rows: [rows, `<path d="M146 94Q190 86 234 94" stroke-width="5"/><path d="M142 139Q190 149 238 139M136 171Q190 182 244 171"/>`],
  gallery: [[[144, 124], [178, 126], [232, 124], [156, 154], [226, 154], [140, 184], [172, 184], [240, 184]], `<rect x="130" y="84" width="28" height="20" rx="1"/><path d="M134 100L141 92L146 97L150 93L154 100"/><rect x="174" y="82" width="32" height="24" rx="1"/><circle cx="190" cy="94" r="6"/><rect x="222" y="84" width="28" height="20" rx="1"/><path d="M228 98Q236 86 244 98"/><rect x="180" y="146" width="22" height="22" rx="2"/><circle cx="191" cy="157" r="6"/>`],
  gogo: [sketchers, `<path d="M126 84H254V96H126Z"/><circle cx="150" cy="90" r="2.500"/><circle cx="176" cy="90" r="2.500"/><circle cx="204" cy="90" r="2.500"/><circle cx="230" cy="90" r="2.500"/><rect class="fillwall" x="174" y="136" width="32" height="32" rx="3"/><path class="solid" d="${ring(10, 190, 152, 1, 1).map(([, , a], i) => `${i ? 'L' : 'M'}${(190 + (i % 2 ? 4.5 : 11) * Math.cos(a)).toFixed(1)} ${(152 + (i % 2 ? 4.5 : 11) * Math.sin(a)).toFixed(1)}`).join('')}Z"/>${sketchers.map(([, , a]) => { const x = 190 + 43 * Math.cos(a), y = 152 + 24 * Math.sin(a), px = -Math.sin(a) * 6, py = Math.cos(a) * 6; return `<path d="M${(x - px).toFixed(1)} ${(y - py).toFixed(1)}L${(x + px).toFixed(1)} ${(y + py).toFixed(1)}" stroke-width="3"/>`; }).join('')}`],
  diamond: [[[124, 124], [134, 148], [152, 168], [176, 179], [204, 179], [228, 168], [246, 148], [256, 124]], `<path d="M190 152L150 112Q190 72 230 112Z"/><path d="M190 146L170 126L190 106L210 126Z"/><circle cx="190" cy="126" r="3.500"/><circle class="solid" cx="170" cy="126" r="2.500"/><circle class="solid" cx="190" cy="106" r="2.500"/><circle class="solid" cx="210" cy="126" r="2.500"/><circle class="solid" cx="190" cy="146" r="2.500"/>`],
  trail: [[[130, 170], [152, 178], [158, 152], [181, 162], [196, 138], [218, 146], [216, 112], [241, 116]], `<path class="dash" d="M112 184C146 184 146 164 174 158S206 134 214 126 232 96 266 92"/>${tree(134, 108)}${tree(164, 98, 10)}${tree(168, 124, 8)}${tree(248, 158)}${tree(222, 182, 10)}`],
  stalls: [[[142, 126], [174, 130], [206, 126], [238, 130], [142, 156], [174, 160], [206, 156], [238, 160]], `${stall(124, 82, true)}${stall(171, 82, true)}${stall(218, 82, true)}${stall(124, 180)}${stall(218, 180)}`],
  van: [van, `<rect class="fillwall" x="125" y="106" width="130" height="68" rx="16"/><path d="M238 114Q246 140 238 166M155 111V169M181 111V169M207 111V169"/><path d="M250 118V126M250 154V162" stroke-width="4"/><path class="dash" d="M112 90H268M112 190H268"/>`],
  camp: [campers, `<circle class="fillwall" cx="190" cy="142" r="15"/><path class="solid" d="M190 130C198 138 199 142 197 147Q194 152 190 152T183 147C181 142 186 140 190 130Z"/>${tent(128, 98)}${tent(252, 98)}${tree(122, 186, 10)}${tree(258, 184, 10)}`],
  town: [[[148, 122], [176, 122], [204, 122], [232, 122], [148, 158], [176, 158], [204, 158], [232, 158]], `<rect x="114" y="82" width="42" height="26" rx="2"/><rect x="164" y="82" width="26" height="26" rx="2"/><rect x="198" y="82" width="68" height="26" rx="2"/><path d="M120 90H150M120 99H150M171 82V108M206 90H258M206 99H258"/><rect x="114" y="172" width="56" height="26" rx="2"/><circle cx="196" cy="185" r="13"/><circle cx="196" cy="185" r="5"/><rect x="222" y="172" width="44" height="26" rx="2"/><path d="M120 180H164M120 189H164M228 180H260M228 189H260"/><path class="dash" d="M112 140H268"/>`],
  lanes: [[[146, 162], [172, 162], [208, 162], [234, 162], [146, 186], [172, 186], [208, 186], [234, 186]], `<path d="M144 82V144M172 82V144M208 82V144M236 82V144M144 144H172M208 144H236"/>${[158, 222].map((x) => `<circle class="solid" cx="${x}" cy="98" r="2"/><circle class="solid" cx="${x - 4}" cy="92" r="2"/><circle class="solid" cx="${x + 4}" cy="92" r="2"/><circle class="solid" cx="${x - 8}" cy="86" r="2"/><circle class="solid" cx="${x}" cy="86" r="2"/><circle class="solid" cx="${x + 8}" cy="86" r="2"/>`).join('')}<circle cx="158" cy="130" r="5"/>`],
};
const tidy = (s) => new Raw(s.replace(/(\.\d*?[1-9])0+(?=\D)|\.0+(?=\D)/g, '$1'));
const glow = (id) => h`<radialGradient id="${id}"><stop offset="0" class="g0"/><stop offset=".55" class="g1"/><stop offset="1" class="g2"/></radialGradient>`;
// Eight seats, or fewer when the host only has room for a few. Spread out, so four people still sit around the table.
const room = (p, all) => { const n = +(p.spots ?? p.details?.spots) || 8, k = Math.min(8, n); return { spots: [...Array(k)].map((_, i) => all[Math.floor(i * 8 / k)]), count: Math.min(k, p.chosen ? p.going : p.replies) || 0, k }; };
const seats = (list, count) => h`<g class="seats">${list.map(([x, y], i) => h`<circle cx="${x}" cy="${y}" r="8"${i < count && h` class="taken"`}/>`)}</g>`;

// More than one car on the plan, so draw them, each with its own seats. Two go one behind the other, and three or four park in a square.
const MOST_CARS = 4, MOST_SEATS = 8;
function convoy(cars) {
  const few = cars.length < 3, r = few ? 8 : 5.5, step = few ? 24 : 14, dots = [];
  const art = cars.slice(0, MOST_CARS).map((c, n) => {
    const shown = Math.min(MOST_SEATS, c.seats), cols = Math.ceil(shown / 2), cx = few || (n === 2 && cars.length === 3) ? 190 : n % 2 ? 231 : 149, cy = few ? 112 + n * 56 : 112 + Math.floor(n / 2) * 56, w = cols * step + (few ? 30 : 15), x = cx - w / 2, front = x + w, a = r * 2 + (few ? 6 : 5);
    // The driver sits up front, then the seats fill toward the back.
    [...Array(shown)].forEach((_, i) => dots.push([front - (few ? 30 : 18) - Math.floor(i / 2) * step, i === shown - 1 && shown % 2 ? cy : cy + (i % 2 ? 1 : -1) * (r + 2), r, i < c.taken]));
    return `<rect class="fillwall" x="${x}" y="${cy - a}" width="${w}" height="${a * 2}" rx="${few ? 12 : 9}"/><path d="M${front - (few ? 12 : 7)} ${cy - a + 6}Q${front - (few ? 6 : 3)} ${cy} ${front - (few ? 12 : 7)} ${cy + a - 6}"/>`;
  }).join('');
  return { art: art + '<path class="dash" d="M112 140H268"/>', dots, say: `${cars.length} cars on the road. ${cars.slice(0, MOST_CARS).map((c) => `${Math.min(c.taken, c.seats)} of ${c.seats} seats taken in ${c.title}`).join(', ')}` };
}
function outing(p, on) {
  const d = p.details, num = numbers(d), has = (k) => there(d, k), key = SCENE[d.scene] ? d.scene : 'stage', [all, art] = SCENE[key], { spots, count, k } = room(p, all);
  const cars = key === 'van' ? carsIn(p.plan) : [], row = cars.length > 1 && convoy(cars);
  const what = [!row && `in the middle, ${SCENES.find(([k]) => k === key)[1].toLowerCase()}`, d.tickets && 'a ticket', has('food') && 'a food cart', has('access') && bath(d.access) && 'a bathroom', has('access') && steps(d.access) && 'steps at the door', has('meet') && 'a spot to meet, with a path to the door', has('after') && 'a table for afterward'].filter(Boolean).join(', ');
  return h`<svg class="plan${on && ' on'}" viewBox="0 0 360 252" role="img" aria-label="${`Map of the outing, not to scale${what && `: ${what}`}. ${row ? row.say : `${count} of ${k} seats filled`}.`}">
  <defs>${glow('glow')}</defs><circle class="glow" cx="46" cy="46" r="150" fill="url(#glow)"/>
  <g class="rug"><rect x="106" y="74" width="168" height="132" rx="${OPEN.has(key) ? 14 : 0}"/></g>
  <g class="ln"><path d="M14 224H346"/><path class="dash" d="M14 240H346"/>
    <circle cx="46" cy="46" r="13"/><circle class="bulb" cx="46" cy="46" r="6"/><path d="M37 37L22 22"/><circle class="solid" cx="21" cy="21" r="4"/>
    ${OPEN.has(key) ? new Raw('<path class="dash" d="M176 206H120Q106 206 106 192V88Q106 74 120 74H260Q274 74 274 88V192Q274 206 260 206H204"/>') : new Raw('<path class="wall" d="M176 206H106V74H274V206H204"/>')}${tidy(row ? row.art : art)}
    ${d.tickets && h`<g transform="rotate(-6 190 40)"><path d="M156 25H224V33A6 6 0 0 0 224 45V53H156V45A6 6 0 0 0 156 33Z"/><path class="dash" d="M206 28V51"/><path d="M168 35H194M168 43H186"/></g>`}
    ${has('access') && steps(d.access) && OUT_STEPS}${has('access') && bath(d.access) && h`<rect x="292" y="20" width="50" height="44" rx="4"/><rect x="318" y="26" width="16" height="8" rx="2"/><ellipse cx="326" cy="43" rx="7" ry="9"/><circle cx="303" cy="48" r="5"/>`}
    ${has('food') && h`<rect x="302" y="86" width="36" height="42" rx="4"/><path d="M302 98H338"/><circle cx="314" cy="112" r="5"/><circle cx="328" cy="112" r="5"/><circle cx="309" cy="133" r="4"/><circle cx="331" cy="133" r="4"/>`}
    ${has('bring') && h`<path d="M28 110H62L66 136H24ZM37 110V104Q37 98 45 98T53 104V110"/>`}
    ${has('meet') && h`<path d="M50 190C38 176 36 172 36 167A14 14 0 0 1 64 167C64 172 62 176 50 190Z"/><circle cx="50" cy="167" r="5"/><path class="dash" d="M50 196C58 220 176 220 188 208"/>`}
    ${has('after') && h`<circle cx="318" cy="174" r="17"/><circle cx="311" cy="170" r="4"/><circle cx="325" cy="178" r="4"/><path class="dash" d="M193 208C210 220 306 220 316 196"/>`}
  </g>${row ? h`<g class="seats">${row.dots.map(([x, y, r, full]) => h`<circle cx="${x}" cy="${y}" r="${r}"${full && h` class="taken"`}/>`)}</g>` : seats(spots, count)}
  <g class="nums">${Object.entries(num).map(([k, i]) => { const [x, y] = spotOf(k, d); return h`<circle cx="${x}" cy="${y}" r="10"/><text x="${x}" y="${y + 4.5}">${i}</text>`; })}</g></svg>`;
}

export function plan(p, { on = false, bare = false } = {}) {
  if (p.details?.out && !bare) return outing(p, on);
  const d = p.details || {}, num = bare ? {} : numbers(d), has = (k) => bare || there(d, k);
  const key = SCENE[d.scene] ? d.scene : 'cards', [all, art] = SCENE[key], pets = has('animals') && (bare ? 'cat' : d.animals.toLowerCase());
  const dog = pets && /\b(dog|dogs|pup|puppy)\b/.test(pets), cat = pets && (!dog || /\b(cat|cats|kitten|kittens)\b/.test(pets));
  const { spots, count, k } = room(p, all);
  const yard = key === 'patio' && !bare;
  const what = [`in the middle, ${SCENES.find(([k]) => k === key)[1].toLowerCase()}`, has('food') && (yard ? 'a grill' : 'snacks along the wall'), dog && 'a dog lying by the door', cat && 'an animal asleep on the floor', has('access') && (bare || bath(d.access)) && 'a bathroom', has('access') && steps(d.access) && 'steps up to the door', yard ? 'a gate, slightly open' : 'a door, slightly open'].filter(Boolean).join(', ');
  return h`<svg class="plan${on && ' on'}" viewBox="0 0 360 252" role="img" aria-label="${`Floor plan of the party, not to scale: ${what}.${bare ? '' : ` ${count} of ${k} seats filled.`}`}">
  <defs>${glow('glow')}<clipPath id="room"><path d="M14 14H346V214H14Z"/></clipPath></defs>
  <g clip-path="url(#room)"><circle class="glow" cx="50" cy="50" r="190" fill="url(#glow)"/></g>
  <g class="rug"><rect x="118" y="84" width="144" height="112" rx="14"/></g>
  <g class="ln">
    ${yard ? new Raw('<path class="wall" d="M14 14H140M240 14H346"/><path class="dash" d="M14 20V214H60M346 20V214H100"/>') : new Raw('<path class="wall" d="M60 214H14V14H140M240 14H346V214H100"/>')}<path d="M140 11H240M140 17H240M190 11V17"/>
    <path d="M100 214V174"/><path class="dash" d="M100 174A40 40 0 0 0 60 214"/><path class="dash" d="M80 222V232Q80 243 92 243H346"/>
    ${yard ? new Raw(`${tree(134, 38, 9)}${tree(243, 38, 9)}<path class="dash" d="M150 30H230M158 40H222"/><g transform="rotate(-30 84 92)"><rect x="60" y="80" width="48" height="24" rx="5"/><path d="M76 80V104M84 86V98M92 86V98M100 86V98"/></g>`) : new Raw(`<rect x="140" y="26" width="100" height="34" rx="9"/><path d="M152 26V46Q152 50 156 50H224Q228 50 228 46V26M190 26V50"/><g transform="rotate(-38 88 88)"><rect x="70" y="72" width="36" height="34" rx="9"/><path d="M77 72V92Q77 96 81 96H95Q99 96 99 92V72"/></g>`)}
    <circle cx="44" cy="44" r="15"/><circle class="bulb" cx="44" cy="44" r="6"/>${tidy(art)}
    ${has('access') && steps(d.access) && STEPS}${has('access') && (bare || bath(d.access)) && h`<path d="M284 14V34M284 62V84H346"/><path class="dash" d="M284 34A28 28 0 0 1 312 62L284 62"/><rect x="322" y="20" width="18" height="9" rx="2"/><ellipse cx="331" cy="39" rx="8" ry="10"/><rect x="318" y="62" width="22" height="16" rx="4"/>`}
    ${has('food') && yard && h`<circle cx="322" cy="130" r="17"/><path d="M308 124H336M306 130H338M308 136H336M310 142L304 156M334 142L340 156"/>`}${has('food') && !yard && h`<rect x="306" y="98" width="32" height="64" rx="5"/><circle cx="322" cy="113" r="9"/><circle cx="322" cy="113" r="4"/><circle cx="322" cy="135" r="7"/><path d="M314 150H330M316 155H328"/>`}
    ${has('bring') && h`<rect x="24" y="138" width="34" height="26" rx="3"/><path d="M24 147H58M41 138V164"/>`}
  </g>
  ${seats(spots, count)}
  ${cat && h`<g class="beast"><path d="M312 196C326 196 332 188 326 178"/><ellipse cx="303" cy="194" rx="18" ry="12.5"/><circle cx="283" cy="191" r="10.5"/><path d="M273.5 188L272 174L282 181ZM292.5 188L294 174L284 181Z"/><path class="shut" d="M277 191q2.2 2.4 4.4 0M285 191q2.2 2.4 4.4 0"/></g>`}
  ${dog && h`<g class="beast"><path d="M52 199Q60 197 59 189"/><ellipse cx="42" cy="199" rx="15" ry="9.5"/><circle cx="29" cy="193" r="9.5"/><ellipse class="ear" cx="20.5" cy="195" rx="4" ry="7.5" transform="rotate(12 20.5 195)"/><ellipse class="ear" cx="37.5" cy="195" rx="4" ry="7.5" transform="rotate(-12 37.5 195)"/><path class="shut" d="M24.5 192q1.8 2 3.6 0M30 192q1.8 2 3.6 0"/><circle class="nose" cx="29" cy="198" r="1.7"/></g>`}
  <g class="nums">${Object.entries(num).map(([k, i]) => { const [x, y] = k === 'animals' && dog && !cat ? [66, 184] : spotOf(k, d); return h`<circle cx="${x}" cy="${y}" r="10"/><text x="${x}" y="${y + 4.5}">${i}</text>`; })}</g></svg>`;
}
// Just the middle of the room, for choosing a kind of night.
export const vignette = (scene, id) => { const [spots, art] = SCENE[scene] || SCENE.cards; return h`<svg class="plan on" viewBox="106 76 168 128" aria-hidden="true"><defs>${glow('g-' + id)}</defs><circle class="glow" cx="112" cy="80" r="120" fill="url(#${'g-' + id})"/><g class="ln">${tidy(art)}</g>${seats(spots, 5)}</svg>`; };
// A lamp, on its own, for pages without a party to draw.
export const lamp = () => h`<svg class="lamp" viewBox="0 0 120 120" aria-hidden="true"><defs>${glow('glow')}</defs><circle cx="60" cy="50" r="58" fill="url(#glow)"/><g class="ln"><path class="fillwall" d="M42 28H78L90 60H30Z"/><path d="M60 60V104M42 106H78M74 60V74"/><circle class="bulb" cx="74" cy="77" r="3"/></g></svg>`;
