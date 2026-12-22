// Static site generator. Reads site.config.json, data/airports.json and data/prices.json,
// writes the whole site to dist/. No dependencies.
//
//   node scripts/build.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const cfg = read('site.config.json');
// SITE_URL (set by the GitHub Pages workflow) overrides the configured domain. If the address
// has a path, such as https://name.github.io/repo, internal links are prefixed with it.
cfg.domain = (process.env.SITE_URL || cfg.domain).replace(/\/+$/, '');
const basePath = new URL(cfg.domain).pathname.replace(/\/+$/, '');
const { origins, destinations, countries } = read('data/airports.json');
const airlines = read('data/airlines.json');
const partners = read('data/partners.json');
let prices = {};
try { prices = read('data/prices.json'); } catch { /* no prices yet */ }

const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });

const now = new Date();
const assetVersion = now.getTime().toString(36); // stops browsers mixing new pages with old styles
const MAX_AGE_DAYS = 7; // cached fares older than this are not shown
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const money = (n) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: cfg.currency, maximumFractionDigits: 0 }).format(n);
const isoDay = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const niceDate = (iso) => { const [y, m, d] = iso.slice(0, 10).split('-'); return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`; };
const ddmm = (iso) => iso.slice(8, 10) + iso.slice(5, 7);
const routePath = (from, to) => `/flights/${slug(from.city)}-to-${slug(to.city)}/`;

function bookingLink(o, d, departIso, returnIso) {
  const dep = departIso || isoDay(addDays(now, 60));
  const ret = returnIso || isoDay(addDays(now, 81));
  return cfg.affiliateLinkTemplate
    .replaceAll('{origin}', o)
    .replaceAll('{destination}', d)
    .replaceAll('{depart_ddmm}', ddmm(dep))
    .replaceAll('{return_ddmm}', ddmm(ret))
    .replaceAll('{depart_date}', dep.slice(0, 10))
    .replaceAll('{return_date}', ret.slice(0, 10))
    .replaceAll('{marker}', encodeURIComponent(cfg.marker));
}

function freshOffers(o, d) {
  const entry = prices[`${o}-${d}`];
  if (!entry || !entry.offers) return null;
  const ageDays = (now - new Date(entry.fetched_at)) / 86400000;
  if (!(ageDays <= MAX_AGE_DAYS)) return null;
  const today = isoDay(now);
  const offers = entry.offers.filter((x) => x.departure_at.slice(0, 10) > today).sort((a, b) => a.price - b.price);
  return offers.length ? { fetched_at: entry.fetched_at, offers } : null;
}

function write(urlPath, html) {
  const file = path.join(dist, urlPath, urlPath.endsWith('/') ? 'index.html' : '');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html.replace(/\b(href|action|src|data-base)="\//g, `$1="${basePath}/`));
}

// ---------- map ----------
// assets/map.svg covers longitude 60 to 160 and latitude 38 to -46, at 10 units per degree.
const xy = (c) => [Math.round((c.lon - 60) * 10), Math.round((38 - c.lat) * 10)];
const LABEL_LEFT = new Set(['SYD', 'BNE', 'ADL', 'DEL', 'BOM', 'CMB', 'COK', 'AMD', 'ATQ']);
const HOME_LABELS = new Set(['MEL', 'SYD', 'BNE', 'PER', 'ADL', 'DEL', 'BOM', 'CMB', 'KTM', 'DAC']);
const LAND = '<image href="/map.svg" width="1000" height="840"/>';

function arc(a, b) {
  const [x1, y1] = xy(a), [x2, y2] = xy(b);
  const cx = (x1 + x2) / 2 + (y2 - y1) * 0.2, cy = (y1 + y2) / 2 - (x2 - x1) * 0.2;
  return `M${x1} ${y1}Q${Math.round(cx)} ${Math.round(cy)} ${x2} ${y2}`;
}
function dot(c, label) {
  const [x, y] = xy(c);
  const left = LABEL_LEFT.has(c.code);
  return `<g data-city="${c.code}"><circle cx="${x}" cy="${y}" r="6"/>${label ? `<text x="${x + (left ? -14 : 14)}" y="${y + (c.code === 'MEL' ? 24 : 8)}"${left ? ' text-anchor="end"' : ''}>${esc(c.city)}</text>` : ''}</g>`;
}

