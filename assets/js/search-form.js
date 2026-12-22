// The search box used on the home, flights and route pages.
import { configure, peopleText, addDays, city } from './shared.js';

configure(JSON.parse(document.getElementById('site-data').textContent));
export const base = document.documentElement.dataset.base;

const localToday = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

export function readSearch(form) {
  const f = Object.fromEntries(new FormData(form));
  if (f.trip === 'oneway') f.return = '';
  return { from: f.from || '', to: f.to || '', trip: f.trip || 'return', depart: f.depart || '', ret: f.return || '', adults: f.adults || '1', children: f.children || '0', infants: f.infants || '0', cabin: f.cabin || 'economy' };
}

export function setupSearch(form, onChange = () => {}) {
  const el = form.elements;
  const today = localToday();
  const first = addDays(today, 1);
  const last = addDays(today, 330); // booking links carry day and month only, so stay inside a year
  for (const input of [el.depart, el.return]) { input.min = first; input.max = last; }

  // Trips always run between Australia and South Asia, so each list hides the side already chosen.
  const limit = (select, other) => {
    const side = other.value && city(other.value).side;
    for (const group of select.querySelectorAll('optgroup')) { group.hidden = group.disabled = group.dataset.side === side; }
    if (side && select.value && city(select.value).side === side) select.value = '';
  };
  const sync = (changed) => {
    if (el.from.tagName === 'SELECT') {
      if (changed === el.to) { limit(el.from, el.to); limit(el.to, el.from); } else { limit(el.to, el.from); limit(el.from, el.to); }
    }
    const oneway = el.trip.value === 'oneway';
    el.return.disabled = oneway;
    form.classList.toggle('oneway', oneway);
    el.return.min = el.depart.value || first;
    if (el.return.value && el.depart.value && el.return.value < el.depart.value) el.return.value = '';
    // Airlines allow nine seats in a booking and one infant per adult.
    const adults = Number(el.adults.value);
    if (adults + Number(el.children.value) > 9) el.children.value = String(9 - adults);
    if (Number(el.infants.value) > adults) el.infants.value = String(adults);
    form.querySelector('.people summary span').textContent = peopleText(readSearch(form));
  };

  form.addEventListener('change', (e) => { sync(e.target); onChange(readSearch(form)); });
  form.querySelector('.swap')?.addEventListener('click', () => {
    const [a, b] = [el.from.value, el.to.value];
    for (const g of form.querySelectorAll('optgroup')) g.hidden = g.disabled = false;
    el.from.value = b;
    el.to.value = a;
    sync();
    onChange(readSearch(form));
  });
  const people = form.querySelector('.people');
  document.addEventListener('click', (e) => { if (!people.contains(e.target)) people.open = false; });
  people.addEventListener('keydown', (e) => { if (e.key === 'Escape') { people.open = false; people.querySelector('summary').focus(); } });
  sync();
  return { sync, read: () => readSearch(form) };
}

// Leaves defaults out of the address, so shared links stay short.
export function searchParams(s) {
  const p = new URLSearchParams();
  const put = (k, v, usual = '') => { if (v !== usual) p.set(k, v); };
  put('from', s.from); put('to', s.to); put('trip', s.trip, 'return'); put('depart', s.depart); put('return', s.ret);
  put('adults', s.adults, '1'); put('children', s.children, '0'); put('infants', s.infants, '0'); put('cabin', s.cabin, 'economy');
  return p;
}
