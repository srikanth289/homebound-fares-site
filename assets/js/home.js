// Home page: the search box, plus the chosen route on the map.
import { setupSearch, searchParams, base } from './search-form.js';
import { city } from './shared.js';

const form = document.querySelector('.search');
const show = (s) => {
  const pair = s.from && s.to ? (city(s.from).side === 'au' ? `${s.from}-${s.to}` : `${s.to}-${s.from}`) : '';
  for (const path of document.querySelectorAll('.map .arc')) path.classList.toggle('on', path.dataset.pair === pair);
};
const search = setupSearch(form, show);
form.addEventListener('submit', (e) => { e.preventDefault(); location.href = `${base}flights/?${searchParams(search.read())}`; });
addEventListener('pageshow', () => { search.sync(); show(search.read()); });
