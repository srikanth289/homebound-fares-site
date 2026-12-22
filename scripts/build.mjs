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
let prices = {};
try { prices = read('data/prices.json'); } catch { /* no prices yet */ }

const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });

const now = new Date();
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
  fs.writeFileSync(file, html.replaceAll('href="/', `href="${basePath}/`));
}

// ---------- layout ----------
const DISCLOSURE = `${esc(cfg.siteName)} may earn a commission when you book through links on this site, at no extra cost to you.`;

function layout({ title, description, urlPath, body }) {
  const operator = [cfg.operatorName, cfg.abn ? `ABN ${cfg.abn}` : ''].filter(Boolean).join(' · ');
  return `<!DOCTYPE html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(cfg.domain + urlPath)}">
<link rel="stylesheet" href="/style.css">
${cfg.analyticsSnippet || ''}
${cfg.driveSnippet || ''}
</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="/">${esc(cfg.siteName)}</a>
    <nav><a href="/#routes">Routes</a><a href="/about/">About</a><a href="/disclosure/">How we earn</a></nav>
  </div>
</header>
<main class="wrap">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <p>${DISCLOSURE} Prices shown are indicative fares seen in recent searches and can change before you book. Always check the final price with the seller.</p>
    <p><a href="/about/">About</a> · <a href="/disclosure/">Affiliate disclosure</a> · <a href="/privacy/">Privacy</a> · <a href="/terms/">Terms</a></p>
    <p>&copy; ${now.getFullYear()} ${esc(cfg.siteName)}${operator ? ' · ' + esc(operator) : ''}</p>
  </div>
</footer>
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

function routePage(from, to, country, toAustralia) {
  const urlPath = routePath(from, to);
  const data = freshOffers(from.code, to.code);
  const label = `${from.city} to ${to.city}`;
  let priceBlock;

  if (data) {
    const best = data.offers[0];
    const byMonth = new Map();
    for (const x of data.offers) {
      const key = x.departure_at.slice(0, 7);
      if (!byMonth.has(key) || x.price < byMonth.get(key)) byMonth.set(key, x.price);
    }
    const months = [...byMonth.entries()].sort().slice(0, 6);
    const rows = data.offers.slice(0, 8).map((x) => `<tr>
      <td>${niceDate(x.departure_at)}</td>
      <td>${x.return_at ? niceDate(x.return_at) : 'One way'}</td>
      <td>${x.transfers === null ? '' : x.transfers === 0 ? 'Nonstop' : x.transfers === 1 ? '1 stop' : x.transfers + ' stops'}</td>
      <td>${esc(x.airline)}</td>
      <td class="num">${money(x.price)}</td>
      <td><a class="btn small" rel="sponsored nofollow noopener" target="_blank" href="${esc(bookingLink(from.code, to.code, x.departure_at, x.return_at))}">Check live price</a></td>
    </tr>`).join('\n');

    priceBlock = `<section class="card highlight">
  <p class="eyebrow">Lowest return fare seen recently</p>
  <p class="big-price">${money(best.price)}</p>
  <p>Departing ${niceDate(best.departure_at)}${best.return_at ? ', returning ' + niceDate(best.return_at) : ''}. Seen in searches up to ${niceDate(data.fetched_at)}.</p>
  <a class="btn" rel="sponsored nofollow noopener" target="_blank" href="${esc(bookingLink(from.code, to.code, best.departure_at, best.return_at))}">Check live price</a>
</section>
<section>
  <h2>Cheapest fare seen by month of departure</h2>
  <ul class="months">${months.map(([k, p]) => `<li><span>${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}</span><strong>${money(p)}</strong></li>`).join('')}</ul>
</section>
<section>
  <h2>Recent fares from ${esc(from.city)} to ${esc(to.city)}</h2>
  <div class="table-scroll"><table>
    <thead><tr><th>Depart</th><th>Return</th><th>Stops</th><th>Airline</th><th class="num">Fare</th><th></th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
  <p class="note">Indicative fares in ${esc(cfg.currency)} found by other travellers in recent searches. They are not live quotes; the seller's price at checkout is the one that applies.</p>
</section>`;
  } else {
    priceBlock = `<section class="card highlight">
  <p class="eyebrow">${esc(label)}</p>
  <p>We do not have recent fares for this route yet. Search live prices with our booking partner.</p>
  <a class="btn" rel="sponsored nofollow noopener" target="_blank" href="${esc(bookingLink(from.code, to.code))}">Search live fares</a>
</section>`;
  }

  const timing = toAustralia
    ? `<p>Flights into Australia are usually busiest in December and January, and before the university intakes in February and July. Booking a few months ahead for those dates usually gives more choice of routings.</p>`
    : `<p>${esc(country.peak)} Booking a few months ahead for those dates usually gives more choice of routings.</p>`;

  const australian = toAustralia ? to : from;
  const overseas = toAustralia ? from : to;
  const siblings = (toAustralia ? origins : destinations)
    .filter((x) => x.code !== (toAustralia ? to.code : to.code))
    .map((x) => (toAustralia ? `<li><a href="${routePath(from, x)}">${esc(from.city)} to ${esc(x.city)}</a></li>` : `<li><a href="${routePath(from, x)}">${esc(from.city)} to ${esc(x.city)}</a></li>`))
    .join('');

  const body = `<p class="crumbs"><a href="/">Home</a> / ${esc(label)}</p>
<h1>Cheap flights from ${esc(from.city)} to ${esc(to.city)}</h1>
<p class="lead">Compare recent fares between ${esc(australian.city)}, Australia and ${esc(overseas.city)}, ${esc(country.name)} (${esc(from.code)} to ${esc(to.code)}), and see which months have been cheapest.</p>
${priceBlock}
<section>
  <h2>When fares are highest</h2>
  ${timing}
</section>
${alertForm(label)}
<section>
  <h2>Related routes</h2>
  <p><a href="${routePath(to, from)}">${esc(to.city)} to ${esc(from.city)}</a></p>
  <ul class="links">${siblings}</ul>
</section>`;

  write(urlPath, layout({
    title: `Cheap flights ${label} | ${cfg.siteName}`,
    description: `Recent fares and the cheapest months to fly from ${from.city} to ${to.city}. Compare and check live prices.`,
    urlPath,
    body,
  }));
  return urlPath;
}

// ---------- build everything ----------
const urls = ['/'];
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
const fromPrice = (o, d) => { const f = freshOffers(o.code, d.code); return f ? ` <span class="from">from ${money(f.offers[0].price)}</span>` : ''; };
const home = `<section class="hero">
  <h1>${esc(cfg.tagline)}</h1>
  <p class="lead">Recent fares and the cheapest months to fly between five Australian cities and fifteen cities in India, Sri Lanka, Nepal, Bangladesh and Pakistan.</p>
</section>
<section id="routes">
  <h2>Flights from Australia</h2>
  <div class="grid">
  ${origins.map((o) => `<div class="card"><h3>From ${esc(o.city)}</h3><ul class="links">${destinations.map((d) => `<li><a href="${routePath(o, d)}">${esc(d.city)}</a>${fromPrice(o, d)}</li>`).join('')}</ul></div>`).join('\n')}
  </div>
  <h2>Flights to Australia</h2>
  <div class="grid">
  ${Object.entries(countries).map(([code, c]) => `<div class="card"><h3>From ${esc(c.name)}</h3><ul class="links">${destinations.filter((d) => d.country === code).flatMap((d) => origins.map((o) => `<li><a href="${routePath(d, o)}">${esc(d.city)} to ${esc(o.city)}</a>${fromPrice(d, o)}</li>`)).join('')}</ul></div>`).join('\n')}
  </div>
</section>
<section>
  <h2>How it works</h2>
  <ol>
    <li>Pick your route to see fares other travellers found in recent searches.</li>
    <li>Check which month has been cheapest.</li>
    <li>Follow the link to our booking partner to see the live price and book with the seller.</li>
  </ol>
  <p class="note">${DISCLOSURE}</p>
</section>`;
write('/', layout({ title: `${cfg.siteName} | ${cfg.tagline}`, description: 'Compare recent fares and cheapest months for flights between Australia and India, Sri Lanka, Nepal, Bangladesh and Pakistan.', urlPath: '/', body: home }));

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
  write(urlPath, layout({ title: `${title} | ${cfg.siteName}`, description: `${title} for ${cfg.siteName}.`, urlPath, body: `<article class="prose">${body}</article>` }));
  urls.push(urlPath);
}

// Assets
fs.writeFileSync(path.join(dist, 'style.css'), fs.readFileSync(path.join(root, 'scripts/style.css')));
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${cfg.domain}/sitemap.xml\n`);
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(cfg.domain + u)}</loc><lastmod>${isoDay(now)}</lastmod></url>`).join('\n')}\n</urlset>\n`);

console.log(`Built ${urls.length} pages into dist/ (${pagesWithPrices} route pages show fares).`);
if (cfg.marker === 'YOUR_MARKER') console.warn('WARNING: site.config.json still has the placeholder marker. Links will not earn commission until you set it.');
if (cfg.domain.includes('example.com')) console.warn('WARNING: set "domain" in site.config.json to your real address before launch.');
