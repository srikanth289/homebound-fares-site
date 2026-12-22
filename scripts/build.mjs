// Static site generator. Reads site.config.json and data/, writes the whole site to dist/.
// No dependencies.
//
//   node scripts/build.mjs
//
// scripts/lib         data loading, page shell, map
// scripts/components  search box, partner links
// scripts/pages       one file per kind of page
// assets/js           browser scripts; shared.js is also used by this build
// assets/css          one stylesheet per module, joined in file-name order

import fs from 'node:fs';
import path from 'node:path';
import { cfg, origins, destinations, countries, freshFares, today } from './lib/data.mjs';
import { dist, layout, write, copyAssets } from './lib/layout.mjs';
import { homePage } from './pages/home.mjs';
import { flightsPage, fareData } from './pages/flights.mjs';
import { routePage } from './pages/route.mjs';
import { infoPages } from './pages/info.mjs';
import { esc } from '../assets/js/shared.js';

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
copyAssets();

const pages = [['/', homePage()], ['/flights/', flightsPage()]];
let withFares = 0;
for (const o of origins) {
  for (const d of destinations) {
    pages.push(routePage(o, d, countries[d.country], false), routePage(d, o, countries[d.country], true));
    withFares += Boolean(freshFares(o.code, d.code)) + Boolean(freshFares(d.code, o.code));
  }
}
for (const [urlPath, [title, body]] of Object.entries(infoPages)) {
  const heading = body.match(/<h1>.*?<\/h1>/)[0];
  pages.push([urlPath, layout({ title: `${title} | ${cfg.siteName}`, description: `${title} for ${cfg.siteName}.`, urlPath, hero: `<div class="wrap hero page-hero">${heading}</div>`, body: `<article class="prose">${body.replace(heading, '')}</article>` })]);
}
for (const [urlPath, html] of pages) write(urlPath, html);

fs.writeFileSync(path.join(dist, 'fares.json'), fareData());
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${cfg.domain}/sitemap.xml\n`);
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([u]) => `  <url><loc>${esc(cfg.domain + u)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);

console.log(`Built ${pages.length} pages into dist/ (${withFares} route pages show fares).`);
if (cfg.marker === 'YOUR_MARKER') console.warn('WARNING: site.config.json still has the placeholder marker. Links will not earn commission until you set it.');
if (cfg.domain.includes('example.com')) console.warn('WARNING: set "domain" in site.config.json to your real address before launch.');
