// Loads config and data files, and works out which fares are fresh enough to show.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { configure } from '../../assets/js/shared.js';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));

export const cfg = read('site.config.json');
// SITE_URL (set by the GitHub Pages workflow) overrides the configured domain. If the address
// has a path, such as https://name.github.io/repo, internal links are prefixed with it.
cfg.domain = (process.env.SITE_URL || cfg.domain).replace(/\/+$/, '');
export const basePath = new URL(cfg.domain).pathname.replace(/\/+$/, '');

export const { origins, destinations, countries } = read('data/airports.json');
export const airlines = read('data/airlines.json');
export const partners = read('data/partners.json');
let prices = {};
try { prices = read('data/prices.json'); } catch { /* no prices yet */ }

export const now = new Date();
export const today = now.toISOString().slice(0, 10);
const MAX_AGE_DAYS = 7; // cached fares older than this are not shown

export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// What the browser needs to draw fares and build booking links.
export const siteData = {
  currency: cfg.currency,
  template: cfg.affiliateLinkTemplate.replaceAll('{marker}', encodeURIComponent(cfg.marker)),
  second: partners.flights && { ...partners.flights, redirect: partners.flights.redirect.replaceAll('{marker}', encodeURIComponent(cfg.marker)) },
  cities: [
    ...origins.map((c) => [c.code, c.city, slug(c.city), 'au', 'AU']),
    ...destinations.map((c) => [c.code, c.city, slug(c.city), 'sa', c.country]),
  ],
};
configure({ ...siteData, airlines });

const cache = new Map();
for (const [key, entry] of Object.entries(prices)) {
  if (!entry.offers || !((now - new Date(entry.fetched_at)) / 86400000 <= MAX_AGE_DAYS)) continue;
  const [from, to] = key.split('-');
  const fares = entry.offers
    .map((x) => ({ from, to, price: x.price, airline: x.airline, depart: x.departure_at.slice(0, 10), ret: (x.return_at || '').slice(0, 10), stops: x.transfers }))
    .filter((x) => x.depart > today)
    .sort((a, b) => a.price - b.price);
  if (fares.length) cache.set(key, { fetchedAt: entry.fetched_at, fares });
}
export const freshFares = (from, to) => cache.get(`${from}-${to}`);
export const best = (from, to) => freshFares(from, to)?.fares[0];
const codes = new Set(siteData.cities.map((c) => c[0]));
export const allFares = [...cache.values()].flatMap((x) => x.fares).filter((x) => codes.has(x.from) && codes.has(x.to)).sort((a, b) => a.price - b.price);

export const pairsOut = origins.flatMap((o) => destinations.map((d) => [o, d]));
export const pairsBack = pairsOut.map(([o, d]) => [d, o]);
