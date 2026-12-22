// Page shell, asset bundling and file output.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { root, cfg, basePath, siteData, now } from './data.mjs';
import { esc } from '../../assets/js/shared.js';

export const dist = path.join(root, 'dist');
const cssDir = path.join(root, 'assets/css');
const jsDir = path.join(root, 'assets/js');

// Each stylesheet covers one module. They are joined and placed in the page, so the first
// view needs no extra request.
const css = fs.readdirSync(cssDir).sort().map((f) => fs.readFileSync(path.join(cssDir, f), 'utf8')).join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '').replace(/\s*([{};,])\s*/g, '$1').replace(/;}/g, '}').replace(/: /g, ':')
  .replaceAll('url(/', `url(${basePath}/`);
const jsFiles = fs.readdirSync(jsDir);
// The folder name changes only when a script does, so returning visitors keep their cached copy.
const jsVersion = createHash('sha256').update(jsFiles.map((f) => fs.readFileSync(path.join(jsDir, f))).join()).digest('hex').slice(0, 8);

export function copyAssets() {
  fs.cpSync(path.join(root, 'assets'), dist, { recursive: true, filter: (p) => p !== cssDir && p !== jsDir });
  fs.cpSync(jsDir, path.join(dist, 'js', jsVersion), { recursive: true });
}
export function write(urlPath, html) {
  const file = path.join(dist, urlPath, urlPath.endsWith('/') ? 'index.html' : '');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html.replace(/\b(href|action|src|data-base|data-fares)="\//g, `$1="${basePath}/`));
}

const json = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
const NAV = [['/flights/', 'Flights'], ['/about/', 'About'], ['/disclosure/', 'How we earn']];

// `hero` fills the full-width band under the header; `body` is the main column; `script` is a file in assets/js.
export function layout({ title, description, urlPath, hero, body, script, after = '' }) {
  const operator = [cfg.operatorName, cfg.abn ? `ABN ${cfg.abn}` : ''].filter(Boolean).join(' · ');
  const js = (f) => `/js/${jsVersion}/${f}`;
  return `<!DOCTYPE html>
<html lang="en-AU" data-base="/">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#063f46">
<link rel="canonical" href="${esc(cfg.domain + urlPath)}">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/schibsted-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<style>${css}</style>
${script ? `${['shared.js', 'search-form.js'].map((f) => `<link rel="modulepreload" href="${js(f)}">`).join('')}
<script type="module" src="${js(script)}"></script>` : ''}
${cfg.analyticsSnippet || ''}
${cfg.driveSnippet || ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="band">
<header class="site-header wrap">
  <a class="brand" href="/">${esc(cfg.siteName)}</a>
  <nav aria-label="Main">${NAV.map(([u, l]) => `<a href="${u}"${u === urlPath ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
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
      <nav aria-label="Footer"><a href="/flights/">All flights</a><a href="/about/">About</a><a href="/disclosure/">Affiliate disclosure</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></nav>
    </div>
    <div>
      <p>${esc(cfg.siteName)} may earn a commission when you book through links on this site, at no extra cost to you. Prices shown are indicative fares seen in recent searches and can change before you book. Always check the final price with the seller.</p>
      <p>&copy; ${now.getFullYear()} ${esc(cfg.siteName)}${operator ? ' · ' + esc(operator) : ''}</p>
    </div>
  </div>
</footer>
${after}
${script ? `<script type="application/json" id="site-data">${json(siteData)}</script>` : ''}
</body>
</html>
`;
}
