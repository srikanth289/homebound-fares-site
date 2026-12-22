// Partner links from data/partners.json.
import { partners } from '../lib/data.mjs';
import { esc } from '../../assets/js/shared.js';

export const buy = (cls, href, text) => `<a${cls ? ` class="${cls}"` : ''} rel="sponsored nofollow noopener" target="_blank" href="${esc(href)}">${text}</a>`;
export const secondSearch = partners.flights
  ? `<p class="second">Or ${buy('', partners.flights.url, `search on ${esc(partners.flights.name)}`)} and enter your route and dates there.</p>` : '';
export const extras = partners.extras?.length ? `<section>
  <h2>For the rest of your trip</h2>
  <ul class="extras">${partners.extras.map((x) => `<li><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>${buy('', x.url, `Visit ${esc(x.name)}`)}</li>`).join('')}</ul>
  <p class="note">These are affiliate links. We may earn a commission if you buy, at no extra cost to you.</p>
</section>` : '';
