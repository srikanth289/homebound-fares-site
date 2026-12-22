// Used by the build (Node) and by the pages (browser), so fares, dates and links
// look and behave the same wherever they are drawn.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let site = {}; // { currency, template, cities: [[code, city, slug, side, country]], airlines: {code: name} }
export const configure = (values) => { site = { ...site, ...values }; };

// ---------- text ----------
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (n) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: site.currency, maximumFractionDigits: 0 }).format(n);
export const airlineName = (code) => site.airlines?.[code] || code;
export const stopsText = (n) => (n === null ? '' : n === 0 ? 'Nonstop' : n === 1 ? '1 stop' : `${n} stops`);
export const city = (code) => { const c = site.cities.find((x) => x[0] === code); return c && { code: c[0], name: c[1], slug: c[2], side: c[3], country: c[4] }; };
export const routePath = (from, to) => `flights/${city(from).slug}-to-${city(to).slug}/`;

// ---------- dates (all plain YYYY-MM-DD, no time zones) ----------
const day = (iso) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86400000;
export const daysBetween = (a, b) => day(b) - day(a);
export const addDays = (iso, n) => new Date((day(iso) + n) * 86400000).toISOString().slice(0, 10);
export const longDate = (iso) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
export const shortDate = (iso, year = true) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d} ${MONTHS[m - 1].slice(0, 3)}${year ? ` ${y}` : ''}`; };
export const shortMonth = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1].slice(0, 3)} ${iso.slice(0, 4)}`;
export const dateRange = (dep, ret) => (ret ? `${shortDate(dep, dep.slice(0, 4) !== ret.slice(0, 4))} to ${shortDate(ret)}` : `${shortDate(dep)}, one way`);

// ---------- booking links ----------
// Aviasales reads the end of its search address as cabin ("c" for business), then adults, children, infants.
export function passengerCode({ adults = 1, children = 0, infants = 0, cabin = 'economy' } = {}) {
  const tail = Number(infants) ? `${children}${infants}` : Number(children) ? `${children}` : '';
  return `${cabin === 'business' ? 'c' : ''}${adults}${tail}`;
}
export function bookingLink({ from, to, depart, ret, ...people }) {
  const ddmm = (iso) => (iso ? iso.slice(8, 10) + iso.slice(5, 7) : '');
  const values = { origin: from, destination: to, depart_ddmm: ddmm(depart), return_ddmm: ddmm(ret), depart_date: depart, return_date: ret || '', passengers: passengerCode(people) };
  return site.template.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
}
// The second flight search. Empty and usual values are left out, which is how it reads a one-way trip.
export function secondLink({ from, to, depart, ret, adults = 1, children = 0, infants = 0 }) {
  const values = { origin: from, destination: to, depart_date: depart, return_date: ret, currency: site.currency, adults: Number(adults) > 1 ? adults : '', children: Number(children) || '', infants: Number(infants) || '' };
  const url = new URL(site.second.search.replace(/\{(\w+)\}/g, (all, key) => values[key] || ''));
  for (const [key, value] of [...url.searchParams]) if (!value) url.searchParams.delete(key);
  return site.second.redirect + encodeURIComponent(url);
}
export function peopleText({ adults = 1, children = 0, infants = 0, cabin = 'economy' } = {}) {
  const some = (n, one, many) => (Number(n) ? `${n} ${Number(n) === 1 ? one : many}` : '');
  return [some(adults, 'adult', 'adults'), some(children, 'child', 'children'), some(infants, 'infant', 'infants'), cabin].filter(Boolean).join(', ');
}

// ---------- fares ----------
// A fare is { from, to, price, airline, depart, ret, stops }.
export function matches(fare, f) {
  const c = (code) => city(code);
  if (f.from && fare.from !== f.from) return false;
  if (f.to && fare.to !== f.to) return false;
  if (f.dir && c(fare.from).side !== (f.dir === 'out' ? 'au' : 'sa')) return false;
  if (f.country && c(fare.from).country !== f.country && c(fare.to).country !== f.country) return false;
  if (f.depart && f.flex !== 'any') {
    const flex = Number(f.flex ?? 7);
    if (Math.abs(daysBetween(f.depart, fare.depart)) > flex) return false;
    if (f.ret && fare.ret && Math.abs(daysBetween(f.ret, fare.ret)) > flex) return false;
  }
  if (f.month && fare.depart.slice(0, 7) !== f.month) return false;
  if (f.stops !== undefined && f.stops !== '' && (fare.stops === null || fare.stops > Number(f.stops))) return false;
  if (f.max && fare.price > Number(f.max)) return false;
  if (f.airlines?.length && !f.airlines.includes(fare.airline)) return false;
  if (f.stay) {
    const [low, high] = f.stay.split('-').map(Number);
    const stay = fare.ret ? daysBetween(fare.depart, fare.ret) : NaN;
    if (!(stay >= low && stay <= high)) return false;
  }
  return true;
}
export const sorters = {
  price: (a, b) => a.price - b.price || (a.depart < b.depart ? -1 : 1),
  date: (a, b) => (a.depart < b.depart ? -1 : a.depart > b.depart ? 1 : a.price - b.price),
  stops: (a, b) => (a.stops ?? 9) - (b.stops ?? 9) || a.price - b.price,
};

export function fareCard(fare, { showRoute = false, base = '/', people } = {}) {
  const stay = fare.ret ? daysBetween(fare.depart, fare.ret) : 0;
  return `<li class="fare" data-price="${fare.price}" data-depart="${esc(fare.depart)}" data-airline="${esc(fare.airline)}" data-stops="${fare.stops ?? ''}">
  <div class="fare-main">${showRoute ? `<a class="fare-route" href="${esc(base + routePath(fare.from, fare.to))}">${esc(city(fare.from).name)} to ${esc(city(fare.to).name)}</a>` : ''}<span class="fare-dates">${dateRange(fare.depart, fare.ret)}</span></div>
  <div class="fare-meta"><span>${esc(airlineName(fare.airline))}</span><span>${[stopsText(fare.stops), stay ? `${stay} ${stay === 1 ? 'day' : 'days'} away` : ''].filter(Boolean).join(', ')}</span></div>
  <strong class="fare-price">${money(fare.price)}</strong>
  <a class="btn quiet" rel="sponsored nofollow noopener" target="_blank" href="${esc(bookingLink({ ...people, from: fare.from, to: fare.to, depart: fare.depart, ret: fare.ret }))}">Check live price</a>
</li>`;
}
