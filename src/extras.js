// Things worth knowing that this site doesn't do itself: trip insurance, and tools for the jobs it leaves to others.
// General and checked against the insurance regulators' guidance (content.naic.org) and card issuers' own pages in January 2027. Keep it that way.
import { h } from './util.js';
const list = (a) => h`<ul class="rules plainlist">${a.map((t) => h`<li>${t}</li>`)}</ul>`;
// A usual price for a policy, as a share of what the trip costs.
export const INSURE = [0.04, 0.1];
export const insuranceView = (about) => h`<details class="advice"><summary>Is trip insurance worth it?</summary>
  <p>It matters most when a lot is paid ahead and can't be refunded, or when you're going somewhere your health plan doesn't cover. If nearly everything can be canceled for free, you may not need it. Each person needs to be covered.</p>
  <h4>What it usually costs</h4><p>About 4% to 10% of the price of the trip. Age, length and where you're going change it.${about && ` Here, that's about ${about} each.`}</p>
  <h4>What it usually covers</h4>${list(['Money you can\'t get back if you cancel or cut the trip short for a reason the policy names, like illness, injury or a death in the family.', 'Long delays, and lost or late bags.', 'Medical care away from home, and getting you to a hospital or home again. Check, because some plans leave these out.'])}
  <h4>What it usually doesn't</h4>${list(['Changing your mind. "Cancel for any reason" cover exists. It adds about half again to the price, pays back 50% to 75%, and usually has to be bought soon after the first booking.', 'Anything already known when you bought it, like a storm that already has a name.', 'Health conditions you already have, unless the policy says so. Buying soon after the first booking often helps.'])}
  <h4>If a credit card includes it</h4><p>Usually only when the trip was paid for with that card, and every card is different.</p>
  ${list(['Often covered: canceling or cutting a trip short for listed reasons, delays, late bags, and damage to or theft of a rental car.', 'Often not covered: large medical bills, and injuries or damage you cause to other people with a rental car.', "Often only the cardholder and close family count. Don't assume one person's card covers the rest of the group.", "Look for the card's guide to benefits, or call the number on the back and ask."])}
  <p class="hint">General information, not insurance advice. The policy itself is what counts.</p></details>`;
const TOOLS = {
  bills: ["Keeping track of who paid what, and settling up", [['Spliit', 'https://spliit.app', 'Free and open source, with no account'], ['Splitwise', 'https://www.splitwise.com', 'Free to start. Everyone makes an account']]],
  menu: ['Planning meals and groceries together', [['Samsung Food', 'https://samsungfood.com', 'Meal plans and a shared shopping list, free to start'], ['AnyList', 'https://www.anylist.com', 'Shared grocery lists. The meal calendar costs extra']]],
};
const tool = ([title, links]) => h`<h3 class="tool">${title}</h3><ul class="plan-days tools">${links.map(([t, u, d]) => h`<li><a class="tap" href="${u}" rel="noreferrer">${t}</a> <span>${d}.</span></li>`)}</ul>`;
export const billsView = () => tool(TOOLS.bills);
export const toolsView = (meals) => h`<details class="advice"><summary>Tools for the rest of it</summary><p class="hint">Other people's, and good at it. Nothing from here is sent to them, and nobody here earns anything from them.</p>${tool(TOOLS.bills)}${meals && tool(TOOLS.menu)}</details>`;