// ---------- layout ----------
const DISCLOSURE = `${esc(cfg.siteName)} may earn a commission when you book through links on this site, at no extra cost to you.`;

// `hero` fills the full-width band under the header; `body` is the main column.
function layout({ title, description, urlPath, hero, body }) {
  const operator = [cfg.operatorName, cfg.abn ? `ABN ${cfg.abn}` : ''].filter(Boolean).join(' · ');
  const nav = [['/flights/', 'Flights'], ['/about/', 'About'], ['/disclosure/', 'How we earn']];
  return `<!DOCTYPE html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#063f46">
<link rel="canonical" href="${esc(cfg.domain + urlPath)}">
<link rel="stylesheet" href="/style.css?v=${assetVersion}">
${cfg.analyticsSnippet || ''}
${cfg.driveSnippet || ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="band">
<header class="site-header wrap">
  <a class="brand" href="/">${esc(cfg.siteName)}</a>
  <nav>${nav.map(([u, l]) => `<a href="${u}"${u === urlPath ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
</header>
${hero}
</div>
<main class="wrap" id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <div>
      <p class="brand">${esc(cfg.siteName)}</p>
      <nav><a href="/flights/">All flights</a><a href="/about/">About</a><a href="/disclosure/">Affiliate disclosure</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></nav>
    </div>
    <div>
      <p>${DISCLOSURE} Prices shown are indicative fares seen in recent searches and can change before you book. Always check the final price with the seller.</p>
      <p>&copy; ${now.getFullYear()} ${esc(cfg.siteName)}${operator ? ' · ' + esc(operator) : ''}</p>
    </div>
  </div>
</footer>
<script src="/site.js?v=${assetVersion}" defer></script>
</body>
</html>
`;
}

// ---------- route pages ----------
function alertForm(label) {
  if (!cfg.alertFormAction) return '';
  return `<section class="card">
  <h2>Get price-drop alerts</h2>
  <form class="alert-form" method="post" action="${esc(cfg.alertFormAction)}">
    <input type="hidden" name="route" value="${esc(label)}">
    <label>Email <input type="email" name="email" required autocomplete="email"></label>
    <label class="consent"><input type="checkbox" name="consent" value="yes" required> Email me fare alerts for this route. I can unsubscribe at any time.</label>
    <button type="submit">Send me alerts</button>
  </form>
</section>`;
}

const best = (o, d) => freshOffers(o.code, d.code)?.offers[0];
const shortDate = (iso) => { const [y, m, d] = iso.slice(0, 10).split('-'); return `${Number(d)} ${MONTHS[Number(m) - 1].slice(0, 3)} ${y}`; };
const shortMonth = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1].slice(0, 3)} ${iso.slice(0, 4)}`;
const stops = (n) => (n === null ? '' : n === 0 ? 'Nonstop' : n === 1 ? '1 stop' : `${n} stops`);
const buy = (cls, href, text) => `<a class="${cls}" rel="sponsored nofollow noopener" target="_blank" href="${esc(href)}">${text}</a>`;

const second = partners.flights
  ? `<p class="second">Or ${buy('', partners.flights.url, `search on ${esc(partners.flights.name)}`)} and enter your route and dates there.</p>`
  : '';
const extras = partners.extras?.length ? `<section>
  <h2>For the rest of your trip</h2>
  <ul class="extras">${partners.extras.map((x) => `<li><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>${buy('', x.url, `Visit ${esc(x.name)}`)}</li>`).join('')}</ul>
  <p class="note">These are affiliate links. We may earn a commission if you buy, at no extra cost to you.</p>
</section>` : '';

function routePage(from, to, country, toAustralia) {
  const urlPath = routePath(from, to);
  const data = freshOffers(from.code, to.code);
  const label = `${from.city} to ${to.city}`;
  let quote;
  let fares = '';

  if (data) {
    const top = data.offers[0];
    const byMonth = new Map();
    for (const x of data.offers) {
      const key = x.departure_at.slice(0, 7);
      if (!byMonth.has(key) || x.price < byMonth.get(key)) byMonth.set(key, x.price);
    }
    const months = [...byMonth.entries()].sort().slice(0, 8);
    const low = Math.min(...months.map((m) => m[1]));
    const high = Math.max(...months.map((m) => m[1]));
    quote = `<p class="quote-label">Lowest ${top.return_at ? 'return' : 'one-way'} fare seen recently</p>
    <p class="big-price">${money(top.price)}</p>
    <p>${shortDate(top.departure_at)}${top.return_at ? ` to ${shortDate(top.return_at)}` : ''}${top.airline ? `, ${esc(airlines[top.airline] || top.airline)}` : ''}</p>
    ${buy('btn', bookingLink(from.code, to.code, top.departure_at, top.return_at), 'Check live price')}
    ${second}
    <p class="fine">Seen in searches up to ${niceDate(data.fetched_at)}. Not a live quote.</p>`;
    fares = `${months.length > 1 ? `<section>
  <h2>Cheapest fare seen by month of departure</h2>
  <ul class="months">${months.map(([k, p]) => `<li${p === low ? ' class="low"' : ''}><span>${shortMonth(k)}</span><i style="width:${Math.round((p / high) * 100)}%"></i><strong>${money(p)}</strong></li>`).join('')}</ul>
</section>` : ''}
<section>
  <h2>Recent fares from ${esc(from.city)} to ${esc(to.city)}</h2>
  <table class="fares">
    <thead><tr><th>Dates</th><th>Airline</th><th>Stops</th><th class="num">Fare</th><th><span class="vh">Link</span></th></tr></thead>
    <tbody>${data.offers.slice(0, 8).map((x) => `<tr>
      <td class="dates">${shortDate(x.departure_at)}${x.return_at ? ` to ${shortDate(x.return_at)}` : ', one way'}</td>
      <td class="airline">${esc(airlines[x.airline] || x.airline)}</td>
      <td class="stops">${stops(x.transfers)}</td>
      <td class="num price">${money(x.price)}</td>
      <td class="go">${buy('btn quiet', bookingLink(from.code, to.code, x.departure_at, x.return_at), 'Check live price')}</td>
    </tr>`).join('\n')}</tbody>
  </table>
  <p class="note">Indicative fares in ${esc(cfg.currency)} found by other travellers in recent searches. They are not live quotes; the seller's price at checkout is the one that applies.</p>
</section>`;
  } else {
    quote = `<p>We do not have recent fares for this route yet. Search live prices with our booking partner.</p>
    ${buy('btn', bookingLink(from.code, to.code), 'Search live fares')}
    ${second}`;
  }

  const peak = toAustralia
    ? 'Flights into Australia are usually busiest in December and January, and before the university intakes in February and July.'
    : esc(country.peak);
  const siblings = (toAustralia ? origins : destinations).filter((x) => x.code !== to.code);
  const [australian, overseas] = toAustralia ? [to, from] : [from, to];

  const hero = `<div class="wrap hero route-hero">
  <div>
    <p class="crumbs"><a href="/">Home</a> / <a href="/flights/">Flights</a> / ${esc(label)}</p>
    <h1>Cheap flights from ${esc(from.city)} to ${esc(to.city)}</h1>
    <p class="lead">Recent fares between ${esc(australian.city)}, Australia and ${esc(overseas.city)}, ${esc(country.name)} (${esc(from.code)} to ${esc(to.code)}).</p>
    <div class="quote">${quote}</div>
  </div>
  <svg class="map" viewBox="0 0 1000 840" role="img" aria-label="Map of the route from ${esc(from.city)} to ${esc(to.city)}">${LAND}<path class="arc on" d="${arc(from, to)}"/>${dot(from, true)}${dot(to, true)}</svg>
</div>`;

  const body = `${fares}
<section>
  <h2>When fares are highest</h2>
  <p class="measure">${peak} Booking a few months ahead for those dates usually gives more choice of routings.</p>
</section>
${alertForm(label)}
${extras}
<section>
  <h2>More flights from ${esc(from.city)}</h2>
  <ul class="tiles">${siblings.map((x) => { const f = best(from, x); return `<li><a href="${routePath(from, x)}"><span>${esc(from.city)} to ${esc(x.city)}</span>${f ? `<strong>${money(f.price)}</strong>` : ''}</a></li>`; }).join('')}</ul>
  <p>Flying the other way? <a href="${routePath(to, from)}">${esc(to.city)} to ${esc(from.city)}</a></p>
</section>`;

  write(urlPath, layout({
    title: `Cheap flights ${label} | ${cfg.siteName}`,
    description: `Recent fares and the cheapest months to fly from ${from.city} to ${to.city}. Compare and check live prices.`,
    urlPath,
    hero,
    body,
  }));
  return urlPath;
}

// ---------- build everything ----------
const urls = ['/', '/flights/'];
let pagesWithPrices = 0;

for (const o of origins) {
  for (const d of destinations) {
    const country = countries[d.country];
    urls.push(routePage(o, d, country, false));
    urls.push(routePage(d, o, country, true));
    if (freshOffers(o.code, d.code)) pagesWithPrices++;
    if (freshOffers(d.code, o.code)) pagesWithPrices++;
  }
}

// Home
const out = origins.flatMap((o) => destinations.map((d) => [o, d]));
const back = out.map(([o, d]) => [d, o]);
const cheapest = (pairs) => pairs.map(([a, b]) => [a, b, best(a, b)]).filter((x) => x[2]).sort((a, b) => a[2].price - b[2].price).slice(0, 6);
const fareList = (title, pairs) => {
  const rows = cheapest(pairs);
  if (!rows.length) return '';
  return `<div><h3>${title}</h3><ul class="deals">${rows.map(([a, b, f]) => `<li><a href="${routePath(a, b)}"><span class="deal-route">${esc(a.city)} to ${esc(b.city)}</span><span class="deal-when">${[shortMonth(f.departure_at), stops(f.transfers)].filter(Boolean).join(', ')}</span><strong>${money(f.price)}</strong></a></li>`).join('')}</ul></div>`;
};
const lists = fareList('From Australia', out) + fareList('To Australia', back);
const searchData = JSON.stringify({
  au: origins.map((c) => [c.code, c.city, slug(c.city)]),
  sa: destinations.map((c) => [c.code, c.city, slug(c.city)]),
  fares: Object.fromEntries([...out, ...back].map(([a, b]) => [a, b, best(a, b)]).filter((x) => x[2]).map(([a, b, f]) => [`${a.code}-${b.code}`, `${money(f.price)} return, ${shortMonth(f.departure_at)}`])),
}).replace(/</g, '\\u003c');
const option = (c, sel) => `<option value="${c.code}"${sel ? ' selected' : ''}>${esc(c.city)}</option>`;

const homeHero = `<div class="wrap hero home-hero">
  <div>
    <h1>${esc(cfg.headline || cfg.tagline)}</h1>
    <p class="lead">Recent fares and the cheapest months to fly between five Australian cities and fifteen cities in India, Sri Lanka, Nepal, Bangladesh and Pakistan.</p>
    <form class="search" action="/flights/" data-base="/">
      <label for="from">From<select id="from"><optgroup label="Australia">${origins.map((c, i) => option(c, !i)).join('')}</optgroup><optgroup label="South Asia">${destinations.map((c) => option(c)).join('')}</optgroup></select></label>
      <button type="button" class="swap" aria-label="Swap from and to"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg></button>
      <label for="to">To<select id="to">${destinations.map((c, i) => option(c, !i)).join('')}</select></label>
      <button class="btn">See fares</button>
      <p class="seen" aria-live="polite"></p>
    </form>
    <script type="application/json" id="routes-data">${searchData}</script>
  </div>
  <svg class="map" viewBox="0 0 1000 840" role="img" aria-label="Map of routes between Australia and South Asia">${LAND}${out.map(([o, d]) => `<path class="arc${best(o, d) || best(d, o) ? ' has' : ''}" data-pair="${o.code}-${d.code}" d="${arc(o, d)}"/>`).join('')}${[...origins, ...destinations].map((c) => dot(c, HOME_LABELS.has(c.code))).join('')}</svg>
</div>`;
const home = `${lists ? `<section id="routes">
  <h2>Lowest return fares seen recently</h2>
  <div class="two">${lists}</div>
  <p class="note">Indicative fares in ${esc(cfg.currency)} from other travellers' recent searches, not live quotes.</p>
  <a class="btn quiet" href="/flights/">See all ${out.length * 2} routes</a>
</section>` : `<section id="routes"><h2>Browse every route</h2><a class="btn" href="/flights/">See all ${out.length * 2} routes</a></section>`}
<section>
  <h2>How it works</h2>
  <ol class="steps">
    <li><h3>Pick your route</h3><p>See fares other travellers found in recent searches.</p></li>
    <li><h3>Compare months</h3><p>Check which month of departure has been cheapest.</p></li>
    <li><h3>Book with the seller</h3><p>Follow the link to our booking partner for the live price.</p></li>
  </ol>
</section>
${extras}`;
write('/', layout({ title: `${cfg.siteName} | ${cfg.tagline}`, description: 'Compare recent fares and cheapest months for flights between Australia and India, Sri Lanka, Nepal, Bangladesh and Pakistan.', urlPath: '/', hero: homeHero, body: home }));

// All flights: one fare grid per direction
function grid(id, title, prefix, pair) {
  const rows = Object.entries(countries).map(([code, c]) => `<tbody><tr class="country"><th colspan="${origins.length + 1}" scope="rowgroup"><span>${esc(c.name)}</span></th></tr>${destinations.filter((d) => d.country === code).map((d) => {
    const cells = origins.map((o) => { const [a, b] = pair(o, d); return [a, b, best(a, b)]; });
    const seen = cells.filter((x) => x[2]).map((x) => x[2].price);
    const low = seen.length > 1 ? Math.min(...seen) : null; // nothing to compare with one fare
    return `<tr><th scope="row">${esc(d.city)}</th>${cells.map(([a, b, f]) => `<td><a href="${routePath(a, b)}" aria-label="${esc(a.city)} to ${esc(b.city)}${f ? `, ${money(f.price)}, ${shortMonth(f.departure_at)}` : ', no recent fares'}"${f ? (f.price === low ? ' class="low"' : '') : ' class="none"'}>${f ? `<strong>${money(f.price)}</strong><span>${shortMonth(f.departure_at)}</span>` : 'Search'}</a></td>`).join('')}</tr>`;
  }).join('')}</tbody>`).join('\n');
  return `<section id="${id}">
  <h2>${title}</h2>
  <div class="scroll" tabindex="0" role="region" aria-label="${title}"><table class="grid"><thead><tr><th scope="col"><span class="vh">City</span></th>${origins.map((o) => `<th scope="col">${prefix} ${esc(o.city)}</th>`).join('')}</tr></thead>
${rows}</table></div>
</section>`;
}
write('/flights/', layout({
  title: `All flights between Australia and South Asia | ${cfg.siteName}`,
  description: `Lowest recent return fares on ${out.length * 2} routes between Australia and India, Sri Lanka, Nepal, Bangladesh and Pakistan.`,
  urlPath: '/flights/',
  hero: `<div class="wrap hero page-hero">
  <p class="crumbs"><a href="/">Home</a> / Flights</p>
  <h1>Every route, side by side</h1>
  <p class="lead">The lowest return fare seen recently on each of our ${out.length * 2} routes, with the month of departure. Where we have more than one, the cheapest is highlighted.</p>
  <p class="jump"><a href="#from-australia">From Australia</a><a href="#to-australia">To Australia</a></p>
</div>`,
  body: `${grid('from-australia', 'From Australia', 'From', (o, d) => [o, d])}
${grid('to-australia', 'To Australia', 'To', (o, d) => [d, o])}
<p class="note">Indicative fares in ${esc(cfg.currency)} from other travellers' recent searches, not live quotes. "Search" means we have no recent fare for that route; open it to check live prices.</p>`,
}));

// Static pages
const contact = cfg.contactEmail ? `<a href="mailto:${esc(cfg.contactEmail)}">${esc(cfg.contactEmail)}</a>` : 'the contact details on our About page';
const pages = {
  '/about/': ['About', `<h1>About ${esc(cfg.siteName)}</h1>
<p>${esc(cfg.siteName)} is an independent fare comparison site for people travelling between Australia and South Asia. We show fares found in recent searches and link to booking partners where you can see the live price and book.</p>
<p>We are not a travel agent and do not sell tickets or take payments. Your booking and any changes, refunds or complaints are handled by the airline or agency you book with.</p>
${cfg.operatorName ? `<p>Operated by ${esc(cfg.operatorName)}${cfg.abn ? ', ABN ' + esc(cfg.abn) : ''}.</p>` : ''}
${cfg.contactEmail ? `<p>Contact: ${contact}</p>` : ''}`],
  '/disclosure/': ['Affiliate disclosure', `<h1>How we earn</h1>
<p>${esc(cfg.siteName)} is free to use. Some links on this site are affiliate links. If you follow one and make a booking, the booking partner may pay us a commission. This does not change the price you pay.</p>
<p>Commission does not decide which fares we show. Fares are listed by price from the data available to us, which does not cover every airline or agency.</p>`],
  '/privacy/': ['Privacy', `<h1>Privacy</h1>
<p>We collect as little personal information as we can.</p>
<ul>
<li><strong>Browsing.</strong> ${cfg.analyticsSnippet ? 'We use an analytics service to count visits and see which pages are used.' : cfg.driveSnippet ? 'We do not run a separate analytics service on this site.' : 'We do not run analytics or advertising trackers on this site.'}</li>
${cfg.driveSnippet ? '<li><strong>Affiliate script.</strong> Every page loads a script from our affiliate network, Travelpayouts. It can turn links to travel sites into affiliate links and add travel offers. Loading it sends Travelpayouts your IP address and browser details, and it may use cookies or similar technology. The <a href="https://support.travelpayouts.com/hc/en-us/articles/360004121052-Privacy-Policy" rel="noopener" target="_blank">Travelpayouts privacy policy</a> applies to what it collects.</li>' : ''}
<li><strong>Fare alerts.</strong> If you sign up for alerts we store your email address and the route you chose, and use them only to send those alerts. Every email has an unsubscribe link.</li>
<li><strong>Booking partners.</strong> When you follow a link to a booking partner, that partner's own privacy policy applies. Partners use a tracking code in the link to record that you came from us.</li>
</ul>
<p>We do not sell personal information. To access or delete information we hold about you, use ${contact}.</p>`],
  '/terms/': ['Terms', `<h1>Terms of use</h1>
<p>Fares on this site are indicative. They were found in recent searches by other travellers and may no longer be available. The price, fare rules, baggage allowance and conditions shown by the seller at checkout are the ones that apply.</p>
<p>${esc(cfg.siteName)} does not sell travel and is not a party to any booking you make. Check passport, visa, transit and health requirements for your trip with official sources before you book.</p>
<p>We work to keep the site accurate but provide it as general information only.</p>`],
};
for (const [urlPath, [title, body]] of Object.entries(pages)) {
  write(urlPath, layout({ title: `${title} | ${cfg.siteName}`, description: `${title} for ${cfg.siteName}.`, urlPath, hero: `<div class="wrap hero page-hero">${body.match(/<h1>.*?<\/h1>/)[0]}</div>`, body: `<article class="prose">${body.replace(/<h1>.*?<\/h1>/, '')}</article>` }));
  urls.push(urlPath);
}

// Assets
fs.cpSync(path.join(root, 'assets'), dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${cfg.domain}/sitemap.xml\n`);
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(cfg.domain + u)}</loc><lastmod>${isoDay(now)}</lastmod></url>`).join('\n')}\n</urlset>\n`);

console.log(`Built ${urls.length} pages into dist/ (${pagesWithPrices} route pages show fares).`);
if (cfg.marker === 'YOUR_MARKER') console.warn('WARNING: site.config.json still has the placeholder marker. Links will not earn commission until you set it.');
if (cfg.domain.includes('example.com')) console.warn('WARNING: set "domain" in site.config.json to your real address before launch.');
