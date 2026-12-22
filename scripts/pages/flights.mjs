import { cfg, origins, destinations, countries, best, allFares, pairsOut, now, today } from '../lib/data.mjs';
import { layout } from '../lib/layout.mjs';
import { searchForm } from '../components/search-form.mjs';
import { buy, second, secondNote } from '../components/extras.mjs';
import { esc, money, shortMonth, routePath, fareCard, airlineName } from '../../assets/js/shared.js';

const select = (name, label, options) => `<label>${label}<select name="${name}">${options.map(([v, t, sel]) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;

function filterPanel() {
  const months = [...new Set(allFares.map((f) => f.depart.slice(0, 7)))].sort();
  const airlines = [...new Set(allFares.map((f) => f.airline))].map((a) => [a, airlineName(a)]).sort((a, b) => a[1].localeCompare(b[1]));
  const prices = allFares.map((f) => f.price);
  const low = Math.floor(Math.min(...prices, 500) / 50) * 50;
  const high = Math.ceil(Math.max(...prices, 1000) / 50) * 50;
  return `<dialog class="filters" aria-label="Filters"><form method="dialog" autocomplete="off">
  <header><h2>Filters</h2><button type="button" class="link clear">Clear all</button><button type="button" class="close" aria-label="Close filters"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></header>
  <div class="flex-row" hidden>${select('flex', 'How close to your dates', [['0', 'Exact dates'], ['3', 'Within 3 days'], ['7', 'Within a week', true], ['14', 'Within 2 weeks'], ['any', 'Any dates']])}</div>
  <fieldset class="switch"><legend>Stops</legend>${[['', 'Any'], ['0', 'Nonstop'], ['1', '1 or fewer']].map(([v, t]) => `<label><input type="radio" name="stops" value="${v}"${v ? '' : ' checked'}><span>${t}</span></label>`).join('')}</fieldset>
  <label>Price<input type="range" name="max" min="${low}" max="${high}" step="50" value="${high}"><output>Any price</output></label>
  ${select('month', 'Departure month', [['', 'Any month'], ...months.map((m) => [m, shortMonth(m)])])}
  ${select('stay', 'Time away', [['', 'Any length'], ['0-14', 'Up to 2 weeks'], ['15-28', '2 to 4 weeks'], ['29-60', '1 to 2 months'], ['61-999', 'Over 2 months']])}
  ${select('dir', 'Direction', [['', 'Both directions'], ['out', 'From Australia'], ['back', 'To Australia']])}
  ${select('country', 'Country', [['', 'All countries'], ...Object.entries(countries).map(([c, x]) => [c, x.name])])}
  <fieldset class="checks"><legend>Airlines</legend><div>${airlines.map(([c, n]) => `<label><input type="checkbox" name="airline" value="${esc(c)}"><span>${esc(n)}</span></label>`).join('')}</div></fieldset>
  <button class="btn apply">Show fares</button>
</form></dialog>`;
}

// Price overview: one grid per direction, readable without scripts.
function grid(id, title, prefix, pair) {
  const rows = Object.entries(countries).map(([code, c]) => `<tbody><tr class="country"><th colspan="${origins.length + 1}" scope="rowgroup"><span>${esc(c.name)}</span></th></tr>${destinations.filter((d) => d.country === code).map((d) => {
    const cells = origins.map((o) => { const [a, b] = pair(o, d); return [a, b, best(a.code, b.code)]; });
    const seen = cells.filter((x) => x[2]).map((x) => x[2].price);
    const low = seen.length > 1 ? Math.min(...seen) : null; // nothing to compare with one fare
    return `<tr><th scope="row">${esc(d.city)}</th>${cells.map(([a, b, f]) => `<td><a href="/${routePath(a.code, b.code)}" aria-label="${esc(a.city)} to ${esc(b.city)}${f ? `, ${money(f.price)}, ${shortMonth(f.depart)}` : ', no recent fares, search'}"${f ? (f.price === low ? ' class="low"' : '') : ' class="none"'}>${f ? `<strong>${money(f.price)}</strong><span>${shortMonth(f.depart)}</span>` : 'Search'}</a></td>`).join('')}</tr>`;
  }).join('')}</tbody>`).join('\n');
  return `<section id="${id}" class="overview">
  <h2>${title}</h2>
  <div class="scroll" tabindex="0" role="region" aria-label="${title}"><table class="grid"><thead><tr><th scope="col"><span class="vh">City</span></th>${origins.map((o) => `<th scope="col">${prefix} ${esc(o.city)}</th>`).join('')}</tr></thead>
${rows}</table></div>
</section>`;
}

export const fareData = () => JSON.stringify({
  airlines: Object.fromEntries([...new Set(allFares.map((f) => f.airline))].map((a) => [a, airlineName(a)])),
  fares: allFares.map((f) => [f.from, f.to, f.price, f.airline, f.depart, f.ret, f.stops]),
});

export const flightsPage = () => layout({
  title: `Compare flights between Australia and South Asia | ${cfg.siteName}`,
  description: `Filter recent return fares on ${pairsOut.length * 2} routes between Australia and India, Sri Lanka, Nepal, Bangladesh and Pakistan, and search live prices for your dates.`,
  urlPath: '/flights/',
  script: 'flights.js',
  hero: `<div class="wrap hero flights-hero">
  <h1>Find your flight</h1>
  ${searchForm()}
</div>`,
  body: `<div class="explorer" data-fares="/fares.json?v=${now.getTime().toString(36)}">
  ${filterPanel()}
  <section class="results" aria-label="Results">
    <div class="live" hidden><div><h2></h2><p></p></div><div class="actions">${buy('btn main', '/flights/', 'Search live prices')}${second('quiet', { from: 'MEL', to: 'DEL', depart: today })}</div><span class="tip">${secondNote}</span><a class="guide" href="/flights/">Route guide and cheapest months</a></div>
    <div class="bar"><p class="count" aria-live="polite">${allFares.length} recent fares</p><button type="button" class="btn quiet open-filters">Filters<span class="filter-count"></span></button><label>Sort by<select id="sort"><option value="price">Lowest price</option><option value="date">Earliest departure</option><option value="stops">Fewest stops</option></select></label></div>
    <div class="chips"></div>
    <p class="note oneway-note" hidden>These recent fares are return trips. Search live prices for one-way fares.</p>
    <ul class="fare-list">${allFares.slice(0, 20).map((f) => fareCard(f, { showRoute: true })).join('')}</ul>
    <div class="empty" hidden><h3>No recent fares match</h3><p>We only show fares other travellers found lately, so many trips won't have one. A live search covers every date.</p><button type="button" class="btn quiet any-dates">Show any dates</button> <button type="button" class="btn quiet clear">Clear filters</button></div>
    <button type="button" class="btn quiet more"${allFares.length > 20 ? '' : ' hidden'}>Show more fares</button>
    <p class="note">Indicative fares in ${esc(cfg.currency)} from other travellers' recent searches, not live quotes.</p>
  </section>
</div>
${grid('from-australia', 'Every route from Australia', 'From', (o, d) => [o, d])}
${grid('to-australia', 'Every route to Australia', 'To', (o, d) => [d, o])}
<p class="note">Each price is the lowest return fare seen recently, with its month of departure. Where a row has more than one, the cheapest is highlighted. "Search" means we have no recent fare for that route; open it to check live prices.</p>`,
});
