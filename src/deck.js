// Video game nights. The host says what's set up, and guests say what they can bring.
// What the host adds is something the night could use. What a guest adds is something they're bringing.
// It's stored the same way as a trip's plan, so the writing is done by src/trips.js.
import { h } from './util.js';

export const GEAR = {
  console: { name: 'Consoles', one: 'A console', quick: ['A Switch', 'A PlayStation', 'An Xbox', 'A Steam Deck', 'Something older'], ask: ['Another console'] },
  game: { name: 'Games', one: 'A game', quick: ['Mario Kart', 'Smash Bros', 'Mario Party', 'Jackbox'], ask: ['Something four people can play'] },
  extra: { name: 'Controllers and the rest', one: 'A controller or anything else', quick: ['My own controller', 'A few controllers', 'A charging cable', 'An HDMI cable', 'A projector'], ask: ['More controllers', 'Another TV', 'An HDMI cable', 'A power strip'] },
};
// What the invite says when the host wants people to bring things. The form shows the host the same words.
export const WELCOME = 'Consoles, games and controllers are welcome, and so is turning up with nothing.', SAYS = "Guests can say what they're bringing";
// For the host's form.
export const SYSTEMS = ['Switch 2', 'Switch', 'PlayStation 5', 'PlayStation 4', 'Xbox Series X or S', 'Steam Deck', 'Gaming PC', 'Wii', 'GameCube', 'Nintendo 64'];
export const GAMES = ['Mario Kart', 'Smash Bros', 'Mario Party', 'Jackbox', 'Overcooked', 'Rocket League', 'Street Fighter', 'Just Dance', 'Wii Sports', 'Tetris', 'GoldenEye'];

const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'], inLine = (t) => t.split('\n').map((x) => x.trim().replace(/\.$/, '')).filter(Boolean).join(', ');
const count = (v, one, many) => +v ? `${WORDS[+v]} ${+v === 1 ? one : many}` : '';
// What's set up, in a sentence or two. The invite, the emails and the host's form all say it the same way.
export function onDeck(d = {}) {
  const kit = [count(d.tvs, 'TV', 'TVs'), count(d.consoles, 'console', 'consoles')].filter(Boolean);
  return [kit.length && ['', `${kit[0]}${kit[1] ? ` and ${kit[1].toLowerCase()}` : ''}.`], d.systems && ['To play on', `${inLine(d.systems)}.`], d.games && ['Games', `${inLine(d.games)}.`]].filter(Boolean);
}
export const deckText = (d) => { const on = onDeck(d); return on.length ? `ON DECK\n${on.map(([k, t]) => `${k && k + ': '}${t}\n`).join('')}` : ''; };
export const deckFacts = (d) => { const on = onDeck(d); return on.length > 0 && h`<section class="tix"><h2>What's on deck</h2>${on.map(([k, t]) => h`<p>${k && h`<b>${k}:</b> `}${t}</p>`)}</section>`; };

