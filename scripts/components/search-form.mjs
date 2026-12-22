// The search box. Without a route it goes to the flights page; with one it opens the live search directly.
import { origins, destinations, today } from '../lib/data.mjs';
import { esc, addDays, bookingLink, peopleText } from '../../assets/js/shared.js';
import { second, secondNote } from './extras.mjs';

const options = (list, sel) => list.map((c) => `<option value="${c.code}"${c.code === sel ? ' selected' : ''}>${esc(c.city)}</option>`).join('');
const cities = (id, label, sel) => `<label class="f-${id}">${label}<select name="${id}"><option value="">Any city</option><optgroup label="Australia" data-side="au">${options(origins, sel)}</optgroup><optgroup label="South Asia" data-side="sa">${options(destinations, sel)}</optgroup></select></label>`;
const number = (name, label, low, high) => `<label>${label}<select name="${name}">${Array.from({ length: high - low + 1 }, (_, i) => `<option>${i + low}</option>`).join('')}</select></label>`;
const date = (name, label, value = '') => `<label class="f-${name}">${label}<input type="date" name="${name}" min="${addDays(today, 1)}" max="${addDays(today, 330)}" value="${value}"></label>`;

export function searchForm({ from, to, route, depart, ret } = {}) {
  return `<form class="search${route ? ' for-route' : ''}" action="/flights/" aria-label="Search flights">
  <fieldset class="switch"><legend class="vh">Trip type</legend><label><input type="radio" name="trip" value="return" checked><span>Return</span></label><label><input type="radio" name="trip" value="oneway"><span>One way</span></label></fieldset>
  <div class="fields">
    ${route ? `<input type="hidden" name="from" value="${route.from}"><input type="hidden" name="to" value="${route.to}">` : `${cities('from', 'From', from)}
    <button type="button" class="swap" aria-label="Swap from and to"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg></button>
    ${cities('to', 'To', to)}`}
    ${date('depart', 'Depart', depart)}
    ${date('return', 'Return', ret)}
    <div class="f-people"><span class="label" aria-hidden="true">Travellers</span><details class="people"><summary aria-label="Travellers and cabin"><span>${peopleText()}</span></summary><div class="sheet">${number('adults', 'Adults', 1, 9)}${number('children', 'Children (2 to 11)', 0, 8)}${number('infants', 'Infants (under 2)', 0, 9)}<label>Cabin<select name="cabin"><option value="economy">Economy</option><option value="business">Business</option></select></label></div></details></div>
    ${route ? `<a class="btn" rel="sponsored nofollow noopener" target="_blank" href="${esc(bookingLink({ ...route, depart, ret }))}">Search live prices</a>` : '<button class="btn">Search</button>'}
  </div>
  ${route ? `<div class="also">${second('quiet', { ...route, depart, ret })}<span>${secondNote}</span></div>` : ''}
  <p class="hint" role="alert" hidden></p>
</form>`;
}
