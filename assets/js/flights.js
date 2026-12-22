// Flights page: search box + filters + fare list. The page address always describes what is shown.
import { setupSearch, searchParams, base } from './search-form.js';
import { configure, matches, sorters, fareCard, bookingLink, secondLink, city, dateRange, peopleText, routePath, money, airlineName, shortMonth, addDays } from './shared.js';

const PAGE = 20;
const $ = (s) => document.querySelector(s);
const form = $('.search');
const panel = $('.filters');
const filters = panel.querySelector('form');
const list = $('.fare-list');
const more = $('.more');
const el = filters.elements;
const topPrice = el.max.max;
let fares = [];
let limit = PAGE;

// ---------- address <-> controls ----------
const query = new URLSearchParams(location.search);
const set = (control, value) => { if (value !== null && control) control.value = value; if (control?.tagName === 'SELECT' && control.selectedIndex < 0) control.selectedIndex = 0; };
for (const k of ['from', 'to', 'trip', 'depart', 'return', 'adults', 'children', 'infants', 'cabin']) set(form.elements[k], query.get(k));
if (!form.elements.trip.value) form.elements.trip.value = 'return';
for (const k of ['dir', 'country', 'month', 'stay', 'stops', 'flex', 'max']) set(el[k], query.get(k));
$('#sort').value = sorters[query.get('sort')] ? query.get('sort') : 'price';
for (const box of filters.querySelectorAll('[name=airline]')) box.checked = query.getAll('airline').includes(box.value);

const readFilters = () => ({
  dir: el.dir.value, country: el.country.value, month: el.month.value, stay: el.stay.value, stops: el.stops.value, flex: el.flex.value,
  max: el.max.value === topPrice ? '' : el.max.value,
  airlines: [...filters.querySelectorAll('[name=airline]:checked')].map((x) => x.value),
});

const search = setupSearch(form, () => { limit = PAGE; render(); });

// ---------- drawing ----------
function chips(f, s) {
  const text = (name) => el[name].selectedOptions[0].textContent;
  const items = [];
  const add = (label, clear) => items.push([label, clear]);
  if (f.dir) add(text('dir'), () => { el.dir.value = ''; });
  if (f.country) add(text('country'), () => { el.country.value = ''; });
  if (f.month) add(shortMonth(f.month), () => { el.month.value = ''; });
  if (f.stay) add(text('stay'), () => { el.stay.value = ''; });
  if (f.stops !== '') add(f.stops === '0' ? 'Nonstop' : `Up to ${f.stops} stop${f.stops === '1' ? '' : 's'}`, () => { el.stops.value = ''; });
  if (f.max) add(`Up to ${money(f.max)}`, () => { el.max.value = topPrice; });
  for (const a of f.airlines) add(airlineName(a), () => { filters.querySelector(`[value="${CSS.escape(a)}"][name=airline]`).checked = false; });
  const box = $('.chips');
  box.replaceChildren(...items.map(([label, clear]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-label', `Remove filter: ${label}`);
    b.addEventListener('click', () => { clear(); limit = PAGE; render(); });
    return b;
  }));
  $('.filter-count').textContent = items.length ? ` (${items.length})` : '';
  filters.querySelector('.flex-row').hidden = !s.depart;
}

function livePanel(s) {
  const box = $('.live');
  box.hidden = !(s.from && s.to);
  if (box.hidden) return;
  const route = `${city(s.from).name} to ${city(s.to).name}`;
  const ready = s.depart && (s.ret || s.trip === 'oneway');
  box.querySelector('h2').textContent = route;
  box.querySelector('p').textContent = ready ? `${dateRange(s.depart, s.ret)}. ${peopleText(s)}.` : `Add ${s.depart ? 'a return date' : 'your dates'} to search live prices for this route.`;
  const other = box.querySelector('.second');
  box.querySelector('.actions').hidden = box.querySelector('.tip').hidden = !ready;
  if (ready) {
    box.querySelector('.main').href = bookingLink(s);
    if (other) other.href = secondLink(s);
  }
  box.querySelector('.guide').href = base + routePath(s.from, s.to);
}

function render() {
  const s = search.read();
  const f = readFilters();
  el.max.nextElementSibling.textContent = f.max ? `Up to ${money(f.max)}` : 'Any price';
  chips(f, s);
  livePanel(s);

  const found = fares.filter((x) => matches(x, { ...s, ...f })).sort(sorters[$('#sort').value]);
  list.innerHTML = found.slice(0, limit).map((x) => fareCard(x, { showRoute: true, base, people: s })).join('');
  more.hidden = found.length <= limit;
  const count = `${found.length} recent ${found.length === 1 ? 'fare' : 'fares'}`;
  $('.count').textContent = count;
  $('.apply').textContent = `Show ${count}`;
  const dated = s.depart && f.flex !== 'any';
  $('.empty').hidden = found.length > 0;
  $('.empty .any-dates').hidden = !dated;
  $('.oneway-note').hidden = !(s.trip === 'oneway' && found.length);

  const p = searchParams(s);
  for (const k of ['dir', 'country', 'month', 'stay', 'stops', 'max']) if (f[k]) p.set(k, f[k]);
  if (s.depart && f.flex !== '7') p.set('flex', f.flex);
  for (const a of f.airlines) p.append('airline', a);
  if ($('#sort').value !== 'price') p.set('sort', $('#sort').value);
  history.replaceState(null, '', `${location.pathname}${p.size ? `?${p}` : ''}${location.hash}`);
}

// ---------- events ----------
const changed = () => { limit = PAGE; render(); };
form.addEventListener('submit', (e) => { e.preventDefault(); changed(); $('.results').scrollIntoView(); });
filters.addEventListener('input', changed);
filters.addEventListener('submit', (e) => { e.preventDefault(); panel.close(); });
$('#sort').addEventListener('change', changed);
more.addEventListener('click', () => {
  const next = limit;
  limit += PAGE;
  render();
  list.children[next]?.querySelector('a').focus();
});
const clear = () => { filters.reset(); changed(); };
for (const b of document.querySelectorAll('.clear')) b.addEventListener('click', clear);
$('.any-dates').addEventListener('click', () => { el.flex.value = 'any'; changed(); });

// The panel is a sidebar on wide screens and a sheet on phones.
$('.open-filters').addEventListener('click', () => panel.showModal());
panel.querySelector('.close').addEventListener('click', () => panel.close());
panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); });
matchMedia('(min-width: 961px)').addEventListener('change', (e) => { if (e.matches && panel.open) panel.close(); });

const data = await fetch(document.querySelector('[data-fares]').dataset.fares).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
configure({ airlines: data.airlines });
const tomorrow = addDays(new Date().toISOString().slice(0, 10), 1);
fares = data.fares.map(([from, to, price, airline, depart, ret, stops]) => ({ from, to, price, airline, depart, ret, stops })).filter((x) => x.depart >= tomorrow);
render();
