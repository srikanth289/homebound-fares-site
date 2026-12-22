import { cfg, origins, destinations, freshFares, best, today } from '../lib/data.mjs';
import { layout } from '../lib/layout.mjs';
import { map, arc, dot } from '../lib/map.mjs';
import { searchForm } from '../components/search-form.mjs';
import { buy, second, extras } from '../components/extras.mjs';
import { esc, money, longDate, dateRange, shortMonth, airlineName, bookingLink, routePath, fareCard, addDays } from '../../assets/js/shared.js';

function alertForm(label) {
  if (!cfg.alertFormAction) return '';
  return `<section>
  <h2>Get price-drop alerts</h2>
  <form class="alert-form" method="post" action="${esc(cfg.alertFormAction)}">
    <input type="hidden" name="route" value="${esc(label)}">
    <label>Email <input type="email" name="email" required autocomplete="email"></label>
    <label class="consent"><input type="checkbox" name="consent" value="yes" required> Email me fare alerts for this route. I can unsubscribe at any time.</label>
    <button class="btn">Send me alerts</button>
  </form>
</section>`;
}

function monthChart(fares) {
  const low = new Map();
  for (const f of fares) { const m = f.depart.slice(0, 7); if (!low.has(m)) low.set(m, f.price); } // fares are sorted by price
  if (low.size < 2) return '';
  const max = Math.max(...low.values()), min = Math.min(...low.values());
  return `<section>
  <h2>Cheapest fare seen by month of departure</h2>
  <ul class="months">${[...low].sort().map(([m, p]) => `<li><button type="button" value="${m}" aria-pressed="false"${p === min ? ' class="low"' : ''}><span>${shortMonth(m)}</span><i><b style="width:${Math.round((p / max) * 100)}%"></b></i><strong>${money(p)}</strong></button></li>`).join('')}</ul>
  <p class="note">Choose a month to show only its fares below.</p>
</section>`;
}

function fareSection(from, to, fares) {
  const uniq = (key) => [...new Set(fares.map(key))];
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  return `<section>
  <h2>Recent fares from ${esc(from.city)} to ${esc(to.city)}</h2>
  <form class="fare-tools" autocomplete="off" aria-label="Filter fares">
    <p class="count" aria-live="polite">${fares.length} recent ${fares.length === 1 ? 'fare' : 'fares'}</p>
    <label>Month<select name="month">${opt('', 'Any month')}${uniq((f) => f.depart.slice(0, 7)).sort().map((m) => opt(m, shortMonth(m))).join('')}</select></label>
    <label>Stops<select name="stops">${opt('', 'Any')}${opt('0', 'Nonstop')}${opt('1', '1 or fewer')}</select></label>
    <label>Airline<select name="airline">${opt('', 'Any airline')}${uniq((f) => f.airline).map((a) => [a, airlineName(a)]).sort((a, b) => a[1].localeCompare(b[1])).map(([a, n]) => opt(a, n)).join('')}</select></label>
    <label>Sort by<select name="sort">${opt('price', 'Lowest price')}${opt('date', 'Earliest departure')}${opt('stops', 'Fewest stops')}</select></label>
  </form>
  <ul class="fare-list">${fares.map((f) => fareCard(f)).join('')}</ul>
  <button type="button" class="btn quiet more" hidden>Show all fares</button>
  <p class="note">Indicative fares in ${esc(cfg.currency)} found by other travellers in recent searches. They are not live quotes; the seller's price at checkout is the one that applies.</p>
</section>`;
}

export function routePage(from, to, country, toAustralia) {
  const urlPath = `/${routePath(from.code, to.code)}`;
  const data = freshFares(from.code, to.code);
  const top = data?.fares[0];
  const label = `${from.city} to ${to.city}`;
  const route = { from: from.code, to: to.code };
  const depart = top?.depart ?? addDays(today, 60);
  const ret = top ? top.ret : addDays(today, 81);
  const link = top && bookingLink({ ...route, depart, ret });
  const [australian, overseas] = toAustralia ? [to, from] : [from, to];
  const peak = toAustralia
    ? 'Flights into Australia are usually busiest in December and January, and before the university intakes in February and July.'
    : esc(country.peak);
  const siblings = (toAustralia ? origins : destinations).filter((x) => x.code !== to.code);

  return [urlPath, layout({
    title: `Cheap flights ${label} | ${cfg.siteName}`,
    description: `Recent fares and the cheapest months to fly from ${from.city} to ${to.city}. Compare and check live prices for your dates.`,
    urlPath,
    script: 'route.js',
    hero: `<div class="wrap hero route-hero">
  <div>
    <p class="crumbs"><a href="/">Home</a> / <a href="/flights/">Flights</a> / ${esc(label)}</p>
    <h1>Cheap flights from ${esc(from.city)} to ${esc(to.city)}</h1>
    <p class="lead">Recent fares between ${esc(australian.city)}, Australia and ${esc(overseas.city)}, ${esc(country.name)} (${esc(from.code)} to ${esc(to.code)}).</p>
    ${top ? `<div class="quote">
      <p class="quote-label">Lowest ${top.ret ? 'return' : 'one-way'} fare seen recently</p>
      <p class="big-price">${money(top.price)}</p>
      <p>${dateRange(top.depart, top.ret)}${top.airline ? `, ${esc(airlineName(top.airline))}` : ''}</p>
      <p class="actions">${buy('btn', link, 'Check live price')}${second('ghost', { ...route, depart, ret })}</p>
      <p class="fine">Seen in searches up to ${longDate(data.fetchedAt)}. Not a live quote.</p>
    </div>` : '<div class="quote"><p>We do not have recent fares for this route yet. Search live prices for your dates below.</p></div>'}
  </div>
  ${map(`Map of the route from ${from.city} to ${to.city}`, `<path class="arc on" d="${arc(from, to)}"/>${dot(from, true)}${dot(to, true)}`)}
  <div class="own-dates"><h2>Search your own dates</h2>${searchForm({ route, depart, ret })}</div>
</div>`,
    body: `${data ? monthChart(data.fares) + fareSection(from, to, data.fares) : ''}
<section>
  <h2>When fares are highest</h2>
  <p class="measure">${peak} Booking a few months ahead for those dates usually gives more choice of routings.</p>
</section>
${alertForm(label)}
${extras}
<section>
  <h2>More flights from ${esc(from.city)}</h2>
  <ul class="tiles wide">${siblings.map((x) => { const f = best(from.code, x.code); return `<li><a href="/${routePath(from.code, x.code)}"><span>${esc(from.city)} to ${esc(x.city)}</span>${f ? `<strong>${money(f.price)}</strong>` : ''}</a></li>`; }).join('')}</ul>
  <p>Flying the other way? <a href="/${routePath(to.code, from.code)}">${esc(to.city)} to ${esc(from.city)}</a></p>
</section>`,
    after: top ? `<div class="dock"><p>Lowest seen <strong>${money(top.price)}</strong></p>${buy('btn', link, 'Check live price')}</div>` : '',
  })];
}
