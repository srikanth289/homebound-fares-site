// Partner links from data/partners.json.
import { partners } from '../lib/data.mjs';
import { esc, secondLink } from '../../assets/js/shared.js';

export const buy = (cls, href, text) => `<a${cls ? ` class="${cls}"` : ''} rel="sponsored nofollow noopener" target="_blank" href="${esc(href)}">${text}</a>`;
// Second flight search, shown beside the main one. `query` is what secondLink() takes.
export const second = (cls, query) => (partners.flights ? buy(`btn ${cls} second`, secondLink(query), `Compare on ${esc(partners.flights.name)}`) : '');
export const secondNote = partners.flights ? `On ${esc(partners.flights.name)}, check the travellers and cabin before you book.` : '';
export const extras = partners.extras?.length ? `<section>
  <h2>For the rest of your trip</h2>
  <ul class="extras">${partners.extras.map((x) => `<li><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>${buy('', x.url, `Visit ${esc(x.name)}`)}</li>`).join('')}</ul>
  <p class="note">These are affiliate links. We may earn a commission if you buy, at no extra cost to you.</p>
</section>` : '';
