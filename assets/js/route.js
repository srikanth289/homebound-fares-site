// Route pages: live search for the visitor's own dates, and filters on the fare list.
import { setupSearch } from './search-form.js';
import { bookingLink, secondLink, sorters } from './shared.js';

const form = document.querySelector('.search');
const link = form.querySelector('.fields a.btn');
const other = form.querySelector('.second');
const links = [[link, bookingLink], [other, secondLink]].filter(([a]) => a);
const hint = form.querySelector('.hint');
const update = (s) => {
  const missing = !s.depart ? 'depart' : s.trip === 'return' && !s.ret ? 'return' : '';
  hint.hidden = true;
  for (const [a, build] of links) {
    a.dataset.missing = missing;
    if (missing) a.removeAttribute('href'); else a.href = build(s);
    a.tabIndex = 0;
  }
};
const search = setupSearch(form, update);
const ask = (e) => {
  const missing = link.dataset.missing;
  if (!missing) return;
  e.preventDefault();
  hint.textContent = missing === 'depart' ? 'Choose a departure date first.' : 'Choose a return date, or switch to one way.';
  hint.hidden = false;
  form.elements[missing].focus();
};
for (const [a] of links) {
  a.addEventListener('click', ask);
  a.addEventListener('keydown', (e) => { if (e.key === 'Enter') ask(e); });
}
form.addEventListener('submit', (e) => { e.preventDefault(); link.click(); });
addEventListener('pageshow', () => { search.sync(); update(search.read()); });

const tools = document.querySelector('.fare-tools');
if (tools) {
  const SHOW = 8;
  const list = document.querySelector('.fare-list');
  const more = document.querySelector('.more');
  const months = [...document.querySelectorAll('.months button')];
  const el = tools.elements;
  const cards = [...list.children].map((node) => ({ node, price: Number(node.dataset.price), depart: node.dataset.depart, airline: node.dataset.airline, stops: node.dataset.stops === '' ? null : Number(node.dataset.stops) }));
  let all = false;
  const render = () => {
    const month = el.month.value;
    const found = cards
      .filter((c) => (!month || c.depart.slice(0, 7) === month) && (!el.airline.value || c.airline === el.airline.value) && (el.stops.value === '' || (c.stops !== null && c.stops <= Number(el.stops.value))))
      .sort(sorters[el.sort.value]);
    list.replaceChildren(...found.slice(0, all ? Infinity : SHOW).map((c) => c.node));
    more.hidden = all || found.length <= SHOW;
    tools.querySelector('.count').textContent = found.length ? `${found.length} recent ${found.length === 1 ? 'fare' : 'fares'}` : 'No recent fares match. Try fewer filters.';
    for (const b of months) b.setAttribute('aria-pressed', String(b.value === month));
  };
  tools.addEventListener('change', render);
  tools.addEventListener('submit', (e) => e.preventDefault());
  for (const b of months) b.addEventListener('click', () => { el.month.value = el.month.value === b.value ? '' : b.value; render(); });
  more.addEventListener('click', () => { all = true; render(); list.children[SHOW]?.querySelector('a').focus(); });
  render();
}