const post = (at, act, i, button, cls) => h`<form method="post" action="${at}"><input type="hidden" name="do" value="${act}"><input type="hidden" name="item" value="${i.id}"><button${cls && h` class="${cls}"`}>${button}<span class="sr">: ${i.title}</span></button></form>`;
const names = (people) => people.map((x) => `${x.me ? 'you' : x.name || 'a guest'}${x.maybe ? ' (maybe)' : ''}`).join(', ');
const boxes = (i = {}) => h`<label>What is it?<input name="title" required maxlength="100" value="${i.title}"></label><label>Anything to add? <small>optional</small><textarea name="note" rows="2" maxlength="500">${i.note}</textarea></label>`;
// `p` comes from planFor, or from another engine, which can look but not touch.
export function deckView(p, { at = '', said = '', on, brief } = {}) {
  const live = p.items.filter((i) => Object.hasOwn(GEAR, i.kind) && i.state !== 'off'), asks = live.filter((i) => i.ask), theirs = live.filter((i) => !i.ask), off = p.items.filter((i) => i.state === 'off' && i.own), lost = p.host ? p.items.filter((i) => i.state === 'off' && !i.own) : [];
  if (brief) return h`<section id="plan"><h2>Bringing something?</h2>${asks.length > 0 && h`<p><b>It could use:</b> ${asks.map((i) => i.title).join(', ')}.</p>`}<p>${WELCOME} You can say what you've got once you've replied.</p></section>`;
  const word = (i) => i.id === on && said && h`<p class="banner" role="status">${said}</p>`;
  const row = (i) => h`<li id="i${i.id}">${word(i)}<h4>${i.title}</h4><p class="hint">${i.own ? 'You' : i.by || 'A guest'}${i.maybe && ' (maybe)'}</p>${i.note && h`<p class="pre">${i.note}</p>`}${p.act && !i.own && i.edit && post(at, 'off', i, 'Take it off the list', 'link')}${p.act && i.own && h`<details><summary>Change it<span class="sr">: ${i.title}</span></summary><form method="post" action="${at}"><input type="hidden" name="do" value="edit"><input type="hidden" name="item" value="${i.id}"><input type="hidden" name="rev" value="${i.rev}">${boxes(i)}<button>Save</button></form>${post(at, 'off', i, 'Not bringing it after all', 'link')}</details>`}</li>`;
  const ask = (i) => { const who = names(i.people || []); return h`<li id="i${i.id}">${word(i)}<h4>${i.title}</h4><p class="hint">${who ? `Covered by ${who}` : 'Nobody yet'}</p>${i.note && h`<p class="pre">${i.note}</p>`}${p.act && h`<div class="row left">${p.host ? post(at, 'off', i, 'Take it off the list', 'link') : i.in ? post(at, 'out', i, "I can't after all", 'link') : post(at, 'in', i, who ? 'I can bring one too' : 'I can bring that', who ? '' : 'solid')}</div>`}</li>`; };
  const quick = (k) => { const mine = new Set(p.items.filter((i) => i.state !== 'off' && (i.own || k === 'game')).map((i) => i.title)); return (p.host ? GEAR[k].ask : GEAR[k].quick).filter((t) => !mine.has(t)); };
  return h`<section id="plan"><h2>Who's bringing what</h2>${said && !live.some((i) => i.id === on) && h`<p class="banner" role="status">${said}</p>`}
  ${p.act && h`<p class="hint">${p.host ? "Everyone who's replied can see this and add to it." : 'All optional. Your name shows next to what you bring, unless you\'re off the guest list, and then it says "a guest".'}</p>`}
  ${asks.length > 0 && h`<h3>It could use</h3><ul class="things">${asks.map(ask)}</ul>`}
  ${Object.entries(GEAR).map(([k, G]) => { const some = theirs.filter((i) => i.kind === k); return some.length > 0 && h`<h3>${G.name}</h3><ul class="things">${some.map(row)}</ul>`; })}
  ${!theirs.length && h`<p>${p.host ? 'Nobody has added anything yet.' : "Nothing yet."}</p>`}
  ${p.act && h`<details class="adder"><summary>${p.host ? 'Ask for something' : "I'm bringing something"}</summary>${Object.entries(GEAR).map(([k, G]) => quick(k).length > 0 && h`<form method="post" action="${at}" class="quick"><input type="hidden" name="do" value="add"><input type="hidden" name="kind" value="${k}"><p class="hint" id="q-${k}">${G.name}</p><div role="group" aria-labelledby="q-${k}">${quick(k).map((t) => h`<button name="title" value="${t}">${t}</button>`)}</div></form>`)}
  <form method="post" action="${at}"><input type="hidden" name="do" value="add"><h4>Something else</h4><label>What kind of thing?<select name="kind">${Object.entries(GEAR).map(([k, G]) => h`<option value="${k}">${G.one}</option>`)}</select></label>${boxes()}<button class="solid">${p.host ? 'Ask for it' : 'Add it'}</button></form></details>`}
  ${lost.length > 0 && h`<p class="hint">No longer coming: ${lost.map((i) => `${i.title}${i.by ? ` (${i.by})` : ''}`).join(', ')}.</p>`}
  ${p.act && off.length > 0 && h`<details><summary>Taken off (${off.length})</summary><ul class="things">${off.map((i) => h`<li id="i${i.id}"><h4>${i.title}</h4>${post(at, 'back', i, 'Put it back')}</li>`)}</ul></details>`}</section>`;
}
