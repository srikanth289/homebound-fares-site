// Pulls cached fares from the Travelpayouts (Aviasales) Data API into data/prices.json
// and prints a coverage report.
//
//   TRAVELPAYOUTS_TOKEN=xxxx node scripts/fetch-prices.mjs --sample   (20 pairs, the week-1 coverage test)
//   TRAVELPAYOUTS_TOKEN=xxxx node scripts/fetch-prices.mjs            (all 150 directional pairs)
//
// The API returns prices other users found in recent searches. They are indicative, not live quotes.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'site.config.json'), 'utf8'));
const { origins, destinations } = JSON.parse(fs.readFileSync(path.join(root, 'data/airports.json'), 'utf8'));
const pricesPath = path.join(root, 'data/prices.json');

const token = process.env.TRAVELPAYOUTS_TOKEN;
if (!token) {
  console.error('Set TRAVELPAYOUTS_TOKEN to your Travelpayouts API token first.');
  process.exit(1);
}

const sample = process.argv.includes('--sample');
const SAMPLE_ORIGINS = ['MEL', 'SYD'];
const SAMPLE_DESTS = ['DEL', 'BOM', 'BLR', 'HYD', 'MAA', 'COK', 'CMB', 'KTM', 'DAC', 'LHE'];

let pairs = [];
for (const o of origins) {
  for (const d of destinations) {
    if (sample) {
      if (SAMPLE_ORIGINS.includes(o.code) && SAMPLE_DESTS.includes(d.code)) pairs.push([o.code, d.code]);
    } else {
      pairs.push([o.code, d.code]);
      pairs.push([d.code, o.code]);
    }
  }
}

let existing = {};
try { existing = JSON.parse(fs.readFileSync(pricesPath, 'utf8')); } catch { /* first run */ }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withData = [];
const empty = [];
const failed = [];

for (const [o, d] of pairs) {
  const url = new URL('https://api.travelpayouts.com/aviasales/v3/prices_for_dates');
  url.search = new URLSearchParams({
    origin: o,
    destination: d,
    currency: cfg.currency.toLowerCase(),
    sorting: 'price',
    one_way: 'false',
    direct: 'false',
    limit: '30',
  }).toString();

  try {
    const res = await fetch(url, { headers: { 'X-Access-Token': token } });
    if (!res.ok) {
      failed.push(`${o}-${d} (HTTP ${res.status})`);
      if (res.status === 401 || res.status === 403) {
        console.error(`The API rejected the token (HTTP ${res.status}). Check it in your Travelpayouts dashboard.`);
        process.exit(1);
      }
    } else {
      const json = await res.json();
      const offers = (json.data || [])
        .filter((x) => x.price && x.departure_at)
        .map((x) => ({
          price: x.price,
          airline: x.airline || '',
          departure_at: x.departure_at,
          return_at: x.return_at || '',
          transfers: x.transfers ?? null,
        }));
      if (offers.length) {
        existing[`${o}-${d}`] = { fetched_at: new Date().toISOString(), offers };
        withData.push(`${o}-${d}`);
      } else {
        empty.push(`${o}-${d}`);
      }
    }
  } catch (err) {
    failed.push(`${o}-${d} (${err.message})`);
  }
  await sleep(350); // stay well inside the API's per-minute limit
}

fs.writeFileSync(pricesPath, JSON.stringify(existing, null, 2) + '\n');

console.log(`\nCoverage: ${withData.length} of ${pairs.length} pairs returned fares.`);
if (empty.length) console.log(`No cached fares: ${empty.join(', ')}`);
if (failed.length) console.log(`Failed: ${failed.join(', ')}`);
console.log('Saved to data/prices.json. Run "node scripts/build.mjs" to rebuild the site.');
