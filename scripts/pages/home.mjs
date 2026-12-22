import { cfg, origins, destinations, countries, best, allFares, pairsOut, pairsBack } from '../lib/data.mjs';
import { layout } from '../lib/layout.mjs';
import { map, arc, dot } from '../lib/map.mjs';
import { searchForm } from '../components/search-form.mjs';
import { extras } from '../components/extras.mjs';
import { esc, money, shortMonth, stopsText, routePath } from '../../assets/js/shared.js';

const LABELS = new Set(['MEL', 'SYD', 'BNE', 'PER', 'ADL', 'DEL', 'BOM', 'CMB', 'KTM', 'DAC']);

function deals(title, pairs) {
  const rows = pairs.map(([a, b]) => [a, b, best(a.code, b.code)]).filter((x) => x[2]).sort((a, b) => a[2].price - b[2].price).slice(0, 5);
  return rows.length ? `<div><h3>${title}</h3><ul class="deals">${rows.map(([a, b, f]) => `<li><a href="/${routePath(a.code, b.code)}"><span class="deal-route">${esc(a.city)} to ${esc(b.city)}</span><span class="deal-when">${[shortMonth(f.depart), stopsText(f.stops)].filter(Boolean).join(', ')}</span><strong>${money(f.price)}</strong></a></li>`).join('')}</ul></div>` : '';
}
const lowest = (test) => allFares.find(test); // allFares is sorted by price
const tile = (href, name, fare) => `<li><a href="${href}"><span>${esc(name)}</span><strong>${fare ? `from ${money(fare.price)}` : 'Search live'}</strong></a></li>`;

export function homePage() {
  const lists = deals('From Australia', pairsOut) + deals('To Australia', pairsBack);
  const inCountry = (code) => new Set(destinations.filter((d) => d.country === code).map((d) => d.code));
  const lines = pairsOut.map(([o, d]) => `<path class="arc${best(o.code, d.code) || best(d.code, o.code) ? ' has' : ''}" data-pair="${o.code}-${d.code}" d="${arc(o, d)}"/>`).join('');
  return layout({
    title: `${cfg.siteName} | ${cfg.tagline}`,
    description: 'Compare recent fares and cheapest months for flights between Australia and India, Sri Lanka, Nepal, Bangladesh and Pakistan.',
    urlPath: '/',
    script: 'home.js',
    hero: `<div class="wrap hero home-hero">
  <div>
    <h1>${esc(cfg.headline || cfg.tagline)}</h1>
    <p class="lead">Recent fares and live prices between five Australian cities and fifteen cities in India, Sri Lanka, Nepal, Bangladesh and Pakistan.</p>
  </div>
  ${map('Map of routes between Australia and South Asia', lines + [...origins, ...destinations].map((c) => dot(c, LABELS.has(c.code))).join(''))}
  ${searchForm({ from: 'MEL', to: 'DEL' })}
</div>`,
    body: `${lists ? `<section>
  <h2>Lowest return fares seen recently</h2>
  <div class="two">${lists}</div>
  <p class="note">Indicative fares in ${esc(cfg.currency)} from other travellers' recent searches, not live quotes.</p>
  <a class="btn quiet" href="/flights/">Compare all recent fares</a>
</section>` : ''}
<section>
  <h2>Browse by place</h2>
  <div class="two">
    <div><h3>Leaving from</h3><ul class="tiles">${origins.map((o) => tile(`/flights/?from=${o.code}`, o.city, lowest((f) => f.from === o.code))).join('')}</ul></div>
    <div><h3>Going to</h3><ul class="tiles">${Object.entries(countries).map(([code, c]) => { const set = inCountry(code); return tile(`/flights/?dir=out&amp;country=${code}`, c.name, lowest((f) => set.has(f.to))); }).join('')}</ul></div>
  </div>
</section>
<section>
  <h2>How it works</h2>
  <ol class="steps">
    <li><h3>Pick your route and dates</h3><p>Any dates in the next eleven months, for up to nine travellers.</p></li>
    <li><h3>Compare recent fares</h3><p>Filter by stops, airline, price and trip length to see what others found.</p></li>
    <li><h3>Book with the seller</h3><p>Open the live price with our booking partner and book there.</p></li>
  </ol>
</section>
${extras}`,
  });
}
