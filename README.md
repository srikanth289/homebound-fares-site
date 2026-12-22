# Homebound Fares (working name)

A static fare-comparison site for flights between Australia and South Asia.
It builds 150 route pages, a home page and four information pages, with no dependencies beyond Node 18 or later.

"Homebound Fares" is a placeholder. Change it in `site.config.json`; nothing else needs editing.

## Launch checklist

1. **Edit `site.config.json`**
   - `siteName`, `tagline`: your brand.
   - `headline`: the large heading on the home page.
   - `domain`: your live address, for example `https://yourname.com` (no trailing slash).
   - `marker`: your Travelpayouts affiliate marker.
   - `affiliateLinkTemplate`: see "Affiliate links" below. Verify this before launch.
   - `operatorName`, `abn`, `contactEmail`: shown on the About page and footer when filled in.
   - `alertFormAction`: leave empty to hide the alert sign-up form, or set it to the form address from your email service.
   - `analyticsSnippet`: optional script tag from your analytics tool.
   - `driveSnippet`: optional Travelpayouts Drive code, added to the head of every page. The Privacy page mentions it when set. Leave empty to turn it off.
2. **Run the coverage test** (needs your Travelpayouts API token):
   ```
   TRAVELPAYOUTS_TOKEN=your_token npm run coverage
   ```
   This checks 20 city pairs and prints how many returned fares.
3. **Pull all prices and build**:
   ```
   TRAVELPAYOUTS_TOKEN=your_token npm run prices
   npm run build
   ```
   The site is written to `dist/`. Open `dist/index.html` through a local server (`npx serve dist`) to check it.
4. **Deploy**: push this folder to a GitHub repository and connect it to your host.
   - GitHub Pages: in repository Settings > Pages, set Source to "GitHub Actions". `.github/workflows/deploy-pages.yml` then publishes on every push to `main` and after each price refresh, and sets the site address itself.
   - Vercel or Cloudflare Pages: build command `node scripts/build.mjs`, output directory `dist`, no framework preset.
5. **Turn on the daily refresh**: add `TRAVELPAYOUTS_TOKEN` as a repository secret in GitHub. The workflow in `.github/workflows/refresh-prices.yml` then updates prices each morning and your host rebuilds.
6. **Submit `https://yourdomain/sitemap.xml`** in Google Search Console.

## Affiliate links: verify before launch

Every "Check live price" button is built from `affiliateLinkTemplate`. It goes through the Travelpayouts redirect (`tp.media/r`), which records the click and then opens the Aviasales search. In it, `trs` is the Travelpayouts project ID, `p` and `campaign_id` identify the Aviasales programme, and `u` is the encoded search address. Link formats are set by the affiliate programme and can change, so:

1. In your Travelpayouts dashboard, use the link generator to create a link to a flight search for one route.
2. Paste it into `affiliateLinkTemplate`, replacing the specifics with placeholders:
   `{origin}`, `{destination}` (airport codes), `{depart_ddmm}`, `{return_ddmm}` (for example 1402), `{depart_date}`, `{return_date}` (for example 2027-02-14), `{marker}`, `{passengers}` (cabin, adults, children and infants, for example `c211`).
3. Rebuild, click a button on the built site, and confirm the click appears in your Travelpayouts statistics.

A link without a working marker earns nothing.

## Partner links

`data/partners.json` holds the other Travelpayouts partners. `flights` is the second flight search: `search` is its address with placeholders, and `redirect` is the Travelpayouts tracking address it is added to, and `extras` is the "For the rest of your trip" section. Remove an entry to hide it.

## What to check yourself

- **API response format.** `scripts/fetch-prices.mjs` was written from the Travelpayouts Data API documentation and has not been run against the live API. If the first run reports zero coverage for every pair, check the endpoint and field names against the current documentation.
- **Information pages.** The About, Disclosure, Privacy and Terms pages are starting drafts written without legal review. Read them and adjust them to how you actually operate before launch.
- **Timing notes.** Each route page carries a short general note on peak travel periods. Edit the `peak` text in `data/airports.json` if you want different wording.

## How prices are shown

- Fares come from other travellers' recent searches, so they are indicative. Every price is labelled that way.
- Fares older than 7 days, or with a departure date in the past, are dropped at build time.
- A route with no recent fares still gets a page, with a button to search live prices.

## Adding routes

Add cities to `origins` or `destinations` in `data/airports.json`, with `lon` and `lat` for the map, and rebuild. Airline names come from `data/airlines.json`; a code that is not listed there is shown as is. A new destination country needs an entry under `countries`.

## How the code is organised

- `scripts/build.mjs` runs the build. `scripts/lib` loads data and draws the page shell and map, `scripts/components` holds the search box and partner links, and `scripts/pages` has one file per kind of page.
- `assets/css` has one stylesheet per module, joined in file-name order and placed in each page.
- `assets/js/shared.js` holds fares, dates, filters and booking links, and is used by both the build and the browser. `search-form.js` runs the search box; `home.js`, `flights.js` and `route.js` run their pages.
- `assets/map.svg` has coastlines from Natural Earth (public domain). The Schibsted Grotesk font is under the SIL Open Font License.
- `npm test` checks booking links, dates and filters.
